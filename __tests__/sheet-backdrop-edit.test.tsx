import Transactions from '@/app/transactions';
import { listCategories, type Category } from '@/lib/api/categories';
import {
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { animations, hasBackdrop, openModals, settle, tapBackdrop } from './helpers/sheets';

// El fondo de la hoja «Editar movimiento» en móvil (criteria/12-ajustes-iphone.md, CA-RF49-15, CA-RF49-16 y CA-RF49-17,
// issue #138): tocarlo la cierra sin guardar; el diálogo de eliminar no se cierra tocando fuera. El backend se
// simula en el borde de los adaptadores.
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  updateTransaction: jest.fn(),
  deleteTransaction: jest.fn(),
}));

const FOOD: Category = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const LUNCH: ListedTransaction = {
  id: 't-a',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-09-17',
  categoryId: 'c1',
  category: FOOD,
  paymentMethod: 'DEBIT',
  description: 'Almuerzo',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
};

async function openEdit() {
  await render(<Transactions />);
  await fireEvent.press(await screen.findByText('Almuerzo'));
  await screen.findByText('Editar movimiento');
}

beforeEach(() => {
  jest
    .mocked(listTransactions)
    .mockReset()
    .mockResolvedValue({ items: [LUNCH], nextCursor: null });
  jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
  jest.mocked(updateTransaction).mockReset();
  jest.mocked(deleteTransaction).mockReset();
});

describe('El fondo de la hoja «Editar movimiento»', () => {
  it('CA-RF49-15 tocar el fondo la cierra sin guardar nada, aunque se haya cambiado un dato', async () => {
    await openEdit();
    await fireEvent.changeText(screen.getByLabelText(/^(Descripción \(opcional\)|Nota)$/), 'Cena');

    await tapBackdrop();

    await waitFor(() => expect(screen.queryByText('Editar movimiento')).toBeNull());
    expect(updateTransaction).not.toHaveBeenCalled();
    expect(openModals()).toHaveLength(0);
    expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
  });

  it('CA-RF49-17 la hoja «Editar movimiento» entra con la animación «fade»', async () => {
    await openEdit();

    expect(animations()).toEqual(['fade']);
  });

  it('CA-RF49-16 el diálogo de eliminar el movimiento no tiene fondo que lo cierre: sigue abierto y no elimina nada', async () => {
    await openEdit();
    await fireEvent.press(screen.getByText('Eliminar movimiento'));
    await screen.findByText('¿Eliminar este movimiento?');

    expect(hasBackdrop()).toBe(false);
    await settle();

    expect(screen.getByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
    expect(deleteTransaction).not.toHaveBeenCalled();
  });
});
