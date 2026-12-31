import Transactions from '@/app/transactions';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { fireEvent, render, screen } from '@testing-library/react-native';

// Fechas invertidas en Movimientos (criteria/18-qa-findings.md, CA-RF08-28 y 29, issue #160).
let mockWidth = 360;

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  usePathname: () => '/transactions',
}));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 800, scale: 1, fontScale: 1 }),
}));

const list = jest.mocked(listTransactions);
const NOTICE = 'La fecha Desde no puede ser posterior a la fecha Hasta.';
const DAY_20 = 'domingo, 20 de diciembre de 2026';
const DAY_26 = 'sábado, 26 de diciembre de 2026';

const item: ListedTransaction = {
  id: 't1',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-12-18',
  categoryId: 'c1',
  category: {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
  },
  paymentMethod: 'CASH',
  description: 'Almuerzo',
  flowType: 'REGULAR',
  createdAt: '2026-12-18T15:00:00.000Z',
};

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 29, 12),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'performance'],
  });
  mockWidth = 360;
  list.mockReset();
  list.mockResolvedValue({ items: [item], nextCursor: null });
});
afterEach(() => jest.useRealTimers());

async function choose(filter: 'Desde' | 'Hasta', day: string) {
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${filter}:`) }));
  await fireEvent.press(screen.getByRole('button', { name: day }));
}

/** «Hasta» el 20 y después «Desde» el 26. */
async function invert() {
  await render(<Transactions />);
  await screen.findByText('Almuerzo');
  await choose('Hasta', DAY_20);
  await screen.findByText('Almuerzo');
  // El backend rechaza un rango así: si la app lo pide, se vería el error de carga
  list.mockImplementation(async (filters) => {
    if (filters?.from && filters.to && filters.from > filters.to) throw new Error('400');
    return { items: [item], nextCursor: null };
  });
  await choose('Desde', DAY_26);
}

describe('Movimientos: «Desde» posterior a «Hasta»', () => {
  it.each([
    ['móvil', 360],
    ['escritorio', 1280],
  ])(
    'CA-RF08-28 en %s se explica qué pasa, sin «Reintentar» ni la lista anterior',
    async (_where, width) => {
      mockWidth = width;

      await invert();

      expect(await screen.findByText(NOTICE)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
      expect(screen.queryByText(/No pudimos cargar/)).toBeNull();
      expect(screen.queryByText('Almuerzo')).toBeNull();
    },
  );

  it('CA-RF08-28 el rango invertido no se pide al backend', async () => {
    await invert();

    expect(list).not.toHaveBeenCalledWith(
      expect.objectContaining({ from: '2026-12-26', to: '2026-12-20' }),
    );
  });

  it('CA-RF08-29 al dejar el mismo día en las dos fechas vuelve la lista', async () => {
    await invert();
    await screen.findByText(NOTICE);

    await choose('Hasta', DAY_26);

    expect(await screen.findByText('Almuerzo')).toBeOnTheScreen();
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: '2026-12-26', to: '2026-12-26' }),
    );
  });
});
