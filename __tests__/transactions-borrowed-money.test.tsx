import Transactions from '@/app/transactions';
import { listCategories } from '@/lib/api/categories';
import {
  updateTransaction,
  deleteTransaction,
  listTransactions,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { today } from '@/lib/utils/dates';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// El dinero del avance en efectivo en la lista de Movimientos (criteria/05-compra-con-tarjeta.md, CA-RF28-F15).
// El backend se simula en el borde de los adaptadores.
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  updateTransaction: jest.fn(),
  deleteTransaction: jest.fn(),
}));

const listMock = jest.mocked(listTransactions);
const updateMock = jest.mocked(updateTransaction);
const deleteMock = jest.mocked(deleteTransaction);
const categories = jest.mocked(listCategories);

const FOOD = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE' as const,
  isDefault: true,
  systemKey: 'FOOD' as const,
  icon: 'TAG' as const,
};

function transaction(partial: Partial<ListedTransaction> = {}): ListedTransaction {
  return {
    id: 't-a',
    type: 'EXPENSE',
    amount: 45000,
    date: today(),
    categoryId: 'c1',
    category: FOOD,
    paymentMethod: 'DEBIT',
    description: 'Almuerzo',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  };
}

/** Un movimiento de dinero recibido, como el que crea un avance: ingreso en efectivo y sin categoría. */
const borrowedMoney = (partial: Record<string, unknown> = {}) =>
  transaction({
    id: 't-avance',
    type: 'INCOME',
    amount: 500000,
    categoryId: null,
    category: null,
    paymentMethod: 'CASH',
    description: 'Avance en efectivo',
    flowType: 'BORROWED_MONEY',
    ...partial,
  } as never);

const sheet = () => screen.queryByText('Editar movimiento');

beforeEach(() => {
  listMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
  categories.mockReset().mockResolvedValue([{ ...FOOD, entries: 0, usageCount: 0 }] as never);
});

async function show(items: ListedTransaction[]) {
  listMock.mockResolvedValue({ items, nextCursor: null });
  await render(<Transactions />);
  await screen.findByText(items[0].description || 'Sin categoría');
}

describe('Movimientos: dinero recibido', () => {
  it('CA-RF28-F15 el ingreso del avance se ve con su título, "+ $ 500.000" y "Dinero recibido · Efectivo"', async () => {
    await show([borrowedMoney()]);

    expect(screen.getByText('Avance en efectivo')).toBeOnTheScreen();
    expect(screen.getByText('+ $ 500.000')).toBeOnTheScreen();
    expect(screen.getByText('Dinero recibido · Efectivo')).toBeOnTheScreen();
  });

  it('CA-RF28-F15 al tocar esa fila no se abre la hoja de edición ni se envía nada', async () => {
    await show([borrowedMoney()]);

    await fireEvent.press(screen.getByText('Avance en efectivo'));
    await act(async () => {});

    expect(sheet()).toBeNull();
    expect(screen.queryByText(/Elige una categoría/)).toBeNull();
    expect(screen.queryByText('Guardar cambios')).toBeNull();
    expect(screen.queryByText('Eliminar movimiento')).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF28-F15 con la misma clasificación pero sin descripción el título sigue siendo "Sin categoría"', async () => {
    await show([borrowedMoney({ description: '' })]);

    expect(screen.getByText('Sin categoría')).toBeOnTheScreen();
    expect(screen.getByText('Dinero recibido · Efectivo')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Sin categoría'));
    await act(async () => {});
    expect(sheet()).toBeNull();
  });

  it('CA-RF28-F15 el método del dinero recibido es el que trae el movimiento', async () => {
    await show([borrowedMoney({ paymentMethod: 'TRANSFER' })]);

    expect(screen.getByText('Dinero recibido · Transferencia')).toBeOnTheScreen();
  });

  it('CA-RF28-F15 los movimientos ordinarios siguen mostrando solo "Categoría · Método" y se abren al tocarlos', async () => {
    await show([transaction(), borrowedMoney()]);

    expect(screen.getByText('Alimentación · Tarjeta débito')).toBeOnTheScreen();
    expect(screen.getAllByText(/Dinero recibido/)).toHaveLength(1);

    await fireEvent.press(screen.getByText('Almuerzo'));

    expect(await screen.findByText('Editar movimiento')).toBeOnTheScreen();
  });

  it('CA-RF28-F15 un ingreso ordinario sin clasificación de dinero recibido no dice "Dinero recibido"', async () => {
    await show([
      transaction({
        id: 't-sueldo',
        type: 'INCOME',
        amount: 3400000,
        description: 'Salario',
        paymentMethod: 'TRANSFER',
        category: {
          id: 'c9',
          name: 'Otros ingresos',
          type: 'INCOME',
          isDefault: true,
          systemKey: 'OTHER_INCOME',
          icon: 'TAG' as const,
        },
      }),
    ]);

    expect(screen.getByText('Otros ingresos · Transferencia')).toBeOnTheScreen();
    expect(screen.queryByText(/Dinero recibido/)).toBeNull();
  });
});
