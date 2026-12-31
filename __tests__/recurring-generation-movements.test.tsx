import RootLayout from '@/app/_layout';
import { generateRecurringIncomes } from '@/lib/api/recurring-incomes';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { longDate, today } from '@/lib/utils/dates';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { generated } from './helpers/recurring-data';
import { backToForeground, watchAppState } from './helpers/recurring-layout';
import { useClock } from './helpers/recurring';

// Lo que se generó se ve en Movimientos (criteria/07-income-contributions.md, CA-RF44-F05): el layout pide la
// generación y la pantalla real de Movimientos, que está abierta, se vuelve a pedir.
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
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));
jest.mock('expo-router', () => require('./helpers/recurring-layout').layoutWith('transactions'));

const generate = jest.mocked(generateRecurringIncomes);
const list = jest.mocked(listTransactions);
let testNumber = 0;

const transaction = (id: string, description: string, type: 'INCOME' | 'EXPENSE' = 'EXPENSE') =>
  ({
    id,
    type,
    amount: 45000,
    date: today(),
    categoryId: 'c1',
    category: {
      id: 'c1',
      name: 'Alimentación',
      type,
      isDefault: true,
      systemKey: 'FOOD',
      icon: 'TAG' as const,
    },
    paymentMethod: 'DEBIT',
    description,
    flowType: 'REGULAR',
    createdAt: '2026-12-18T15:00:00.000Z',
  }) as ListedTransaction;

const nextDay = () => jest.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
const foreground = () => act(async () => backToForeground());

beforeEach(() => {
  testNumber += 1;
  useClock(2027, 0, 1 + testNumber * 10);
  watchAppState();
  generate.mockReset().mockResolvedValue([]);
  list.mockReset().mockResolvedValue({ items: [transaction('t-1', 'Almuerzo')], nextCursor: 'c2' });
});
afterEach(() => jest.useRealTimers());

async function showMovements() {
  await render(<RootLayout />);
  await screen.findByText('Almuerzo');
}

describe('Lo que se generó se ve en Movimientos', () => {
  it('CA-RF44-F05 si la generación creó movimientos, la lista abierta se vuelve a pedir y los muestra', async () => {
    await showMovements();
    list.mockResolvedValue({
      items: [transaction('t-2', 'Salario de enero', 'INCOME'), transaction('t-1', 'Almuerzo')],
      nextCursor: null,
    });
    generate.mockResolvedValueOnce([generated('t-2')]);
    nextDay();

    await foreground();

    expect(await screen.findByText('Salario de enero')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F05 al refrescar conserva los filtros Desde y Hasta y vuelve a la primera página', async () => {
    await showMovements();
    const to = today();
    const from = `${to.slice(0, 8)}01`;
    await fireEvent.press(screen.getByLabelText('Desde: sin fecha'));
    await fireEvent.press(screen.getByLabelText(longDate(from)));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ from, to }));
    const calls = list.mock.calls.length;
    generate.mockResolvedValueOnce([generated('t-2')]);
    nextDay();

    await foreground();

    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(calls));
    const refreshed = list.mock.calls[list.mock.calls.length - 1][0];
    expect(refreshed).toEqual({ from, to });
    expect(refreshed).not.toHaveProperty('cursor');
  });

  it('CA-RF44-F05 si la generación no creó nada, la lista no se vuelve a pedir', async () => {
    await showMovements();
    generate.mockResolvedValueOnce([]);
    nextDay();

    await foreground();
    await act(async () => {});

    expect(generate).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F05 la app no arma ni inserta movimientos por su cuenta: solo muestra lo que entrega el backend', async () => {
    await showMovements();
    // Se generó algo, pero el backend todavía no lo entrega en la lista
    generate.mockResolvedValueOnce([generated('t-2')]);
    nextDay();

    await foreground();
    await act(async () => {});

    expect(screen.queryByText('Salario')).toBeNull();
    expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
  });
});
