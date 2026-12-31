import RootLayout from '@/app/_layout';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { today } from '@/lib/utils/dates';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { generated } from './helpers/recurring-data';
import { watchAppState } from './helpers/recurring-layout';
import { api, flip, listSwitch, resetApi, save, useClock, writeAmount } from './helpers/recurring';

// Lo que genera una acción del usuario (la generación previa o la de después) también se ve en Movimientos, que está
// abierto al mismo tiempo (criteria/07-income-contributions.md, CA-RF44-F05).
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () =>
  require('./helpers/recurring-layout').safeAreaMock(),
);
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf('active'),
}));
jest.mock('@/lib/api/recurring-incomes', () => ({
  generateRecurringIncomes: jest.fn(),
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));
jest.mock('expo-router', () =>
  require('./helpers/recurring-layout').layoutWith('transactions', 'recurring-incomes'),
);

const list = jest.mocked(listTransactions);
let testNumber = 0;

const transaction = (id: string, description: string) =>
  ({
    id,
    type: 'INCOME',
    amount: 45000,
    date: today(),
    categoryId: 'c1',
    category: {
      id: 'c1',
      name: 'Salario',
      type: 'INCOME',
      isDefault: true,
      systemKey: 'SALARY',
      icon: 'TAG' as const,
    },
    paymentMethod: 'TRANSFER',
    description,
    flowType: 'REGULAR',
    createdAt: '2026-12-18T15:00:00.000Z',
  }) as ListedTransaction;

beforeEach(() => {
  testNumber += 1;
  // Un día distinto para cada prueba y nunca el 18 (el día de "Clases particulares")
  useClock(2027, 0, 1 + testNumber * 10);
  resetApi();
  watchAppState();
  list.mockReset().mockResolvedValue({ items: [transaction('t-1', 'Almuerzo')], nextCursor: null });
});
afterEach(() => jest.useRealTimers());

async function showBoth() {
  await render(<RootLayout />);
  await screen.findByText('Almuerzo');
  await screen.findByRole('button', { name: /^Salario, / });
  await act(async () => {});
  expect(list).toHaveBeenCalledTimes(1);
}

describe('Lo que genera una acción del usuario se ve en Movimientos', () => {
  it('CA-RF44-F05 si la generación previa a guardar una edición creó movimientos, Movimientos se vuelve a pedir', async () => {
    await showBoth();
    api.generate.mockResolvedValueOnce([generated('t-2')]);
    list.mockResolvedValue({
      items: [transaction('t-2', 'Salario de enero'), transaction('t-1', 'Almuerzo')],
      nextCursor: null,
    });
    await fireEvent.press(screen.getByRole('button', { name: /^Salario, / }));
    await screen.findByText('Ingreso recurrente');
    await writeAmount('4000000');

    await fireEvent.press(save());

    expect(await screen.findByText('Salario de enero')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F05 si la generación de después de reactivar creó movimientos, Movimientos se vuelve a pedir una vez', async () => {
    await showBoth();
    // La previa no crea nada; la de después sí
    api.generate.mockResolvedValueOnce([]).mockResolvedValueOnce([generated('t-3')]);
    list.mockResolvedValue({
      items: [transaction('t-3', 'Clases de enero'), transaction('t-1', 'Almuerzo')],
      nextCursor: null,
    });

    await flip(() => listSwitch('Clases particulares'));

    expect(await screen.findByText('Clases de enero')).toBeOnTheScreen();
    await act(async () => {});
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F05 si las generaciones de la acción no crearon nada, Movimientos no se vuelve a pedir', async () => {
    await showBoth();

    await flip(() => listSwitch('Salario'));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    await act(async () => {});

    expect(api.generate).toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
  });
});
