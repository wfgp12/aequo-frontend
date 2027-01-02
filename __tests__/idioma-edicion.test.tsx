import Transactions from '@/app/transactions';
import { listCategories } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import {
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  GENERAL_EXPENSES,
  GENERAL_INCOME,
  NETWORK_EN,
  SALARY,
  useSeptemberClock,
} from './helpers/english';
import { button, pending, textsInOrder, theSheet } from './helpers/cards';
import { unknown, withCode } from './helpers/errors';
import { expectAmount } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Edición y eliminación de un movimiento en inglés (criteria/08-idiomas.md). Hoy es el 17 de septiembre de 2026; el
// backend se simula en el borde de los adaptadores.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  updateTransaction: jest.fn(),
  deleteTransaction: jest.fn(),
}));

const listMock = jest.mocked(listTransactions);
const updateMock = jest.mocked(updateTransaction);
const deleteMock = jest.mocked(deleteTransaction);

const EXPENSE: ListedTransaction = {
  id: 't1',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-09-17',
  categoryId: FOOD.id,
  category: FOOD,
  paymentMethod: 'DEBIT',
  description: '',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
};
const INCOME: ListedTransaction = {
  ...EXPENSE,
  type: 'INCOME',
  categoryId: SALARY.id,
  category: SALARY,
  paymentMethod: 'TRANSFER',
};

const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');

beforeEach(() => {
  useSeptemberClock();
  listMock.mockReset().mockResolvedValue({ items: [EXPENSE], nextCursor: null });
  updateMock.mockReset().mockResolvedValue(EXPENSE);
  deleteMock.mockReset().mockResolvedValue(undefined);
  jest
    .mocked(listCategories)
    .mockReset()
    .mockImplementation(async (type) =>
      [...GENERAL_EXPENSES, ...GENERAL_INCOME].filter((c) => c.type === type),
    );
});

afterEach(() => {
  jest.useRealTimers();
});

/** Toca la fila (se titula con su categoría) y espera la hoja de edición. */
async function openEdit(title = 'Food') {
  await render(<Transactions />);
  await fireEvent.press(await screen.findByText(title));
  await screen.findByText('Edit transaction');
}

const writeNote = (note: string) =>
  fireEvent.changeText(screen.getByLabelText('Description (optional)'), note);

describe('Hoja de edición en inglés', () => {
  it('CA-RF47-42 el título, el tipo, las etiquetas, el ejemplo y los botones están en inglés', async () => {
    await openEdit();
    const sheet = theSheet();

    expect(sheet.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Income' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Expense' })).toBeSelected();
    for (const label of ['Amount', 'Category', 'Payment method', 'Date']) {
      expect(sheet.getByText(label)).toBeOnTheScreen();
    }
    expect(sheet.getByText('Description (optional)')).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Amount in pesos'), '$ 45.000,00');
    expect(screen.getByPlaceholderText('Add a note')).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Save changes' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Delete transaction' })).toBeOnTheScreen();
  });

  it('CA-RF47-10 los valores actuales se leen en inglés, con la categoría general traducida', async () => {
    await openEdit();

    expect(screen.getByRole('button', { name: 'Category, Food' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Payment method, Debit card' })).toBeOnTheScreen();
  });

  it('CA-RF47-10 / CA-RF47-42 al elegir otra categoría general se anuncia en inglés y se envía su categoryId', async () => {
    await openEdit();
    await fireEvent.press(button('Category, Food'));

    await fireEvent.press(await screen.findByLabelText('Transport'));

    expect(screen.getByRole('button', { name: 'Category, Transport' })).toBeOnTheScreen();
    await fireEvent.press(button('Save changes'));
    expect(updateMock).toHaveBeenCalledWith('t1', { categoryId: 'c-transport' });
  });

  it('CA-RF47-18 la fecha del campo se lee "Sep 17, 2026"', async () => {
    await openEdit();

    expect(screen.getByRole('button', { name: 'Date, Sep 17, 2026' })).toBeOnTheScreen();
  });

  it('CA-RF47-42 al desplegar la categoría, el método y la fecha, las opciones y el calendario están en inglés', async () => {
    await openEdit();

    await fireEvent.press(button('Category, Food'));
    expect(await screen.findByLabelText('Transport')).toBeOnTheScreen();
    expect(screen.getByLabelText('Search category')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add category' })).toBeOnTheScreen();

    await fireEvent.press(button('Payment method, Debit card'));
    for (const name of ['Cash', 'Debit card', 'Credit card', 'Bank transfer']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }

    await fireEvent.press(button('Date, Sep 17, 2026'));
    expect(flat()).toContain('September 2026');
    expect(flat()).toContain('Mo Tu We Th Fr Sa Su');
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Monday, September 14, 2026' })).toBeOnTheScreen();
  });
});

describe('Avisos y errores al editar', () => {
  it.each([
    ['egreso', EXPENSE, 'Food', 'Income', 'Choose an income category to save.'],
    ['ingreso', INCOME, 'Salary', 'Expense', 'Choose an expense category to save.'],
  ])(
    'CA-RF47-43 al cambiar el tipo de un %s sin elegir categoría muestra "Choose" y el aviso en inglés',
    async (_case, item, title, newType, notice) => {
      listMock.mockResolvedValue({ items: [item], nextCursor: null });
      await openEdit(title);

      await fireEvent.press(button(newType));
      expect(screen.getByText('Choose')).toBeOnTheScreen();
      await fireEvent.press(button('Save changes'));

      expect(screen.getByRole('alert')).toHaveTextContent(notice);
      expect(updateMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF47-43 al tocar "Credit card" el aviso nombra el botón "Add expense"', async () => {
    await openEdit();
    await fireEvent.press(button('Payment method, Debit card'));

    await fireEvent.press(button('Credit card'));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Credit card purchases are added with “Add expense”. Choose another method here.',
    );
  });

  it.each([
    [
      'CA-RF47-22',
      'una categoría que ya no existe',
      withCode(404, 'CATEGORY_NOT_FOUND'),
      'This category no longer exists. Choose another one.',
    ],
    [
      'CA-RF47-22',
      'un movimiento que ya no existe',
      withCode(404, 'TRANSACTION_NOT_FOUND'),
      'This transaction no longer exists.',
    ],
    [
      'CA-RF47-22',
      'un movimiento de otro módulo',
      withCode(409, 'TRANSACTION_OWNED_BY_OTHER_MODULE'),
      "This transaction comes from cards or debts and can't be changed here.",
    ],
    [
      'CA-RF47-20',
      'un caso sin texto propio',
      unknown(),
      "We couldn't save your changes. Check the details and try again.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al guardar avisa en inglés y conserva lo escrito', async (...row) => {
    const [, , failure, notice] = row;
    updateMock.mockRejectedValue(failure);
    await openEdit();
    await writeNote('Cena');

    await fireEvent.press(button('Save changes'));

    await expectInWindow(notice);
    expect(screen.getByLabelText('Description (optional)').props.value).toBe('Cena');
    expect(button('Save changes')).toBeEnabled();
  });
});

describe('Eliminar en inglés', () => {
  async function openDialog() {
    await openEdit();
    await fireEvent.press(button('Delete transaction'));
    await screen.findByText('Delete this transaction?');
  }
  const confirm = () => theSheet().getByRole('button', { name: 'Delete' });

  it('CA-RF47-44 el diálogo dice qué se elimina, en inglés, con "Cancel" y "Delete"', async () => {
    await openDialog();

    expect(
      theSheet().getByText("Food · $ 45.000 · Sep 17. This can't be undone."),
    ).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    expect(confirm()).toBeOnTheScreen();
  });

  it('CA-RF47-44 / CA-RF47-01 el diálogo se anuncia en inglés al lector de pantalla', async () => {
    await openDialog();

    // La etiqueta de accesibilidad del diálogo, aparte del título que se ve
    expect(theSheet().getByLabelText('Delete this transaction?')).toBeOnTheScreen();
  });

  it('CA-RF47-44 con el doble toque envía una sola solicitud', async () => {
    const response = pending<void>();
    deleteMock.mockReturnValue(response.promise);
    await openDialog();
    const remove = confirm();

    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith('t1');
  });

  it.each([
    [
      'CA-RF47-22',
      'un movimiento de otro módulo',
      withCode(409, 'TRANSACTION_OWNED_BY_OTHER_MODULE'),
      "This transaction comes from cards or debts and can't be deleted here.",
    ],
    [
      'CA-RF47-20',
      'un caso sin texto propio',
      unknown(),
      "We couldn't delete the transaction. Please try again in a few minutes.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al eliminar avisa en inglés y deja reintentar', async (...row) => {
    const [, , failure, notice] = row;
    deleteMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(confirm());

    await expectInWindow(notice);
    // La pregunta se cerró: se vuelve a abrir para reintentar
    expect(screen.queryByText('Delete this transaction?')).toBeNull();
    await fireEvent.press(button('Delete transaction'));
    expect(confirm()).toBeEnabled();
  });
});
