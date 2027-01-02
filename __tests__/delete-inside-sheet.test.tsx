import { LimitSheet } from '@/components/budget/limit-sheet';
import { ObligationSheet } from '@/components/budget/obligation-sheet';
import { CardSheet } from '@/components/cards/card-sheet';
import { FixedChargeSheet } from '@/components/cards/fixed-charge-sheet';
import { PanelContext } from '@/components/cards/form-sheet';
import { PurchaseSheet } from '@/components/cards/purchase-sheet';
import { EditCategorySheet } from '@/components/categories/edit-category-sheet';
import { IncomeSheet } from '@/components/recurring-incomes/income-sheet';
import { ActualSavingsSheet } from '@/components/savings/actual-savings-sheet';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { deleteBudget, deleteFixedObligation, undoFixedObligationPayment } from '@/lib/api/budgets';
import { deleteCard, deleteFixedCharge, deletePurchase } from '@/lib/api/cards';
import { deleteCategory, listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createRecurringIncome, deleteRecurringIncome } from '@/lib/api/recurring-incomes';
import { getMonthGoal, saveActualSavings } from '@/lib/api/savings';
import { deleteTransaction, type ListedTransaction } from '@/lib/api/transactions';
import {
  act,
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { BUDGETS, CATEGORIES, ENERGY, RENT } from './helpers/budget-data';
import { button, gestureBack, NETWORK, pending, VIEW_ALL } from './helpers/cards';
import { NETFLIX, VISA, VISA_ID } from './helpers/cards-data';
import { FRIDGE } from './helpers/purchases';
import { fill, save, useDecember18 } from './helpers/recurring';
import { CATEGORIES as INCOME_CATEGORIES, SALARY } from './helpers/recurring-data';
import { openModals } from './helpers/sheets';
import { expectInWindow } from './helpers/feedback';

// Confirmar dentro de la hoja (criteria/25-delete-inside-sheet.md, issue #181). Cada hoja se pinta sola, con sus
// propiedades, y se simula el backend en el borde de los adaptadores.

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('@/lib/api/budgets', () => ({
  deleteBudget: jest.fn(),
  deleteFixedObligation: jest.fn(),
  undoFixedObligationPayment: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  deleteCard: jest.fn(),
  deleteFixedCharge: jest.fn(),
  deletePurchase: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));
jest.mock('@/lib/api/recurring-incomes', () => ({
  createRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(async () => []),
}));
jest.mock('@/lib/api/savings', () => ({
  getMonthGoal: jest.fn(),
  saveActualSavings: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  deleteTransaction: jest.fn(),
}));

const PET: Parameters<typeof EditCategorySheet>[0]['category'] = {
  id: 'u-pets',
  name: 'Mascotas',
  type: 'EXPENSE',
  isDefault: false,
  systemKey: null,
  icon: 'TAG',
  entries: 0,
  usageCount: 0,
};
const LUNCH: ListedTransaction = {
  id: 't-a',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-09-17',
  categoryId: 'c-food',
  category: CATEGORIES[0],
  paymentMethod: 'DEBIT',
  description: 'Almuerzo',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
};

const onClose = jest.fn();
const onChanged = jest.fn();
const handlers = { onClose, onChanged };

type Case = {
  name: string;
  sheet: (variant: 'sheet' | 'panel') => ReactElement;
  /** Título de la hoja. */
  title: string;
  /** El botón de la hoja que pide eliminar. */
  ask: string;
  question: string;
  confirm: string;
  /** El adaptador que hace el borrado. */
  remove: () => jest.Mock;
};

const SHEETS: Case[] = [
  {
    name: 'la tarjeta',
    sheet: () => <CardSheet card={VISA} {...handlers} />,
    title: 'Editar tarjeta',
    ask: 'Eliminar tarjeta',
    question: '¿Eliminar esta tarjeta?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteCard),
  },
  {
    name: 'el cargo fijo',
    sheet: () => <FixedChargeSheet cardId={VISA_ID} charge={NETFLIX} {...handlers} />,
    title: 'Editar cargo fijo',
    ask: 'Eliminar cargo fijo',
    question: '¿Eliminar este cargo fijo?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteFixedCharge),
  },
  {
    name: 'la compra',
    sheet: () => <PurchaseSheet cardId={VISA_ID} purchase={FRIDGE} {...handlers} />,
    title: 'Editar compra',
    ask: 'Eliminar compra',
    question: '¿Eliminar esta compra?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deletePurchase),
  },
  {
    name: 'el límite',
    sheet: () => (
      <LimitSheet category={CATEGORIES[0]} budget={BUDGETS[0]} month="2026-12" {...handlers} />
    ),
    title: 'Límite de Alimentación',
    ask: 'Quitar límite',
    question: '¿Quitar este límite?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteBudget),
  },
  {
    name: 'el gasto fijo del mes',
    sheet: () => <ObligationSheet obligation={ENERGY} month="2026-12" {...handlers} />,
    title: 'Gasto fijo',
    ask: 'Quitar de este mes',
    question: '¿Quitar este gasto fijo?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteFixedObligation),
  },
  {
    name: 'el pago del gasto fijo',
    sheet: () => <ObligationSheet obligation={RENT} month="2026-12" {...handlers} />,
    title: 'Gasto fijo',
    ask: 'Deshacer el pago',
    question: '¿Deshacer el pago?',
    confirm: 'Deshacer el pago',
    remove: () => jest.mocked(undoFixedObligationPayment),
  },
  {
    name: 'la categoría',
    sheet: (variant) => <EditCategorySheet category={PET} variant={variant} {...handlers} />,
    title: 'Editar categoría',
    ask: 'Eliminar categoría',
    question: '¿Eliminar "Mascotas"?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteCategory),
  },
  {
    name: 'el ingreso recurrente',
    sheet: () => <IncomeSheet income={SALARY} {...handlers} />,
    title: 'Ingreso recurrente',
    ask: 'Eliminar ingreso recurrente',
    question: '¿Eliminar este ingreso recurrente?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteRecurringIncome),
  },
  {
    name: 'el ahorro anotado',
    sheet: () => <ActualSavingsSheet period="2026-08" actualSavings={250000} {...handlers} />,
    title: 'Ahorro de agosto 2026',
    ask: 'Borrar lo anotado',
    question: '¿Borrar lo anotado?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(saveActualSavings) as jest.Mock,
  },
  {
    name: 'el movimiento',
    sheet: (variant) => <EditTransactionSheet item={LUNCH} variant={variant} {...handlers} />,
    title: 'Editar movimiento',
    ask: 'Eliminar movimiento',
    question: '¿Eliminar este movimiento?',
    confirm: 'Eliminar',
    remove: () => jest.mocked(deleteTransaction),
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  SHEETS.forEach((c) => c.remove().mockReset().mockResolvedValue(undefined));
  jest.mocked(listCategories).mockResolvedValue(CATEGORIES);
  jest.mocked(getMonthGoal).mockResolvedValue({ id: 'goal-1' } as never);
});

type Node = ReturnType<typeof openModals>[number];

/** Las ventanas que no están metidas en otra: las que quedan «una al lado de la otra». */
const outerWindows = () =>
  openModals().filter((modal) => {
    for (let node = modal.parent; node; node = node.parent) if (node.type === 'Modal') return false;
    return true;
  });

/** La ventana más cercana que contiene el elemento. */
const windowOf = (element: Node) => {
  let node: Node | null = element;
  while (node && node.type !== 'Modal') node = node.parent;
  return node;
};

function expectInsideSheet(question: string, title: string) {
  expect(outerWindows()).toHaveLength(1);
  const sheet = within(outerWindows()[0]);
  expect(sheet.getByLabelText(question)).toBeOnTheScreen();
  expect(sheet.getAllByText(title, VIEW_ALL).length).toBeGreaterThan(0);
}

/** La pregunta: se busca por su nombre para el lector de pantalla. */
const confirmation = (c: Case) => within(screen.getByLabelText(c.question));
const confirmButton = (c: Case) => confirmation(c).getByRole('button', { name: c.confirm });
const cancelButton = (c: Case) => confirmation(c).getByRole('button', { name: 'Cancelar' });
const asking = (c: Case) => screen.queryByLabelText(c.question) !== null;
const sheetOpen = (c: Case) => screen.queryAllByText(c.title, VIEW_ALL).length > 0;
const ask = (c: Case) => fireEvent.press(button(c.ask));

async function open(c: Case) {
  await render(c.sheet('sheet'));
  await ask(c);
}

describe.each(SHEETS)('Confirmar desde la hoja: $name', (c) => {
  it('CA-RF06-219 la pregunta aparece dentro de la ventana de la hoja y no envía nada', async () => {
    await open(c);

    expect(cancelButton(c)).toBeEnabled();
    expect(confirmButton(c)).toBeEnabled();
    expect(c.remove()).not.toHaveBeenCalled();
    expectInsideSheet(c.question, c.title);
  });

  it('CA-RF06-220 «Cancelar» y «atrás» cierran solo la pregunta', async () => {
    await open(c);

    await fireEvent.press(cancelButton(c));
    expect(asking(c)).toBe(false);
    expect(sheetOpen(c)).toBe(true);

    await ask(c);
    await gestureBack();
    expect(asking(c)).toBe(false);
    expect(sheetOpen(c)).toBe(true);

    expect(onClose).not.toHaveBeenCalled();
    expect(c.remove()).not.toHaveBeenCalled();
  });

  it('CA-RF06-221 mientras elimina envía una sola vez, no deja salir y espera dentro de la hoja', async () => {
    const answer = pending<void>();
    c.remove().mockReturnValue(answer.promise);
    await open(c);
    const confirm = confirmButton(c);
    const cancel = cancelButton(c);

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(c.remove()).toHaveBeenCalledTimes(1);
    expect(confirm.queryAll((node) => node.type === 'ActivityIndicator')).not.toHaveLength(0);
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    await gestureBack();
    expect(asking(c)).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    expectInsideSheet(c.question, c.title);

    await act(async () => answer.resolvePromise());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-222 si falla, la pregunta se cierra, avisa en la hoja y se puede volver a intentar', async () => {
    c.remove().mockRejectedValueOnce(new NetworkError());
    await open(c);

    await fireEvent.press(confirmButton(c));

    await expectInWindow(NETWORK);
    expect(screen.queryByLabelText(c.question)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    await ask(c);
    expectInsideSheet(c.question, c.title);
    await fireEvent.press(confirmButton(c));
    expect(c.remove()).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['se elimina', () => Promise.resolve()],
    ['ya no existía', () => Promise.reject(new ApiError(404, 'No encontrado'))],
  ])(
    'CA-RF06-223 si %s, cierra la hoja y vuelve a cargar, sin aviso de error',
    async (_case, answer) => {
      c.remove().mockImplementationOnce(answer);
      await open(c);

      await fireEvent.press(confirmButton(c));

      expect(c.remove()).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onChanged).toHaveBeenCalled();
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('CA-RF06-224 el lector de pantalla no alcanza lo de la hoja mientras pregunta', async () => {
    await open(c);

    const behind = screen.getAllByText(c.title, VIEW_ALL)[0];
    const otherWindow = windowOf(behind) !== windowOf(screen.getByLabelText(c.question));
    expect(otherWindow || isHiddenFromAccessibility(behind)).toBe(true);
  });

  it('CA-RF06-226 en escritorio la pregunta es una ventana y el panel sigue siendo panel', async () => {
    await render(<PanelContext.Provider value>{c.sheet('panel')}</PanelContext.Provider>);
    expect(openModals()).toHaveLength(0);

    await ask(c);

    expect(openModals()).toHaveLength(1);
    const dialog = within(openModals()[0]);
    expect(dialog.getByLabelText(c.question)).toBeOnTheScreen();
    expect(dialog.queryByText(c.title, VIEW_ALL)).toBeNull();
  });
});

describe('Confirmar desde la hoja: «Hoy es el día de este ingreso»', () => {
  const NOTICE = 'Hoy es el día de este ingreso';
  afterEach(() => jest.useRealTimers());

  it('CA-RF06-225 aparece dentro de la ventana de la hoja, «Volver» y «atrás» solo lo cierran y guarda una vez', async () => {
    useDecember18();
    jest.mocked(listCategories).mockResolvedValue(INCOME_CATEGORIES);
    jest.mocked(createRecurringIncome).mockResolvedValue(SALARY);
    await render(<IncomeSheet income={null} {...handlers} />);
    await fill({ day: '18' });
    const notice = () => within(screen.getByLabelText(NOTICE));

    await fireEvent.press(save());
    await fireEvent.press(notice().getByRole('button', { name: 'Volver' }));
    expect(screen.queryByLabelText(NOTICE)).toBeNull();

    await fireEvent.press(save());
    await gestureBack();
    expect(screen.queryByLabelText(NOTICE)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(createRecurringIncome).not.toHaveBeenCalled();

    await fireEvent.press(save());
    expectInsideSheet(NOTICE, 'Ingreso recurrente');

    await fireEvent.press(notice().getByRole('button', { name: 'Guardar igual' }));
    expect(createRecurringIncome).toHaveBeenCalledTimes(1);
  });
});
