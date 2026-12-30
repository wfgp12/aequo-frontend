import { listCategories } from '@/lib/api/categories';
import { listCardPurchases, updatePurchase, deletePurchase } from '@/lib/api/cards';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { setToday } from './card-detail';
import { button, textsInOrder, theSheet } from './cards';
import { VISA_ID } from './cards-data';
import { GENERAL_EXPENSES } from './english';
import { withCode } from './errors';
import { setRouteParams } from './router-mock';
import { openModals } from './sheets';
import { keys } from './amount';

// Ayudas de las pruebas de «Ver compras»: lista, edición y eliminación de compras y avances
// (criteria/19-compras-con-tarjeta.md). No son pruebas. Cada archivo simula `expo-router` (./router-mock),
// `@/lib/api/cards` (`listCardPurchases`, `updatePurchase`, `deletePurchase`) y `@/lib/api/categories`.

export { VISA_ID };

/** La forma de la compra del contrato (`coordination/contracts/compras.md`). */
export type Purchase = {
  id: string;
  cardId: string;
  categoryId: string | null;
  type: 'PURCHASE' | 'CASH_ADVANCE';
  description: string;
  value: number;
  installments: number;
  date: string;
  firstPayment: string;
  lastPaymentMonth: string;
  appliedEffectiveAnnualRate: number;
  interestFreeSingleInstallment: boolean;
  installment: number;
  createdAt: string;
  updatedAt: string;
};

export const purchaseOf = (partial: Partial<Purchase> = {}): Purchase => ({
  id: 'purchase-1',
  cardId: VISA_ID,
  categoryId: 'c-home',
  type: 'PURCHASE',
  description: 'Nevera',
  value: 1254700,
  installments: 12,
  date: '2026-11-15',
  firstPayment: '2026-12',
  lastPaymentMonth: '2027-11',
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: true,
  installment: 119802.1331718775,
  createdAt: '2026-11-15T17:00:00.000Z',
  updatedAt: '2026-11-15T17:00:00.000Z',
  ...partial,
});

export const FRIDGE = purchaseOf();
export const ADVANCE = purchaseOf({
  id: 'purchase-2',
  categoryId: null,
  type: 'CASH_ADVANCE',
  description: 'Arreglo del carro',
  value: 500000,
  installments: 6,
  date: '2026-11-10',
  installment: 89741.0851,
});

export const TEXT = {
  list: 'Compras y avances',
  loading: 'Cargando tus compras',
  empty: 'Esta tarjeta no tiene compras ni avances.',
  loadFailed: 'No pudimos cargar las compras. Inténtalo de nuevo en unos minutos.',
  cardGone: 'Esta tarjeta ya no existe.',
  saveFailed: 'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.',
  purchaseGone: 'Esta compra ya no existe.',
  advanceGone: 'Este avance ya no existe.',
  categoryGone: 'Esta categoría ya no existe. Elige otra.',
  deletePurchaseQuestion: '¿Eliminar esta compra?',
  deleteAdvanceQuestion: '¿Eliminar este avance?',
  deletePurchaseDetail:
    'Nevera · $ 1.254.700. Si con esta compra pagaste un gasto fijo, ese gasto volverá a quedar pendiente. Esta acción no se puede deshacer.',
  deleteAdvanceDetail:
    'Arreglo del carro · $ 500.000. También se quita el dinero recibido de tus movimientos. Esta acción no se puede deshacer.',
  deletePurchaseFailed: 'No pudimos eliminar la compra. Inténtalo de nuevo en unos minutos.',
  deleteAdvanceFailed: 'No pudimos eliminar el avance. Inténtalo de nuevo en unos minutos.',
};

export const listMock = () => jest.mocked(listCardPurchases);
export const updateMock = () => jest.mocked(updatePurchase);
export const deleteMock = () => jest.mocked(deletePurchase);
export const categoriesMock = () => jest.mocked(listCategories);

export const purchaseNotFound = () => withCode(404, 'PURCHASE_NOT_FOUND', 'Compra no encontrada');
export const cardNotFound = () => withCode(404, 'CARD_NOT_FOUND', 'Tarjeta no encontrada');

/** Servidor en memoria: lo que se guarda o elimina es lo que la lista vuelve a mostrar. */
export function serve(items: Purchase[] = [FRIDGE, ADVANCE]) {
  const server = {
    items: items.map((p) => ({ ...p })),
    apply(id: string, changes: Partial<Purchase>) {
      const i = server.items.findIndex((p) => p.id === id);
      server.items[i] = { ...server.items[i], ...changes };
      return { ...server.items[i] };
    },
    remove(id: string) {
      server.items = server.items.filter((p) => p.id !== id);
    },
  };
  listMock()
    .mockReset()
    .mockImplementation(async () => server.items.map((p) => ({ ...p })) as never);
  updateMock()
    .mockReset()
    .mockImplementation(async (_card, id, changes) => server.apply(id, changes as never) as never);
  deleteMock()
    .mockReset()
    .mockImplementation(async (_card, id) => server.remove(id));
  categoriesMock().mockReset().mockResolvedValue(GENERAL_EXPENSES);
  return server;
}

/** La pantalla se importa al usarla: si todavía no existe, falla cada prueba y no todo el archivo. */
export async function renderList(
  params: Record<string, string | undefined> = { id: VISA_ID, name: 'Visa Bancolombia' },
) {
  setRouteParams(params);
  const Screen = require('@/app/cards/[id]/purchases').default;
  await render(<Screen />);
}

/** Todos los botones que dicen eso, también si quedan detrás de una hoja. */
export const rows = (name: RegExp) =>
  screen.queryAllByRole('button', { name, includeHiddenElements: true });
export const row = (name: RegExp) => screen.getByRole('button', { name });

export const sheet = () => theSheet();
export const field = (label: string) => sheet().getByLabelText(label);
export const sheetButton = (name: string | RegExp) => sheet().getByRole('button', { name });
export const write = (label: string, text: string) =>
  fireEvent.changeText(
    field(label),
    /^(Monto en pesos|Amount in pesos)$/.test(label) ? keys(text) : text,
  );
export const save = () => fireEvent.press(sheetButton('Guardar cambios'));
export const closed = () => waitFor(() => expect(openModals()).toHaveLength(0));
export const flat = () => textsInOrder().join(' | ');

/** Abre la lista y la edición de la compra de ese nombre; espera el campo de la categoría si la lleva. */
export async function openEdit(name = /Nevera/, title = 'Editar compra') {
  await renderList();
  await fireEvent.press(await screen.findByRole('button', { name }));
  await screen.findByText(title);
}
export const openAdvance = () => openEdit(/Arreglo del carro/, 'Editar avance');

export async function openDialog() {
  await fireEvent.press(sheetButton('Eliminar compra'));
  await screen.findByText(TEXT.deletePurchaseQuestion);
}

export const back = () => fireEvent.press(button('Volver'));
export { setToday };
