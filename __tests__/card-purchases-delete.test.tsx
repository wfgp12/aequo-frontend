import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { gestureBack, NETWORK, pending, VIEW_ALL } from './helpers/cards';
import { leaveToday } from './helpers/card-detail';
import { resetRouter } from './helpers/router-mock';
import { openModals } from './helpers/sheets';
import {
  ADVANCE,
  FRIDGE,
  TEXT,
  VISA_ID,
  closed,
  deleteMock,
  field,
  listMock,
  openAdvance,
  openDialog,
  openEdit,
  purchaseNotFound,
  rows,
  serve,
  setToday,
  sheet,
  sheetButton,
  updateMock,
  write,
} from './helpers/purchases';
import { expectInWindow } from './helpers/feedback';

// Eliminar una compra o un avance (criteria/19-compras-con-tarjeta.md). Hoy es el 19 de noviembre de 2026.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCardPurchases: jest.fn(),
  updatePurchase: jest.fn(),
  deletePurchase: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));

let server: ReturnType<typeof serve>;
beforeEach(() => {
  setToday();
  resetRouter();
  server = serve();
});
afterEach(() => leaveToday());

const dialogOpen = () => screen.queryByText(TEXT.deletePurchaseQuestion) !== null;
// El diálogo queda encima de la hoja: `sheet()` mira el último modal abierto, que es el diálogo
const confirm = () => fireEvent.press(sheetButton('Eliminar'));
const cancel = () => fireEvent.press(sheetButton('Cancelar'));

describe('Eliminar: la confirmación', () => {
  it('CA-RF33-21 pregunta primero, con los datos guardados, y no envía nada', async () => {
    await openEdit();
    await write('Descripción', 'Sin guardar');
    await write('Monto en pesos', '5');

    await openDialog();

    expect(sheet().getByText(TEXT.deletePurchaseDetail)).toBeOnTheScreen();
    expect(sheetButton('Cancelar')).toBeEnabled();
    expect(sheetButton('Eliminar')).toBeEnabled();
    expect(deleteMock()).not.toHaveBeenCalled();
  });

  it('CA-RF33-21 "Cancelar" cierra el diálogo y deja la edición como estaba', async () => {
    await openEdit();
    await write('Descripción', 'Sin guardar');
    await openDialog();

    await cancel();

    expect(dialogOpen()).toBe(false);
    expect(field('Descripción')).toHaveDisplayValue('Sin guardar');
    expect(deleteMock()).not.toHaveBeenCalled();
    expect(updateMock()).not.toHaveBeenCalled();
  });

  it('CA-RF33-22 el avance avisa del dinero recibido y no habla de gastos fijos', async () => {
    await openAdvance();

    await fireEvent.press(sheetButton('Eliminar avance'));

    expect(await screen.findByText(TEXT.deleteAdvanceQuestion)).toBeOnTheScreen();
    expect(sheet().getByText(TEXT.deleteAdvanceDetail)).toBeOnTheScreen();
    expect(sheet().queryByText(/gasto fijo/i)).toBeNull();
  });
});

describe('Eliminar: respuesta del servidor', () => {
  it('CA-RF33-23 confirma, cierra todo y la lista ya no muestra la compra', async () => {
    await openEdit();
    await openDialog();

    await confirm();

    await closed();
    expect(deleteMock().mock.calls).toEqual([[VISA_ID, FRIDGE.id]]);
    await waitFor(() => expect(rows(/Nevera/)).toHaveLength(0));
    expect(rows(/Arreglo del carro/)).toHaveLength(1);
    expect(listMock()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF33-23 al eliminar la única, se ve el texto de vacío', async () => {
    serve([ADVANCE]);
    await openAdvance();
    await fireEvent.press(sheetButton('Eliminar avance'));

    await confirm();

    await closed();
    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
    expect(deleteMock().mock.calls).toEqual([[VISA_ID, ADVANCE.id]]);
  });

  it('CA-RF33-23 si la lista no se puede volver a pedir, avisa con "Reintentar" y sin filas viejas', async () => {
    await openEdit();
    listMock().mockRejectedValue(new NetworkError());
    await openDialog();

    await confirm();

    await closed();
    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    expect(rows(/Nevera|Arreglo del carro/)).toHaveLength(0);
  });

  it('CA-RF33-24 mientras elimina hay una sola solicitud, un indicador y no se puede cancelar ni salir', async () => {
    const answer = pending<void>();
    deleteMock().mockReturnValue(answer.promise);
    await openEdit();
    await openDialog();
    const remove = sheetButton('Eliminar');

    await fireEvent.press(remove);
    await fireEvent.press(remove);

    expect(deleteMock()).toHaveBeenCalledTimes(1);
    expect(remove).toBeDisabled();
    expect(remove.queryAll((node) => node.type === 'ActivityIndicator')).not.toHaveLength(0);
    expect(sheetButton('Cancelar')).toBeDisabled();
    await gestureBack();
    expect(dialogOpen()).toBe(true);

    await act(async () => answer.resolvePromise());
    await closed();
  });

  it.each([
    ['la compra', '500', new ApiError(500, 'Internal server error'), TEXT.deletePurchaseFailed],
    ['la compra', 'sin conexión', new NetworkError(), NETWORK],
    ['el avance', '500', new ApiError(500, 'Internal server error'), TEXT.deleteAdvanceFailed],
  ])(
    'CA-RF33-25 si falla al eliminar %s (%s) lo explica en la ventana y deja reintentar',
    async (thing, _case, failure, message) => {
      deleteMock().mockRejectedValueOnce(failure);
      if (thing === 'la compra') await openEdit();
      else await openAdvance();
      await fireEvent.press(sheetButton(/^Eliminar (compra|avance)$/));

      await confirm();

      await expectInWindow(message);
      expect(openModals()).toHaveLength(1);
      await fireEvent.press(sheetButton(/^Eliminar (compra|avance)$/));
      await confirm();
      await closed();
      expect(deleteMock()).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    ['500', new ApiError(500, 'Internal server error'), TEXT.deletePurchaseFailed],
    ['sin conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF33-25 tras un fallo (%s), cancelar y cerrar vuelve a pedir la lista (puede que sí se haya eliminado)',
    async (_case, failure, message) => {
      deleteMock().mockImplementation(async (_card, id) => {
        server.remove(id);
        throw failure;
      });
      await openEdit();
      await openDialog();
      await confirm();
      await expectInWindow(message);

      await fireEvent.press(sheetButton('Volver'));

      await closed();
      await waitFor(() => expect(rows(/Nevera/)).toHaveLength(0));
    },
  );

  it.each([
    ['PURCHASE_NOT_FOUND', purchaseNotFound()],
    ['sin código', new ApiError(404, 'Compra no encontrada')],
  ])(
    'CA-RF33-26 si responde 404 (%s) se trata como eliminada, sin error',
    async (_case, failure) => {
      deleteMock().mockImplementation(async (_card, id) => {
        server.remove(id);
        throw failure;
      });
      await openEdit();
      await openDialog();

      await confirm();

      await closed();
      await waitFor(() => expect(rows(/Nevera/)).toHaveLength(0));
      expect(screen.queryByRole('alert', VIEW_ALL)).toBeNull();
    },
  );

  it('CA-RF33-09 con la sesión vencida (401) al eliminar no muestra un aviso propio', async () => {
    deleteMock().mockRejectedValue(new ApiError(401, 'Unauthorized'));
    await openEdit();
    await openDialog();

    await confirm();

    await waitFor(() => expect(deleteMock()).toHaveBeenCalled());
    expect(screen.queryByRole('alert', VIEW_ALL)).toBeNull();
  });
});
