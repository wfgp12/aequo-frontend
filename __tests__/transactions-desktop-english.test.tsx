import Transactions from '@/app/transactions';
import type { Category } from '@/lib/api/categories';
import { listCategories } from '@/lib/api/categories';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

// El panel de detalle de Movimientos en escritorio, con el dispositivo en inglés (criteria/03-movimientos-escritorio.md,
// CA-RNF05-69, issue #108).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
}));

const food: Category = {
  id: 'c1',
  name: 'Food',
  type: 'EXPENSE',
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const lunch: ListedTransaction = {
  id: 't-a',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-09-17',
  categoryId: 'c1',
  category: food,
  paymentMethod: 'DEBIT',
  description: 'Lunch',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
};

describe('Movimientos en escritorio, en inglés', () => {
  beforeEach(() => {
    const metrics = { width: 1280, height: 800, scale: 1, fontScale: 1 };
    Dimensions.set({ window: metrics, screen: metrics });
    jest
      .mocked(listTransactions)
      .mockReset()
      .mockResolvedValue({ items: [lunch], nextCursor: null });
    jest.mocked(listCategories).mockReset().mockResolvedValue([food]);
  });

  afterAll(() => {
    const metrics = { width: 360, height: 800, scale: 1, fontScale: 1 };
    Dimensions.set({ window: metrics, screen: metrics });
  });

  it('CA-RNF05-69 el panel se titula «Transaction detail» y no queda su título en español', async () => {
    await render(<Transactions />);

    await fireEvent.press(await screen.findByText('Lunch'));

    expect(await screen.findByText('Transaction detail')).toBeOnTheScreen();
    expect(screen.queryByText('Detalle del movimiento')).toBeNull();
  });
});
