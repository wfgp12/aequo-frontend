import {
  createFixedObligation,
  deleteBudget,
  deleteFixedObligation,
  getBudgetSummary,
  listBudgets,
  listFixedObligations,
  payFixedObligation,
  putBudget,
  undoFixedObligationPayment,
  updateFixedObligation,
} from '@/lib/api/budgets';
import { listCards, listPurchases } from '@/lib/api/cards';
import { createCategory, listCategories } from '@/lib/api/categories';
import { listTransactions } from '@/lib/api/transactions';
import { fireEvent, screen } from '@testing-library/react-native';
import { BUDGETS, CATEGORIES, movement, OBLIGATIONS, purchase, SUMMARY, VISA } from './budget-data';
import { gestureBack, theSheet } from './cards';
import { resetRouter } from './router-mock';
import { keys } from './amount';

// Ayudas de las pruebas de las pantallas de presupuesto (criteria/07-budgets.md). No son pruebas. El archivo de
// prueba que las usa simula `@/lib/api/{budgets,cards,categories,transactions}`.

export const api = {
  summary: jest.mocked(getBudgetSummary),
  budgets: jest.mocked(listBudgets),
  putBudget: jest.mocked(putBudget),
  deleteBudget: jest.mocked(deleteBudget),
  obligations: jest.mocked(listFixedObligations),
  create: jest.mocked(createFixedObligation),
  update: jest.mocked(updateFixedObligation),
  remove: jest.mocked(deleteFixedObligation),
  pay: jest.mocked(payFixedObligation),
  undo: jest.mocked(undoFixedObligationPayment),
  categories: jest.mocked(listCategories),
  createCategory: jest.mocked(createCategory),
  cards: jest.mocked(listCards),
  purchases: jest.mocked(listPurchases),
  transactions: jest.mocked(listTransactions),
};

/** Nada que cree, cambie o elimine. */
export const writes = () => [
  api.putBudget,
  api.deleteBudget,
  api.create,
  api.update,
  api.remove,
  api.pay,
  api.undo,
];

export function resetApi() {
  Object.values(api).forEach((mock) => mock.mockReset());
  resetRouter();
  api.summary.mockResolvedValue(SUMMARY);
  api.obligations.mockResolvedValue(OBLIGATIONS);
  api.categories.mockResolvedValue(CATEGORIES);
  api.budgets.mockResolvedValue(BUDGETS);
  api.cards.mockResolvedValue([VISA]);
  api.purchases.mockResolvedValue([purchase()]);
  api.transactions.mockResolvedValue({ items: [movement()], nextCursor: null });
  api.create.mockResolvedValue(OBLIGATIONS[1]);
  api.update.mockResolvedValue(OBLIGATIONS[1]);
  api.pay.mockResolvedValue(OBLIGATIONS[1]);
  api.putBudget.mockResolvedValue(BUDGETS[0]);
  api.remove.mockResolvedValue(undefined);
  api.undo.mockResolvedValue(undefined);
  api.deleteBudget.mockResolvedValue(undefined);
}

/** Hoy es el 16 de diciembre de 2026 (los temporizadores se pueden adelantar a mano). */
export const useDecemberClock = () =>
  jest.useFakeTimers({
    now: new Date(2026, 11, 16, 12),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
    ],
  });

type Node = { type: string; children: (Node | string)[] | null };

const flat = (node: Node | string): string =>
  typeof node === 'string' ? node : (node.children ?? []).map(flat).join('');

/** El texto completo de cada `Text` de la pantalla, en el orden en que aparece. */
export function texts(node: unknown = screen.toJSON()): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((n) => texts(n));
  if (typeof node === 'string') return [node];
  const element = node as Node;
  return element.type === 'Text' ? [flat(element)] : texts(element.children);
}

/** De `expected`, los textos que aparecen en ese orden (con otros en medio). Se compara con `expected`. */
export function inOrder(expected: string[]) {
  const all = texts();
  let from = 0;
  return expected.filter((text) => {
    const at = all.indexOf(text, from);
    if (at >= 0) from = at + 1;
    return at >= 0;
  });
}

export const modals = () => screen.container.queryAll((node) => node.type === 'Modal').length;
export const indicators = () =>
  screen.container.queryAll((node) => node.type === 'ActivityIndicator').length;

export const sheetButton = (name: string) => theSheet().getByRole('button', { name });
export const pressInSheet = (text: string) => fireEvent.press(theSheet().getByText(text));
export const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole('button', { name }));

/** El campo de pesos de la hoja que está encima. */
export const amountField = () => theSheet().getByLabelText(/^(Monto en pesos|Amount in pesos)$/);
export const writeAmount = (value: string) => fireEvent.changeText(amountField(), keys(value));

/** Intenta salir de la hoja con "Volver" (si está) y con el gesto "atrás". */
export async function tryToLeave() {
  const back = theSheet().queryByRole('button', { name: 'Volver' });
  if (back) await fireEvent.press(back);
  await gestureBack();
}

/** Cierra con "Volver" todo lo que esté abierto, paso por paso. */
export async function closeSheets() {
  for (let step = 0; step < 6 && modals() > 0; step++) {
    await fireEvent.press(sheetButton('Volver'));
  }
}
