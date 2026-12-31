import Transactions from '@/app/transactions';
import { listCategories } from '@/lib/api/categories';
import {
  updateTransaction,
  deleteTransaction,
  listTransactions,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { today } from '@/lib/utils/dates';
import { transactionSubtitle, transactionTitle } from '@/lib/domain/transactions';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// Cómo se ve un pago de tarjeta (y un abono a una deuda) en la lista de Movimientos: un egreso de solo lectura
// (criteria/05-pago-de-tarjeta.md, CA-RF32-F39 a F41). El backend se simula en el borde de los adaptadores.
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

/** Un pago de tarjeta, como lo lista el backend: egreso sin categoría y con la descripción "Pago de tarjeta". */
const paymentOfCard = (partial: Record<string, unknown> = {}) =>
  transaction({
    id: 't-pago',
    amount: 100000,
    categoryId: null,
    category: null,
    paymentMethod: 'TRANSFER',
    description: 'Pago de tarjeta',
    flowType: 'CARD_PAYMENT',
    ...partial,
  } as never);

/** El abono a una deuda (módulo 6): egreso sin categoría. */
const paymentOfDebt = (partial: Record<string, unknown> = {}) =>
  transaction({
    id: 't-abono',
    amount: 80000,
    categoryId: null,
    category: null,
    paymentMethod: 'CASH',
    description: 'Abono a Juan',
    flowType: 'DEBT_PAYMENT',
    ...partial,
  } as never);

const sheet = () => screen.queryByText('Editar movimiento');

beforeEach(() => {
  listMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
  categories.mockReset().mockResolvedValue([{ ...FOOD, entries: 0, usageCount: 0 }] as never);
});

/** Dibuja Movimientos con esos movimientos y espera a que aparezca el primero (por su monto). */
async function show(items: ListedTransaction[], firstAmount: string) {
  listMock.mockResolvedValue({ items, nextCursor: null });
  await render(<Transactions />);
  await screen.findByText(firstAmount);
}

describe('Movimientos: un pago de tarjeta', () => {
  it('CA-RF32-F39 se ve como un egreso con "Pago de tarjeta", "− $ 100.000" y "Pago de tarjeta · Transferencia"', async () => {
    await show([paymentOfCard()], '− $ 100.000');

    expect(screen.getByText('Pago de tarjeta')).toBeOnTheScreen();
    expect(screen.getByText('− $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta · Transferencia')).toBeOnTheScreen();
  });

  it('CA-RF32-F39 si el usuario le puso una nota, el título es la nota y el subtítulo sigue siendo "Pago de tarjeta · Transferencia"', async () => {
    await show([paymentOfCard({ description: 'Cuota de noviembre' })], '− $ 100.000');

    expect(screen.getByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta · Transferencia')).toBeOnTheScreen();
  });

  it('CA-RF32-F39 si llegara sin descripción, el título es "Pago de tarjeta" y nunca "Sin categoría"', async () => {
    await show([paymentOfCard({ description: '' })], '− $ 100.000');

    expect(screen.getByText('Pago de tarjeta')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta · Transferencia')).toBeOnTheScreen();
    expect(screen.queryByText('Sin categoría')).toBeNull();
  });

  it('CA-RF32-F39 el método del pago es el que trae el movimiento', async () => {
    await show([paymentOfCard({ paymentMethod: 'CASH' })], '− $ 100.000');

    expect(screen.getByText('Pago de tarjeta · Efectivo')).toBeOnTheScreen();
  });

  it('CA-RF32-F39 los movimientos ordinarios siguen mostrando "Categoría · Método" y el dinero recibido "Dinero recibido · Método"', async () => {
    await show(
      [
        transaction(),
        paymentOfCard(),
        transaction({
          id: 't-avance',
          type: 'INCOME',
          amount: 500000,
          categoryId: null,
          category: null,
          paymentMethod: 'CASH',
          description: 'Avance en efectivo',
          flowType: 'BORROWED_MONEY',
        } as never),
      ],
      '− $ 45.000',
    );

    expect(screen.getByText('Alimentación · Tarjeta débito')).toBeOnTheScreen();
    expect(screen.getByText('Dinero recibido · Efectivo')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta · Transferencia')).toBeOnTheScreen();
    expect(screen.getAllByText(/Dinero recibido/)).toHaveLength(1);
    expect(screen.getAllByText(/^Pago de tarjeta ·/)).toHaveLength(1);
  });

  it('CA-RF32-F40 al tocar esa fila no se abre la edición ni se envía nada al backend', async () => {
    await show([paymentOfCard()], '− $ 100.000');

    await fireEvent.press(screen.getByText('Pago de tarjeta · Transferencia'));
    await act(async () => {});

    expect(sheet()).toBeNull();
    expect(screen.queryByText('Guardar cambios')).toBeNull();
    expect(screen.queryByText('Eliminar movimiento')).toBeNull();
    expect(screen.queryByText(/Elige una categoría/)).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF32-F40 tocar el título del pago tampoco abre nada', async () => {
    await show([paymentOfCard({ description: 'Cuota de noviembre' })], '− $ 100.000');

    await fireEvent.press(screen.getByText('Cuota de noviembre'));
    await act(async () => {});

    expect(sheet()).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF32-F40 los movimientos ordinarios se siguen abriendo al tocarlos', async () => {
    await show([transaction(), paymentOfCard()], '− $ 45.000');

    await fireEvent.press(screen.getByText('Almuerzo'));

    expect(await screen.findByText('Editar movimiento')).toBeOnTheScreen();
  });
});

describe('Movimientos: un abono a una deuda', () => {
  it('CA-RF32-F41 se ve con "Abono a Juan", "− $ 80.000" y "Abono a una deuda · Efectivo"', async () => {
    await show([paymentOfDebt()], '− $ 80.000');

    expect(screen.getByText('Abono a Juan')).toBeOnTheScreen();
    expect(screen.getByText('− $ 80.000')).toBeOnTheScreen();
    expect(screen.getByText('Abono a una deuda · Efectivo')).toBeOnTheScreen();
  });

  it('CA-RF32-F41 al tocarlo no se abre la edición ni se envía nada', async () => {
    await show([paymentOfDebt()], '− $ 80.000');

    await fireEvent.press(screen.getByText('Abono a Juan'));
    await act(async () => {});

    expect(sheet()).toBeNull();
    expect(screen.queryByText('Guardar cambios')).toBeNull();
    expect(screen.queryByText('Eliminar movimiento')).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe('Textos de una fila de pago o de abono', () => {
  it('CA-RF32-F39 el título es la nota si la hay y si no "Pago de tarjeta"; el subtítulo, "Pago de tarjeta · Método"', () => {
    expect(transactionTitle(paymentOfCard())).toBe('Pago de tarjeta');
    expect(transactionTitle(paymentOfCard({ description: 'Cuota de noviembre' }))).toBe(
      'Cuota de noviembre',
    );
    expect(transactionTitle(paymentOfCard({ description: '' }))).toBe('Pago de tarjeta');
    expect(transactionSubtitle(paymentOfCard())).toBe('Pago de tarjeta · Transferencia');
    expect(transactionSubtitle(paymentOfCard({ description: 'Cuota de noviembre' }))).toBe(
      'Pago de tarjeta · Transferencia',
    );
    expect(transactionSubtitle(paymentOfCard({ paymentMethod: 'DEBIT' }))).toBe(
      'Pago de tarjeta · Tarjeta débito',
    );
  });

  it('CA-RF32-F41 el subtítulo de un abono a una deuda es "Abono a una deuda · Método"', () => {
    expect(transactionSubtitle(paymentOfDebt())).toBe('Abono a una deuda · Efectivo');
    expect(transactionTitle(paymentOfDebt())).toBe('Abono a Juan');
  });

  it('CA-RF32-F39 un movimiento ordinario conserva su subtítulo y su título', () => {
    expect(transactionSubtitle(transaction())).toBe('Alimentación · Tarjeta débito');
    expect(transactionTitle(transaction({ description: '' }))).toBe('Alimentación');
  });
});
