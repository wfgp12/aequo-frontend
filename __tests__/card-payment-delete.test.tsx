import { ApiError, NetworkError } from '@/lib/api/client';
import { updateCard, createCard, deleteCard, listCards, type CardPayment } from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  leaveToday,
  setToday,
  hasButton,
  hasText,
  showDetail,
  PAYMENT_2,
  PAYMENT_3,
  PAYMENT_PARTIAL,
  paymentsRequested,
  flat,
  projectionRequested,
  WITHOUT_PAYMENTS,
  serveDetail,
  TEXT,
  VISA_ID,
} from './helpers/card-detail';
import { withCode, unknown, httpError, MESSAGE_AND_ACTION, routeNotFound } from './helpers/errors';
import { deletePaymentMock, registerPaymentMock, TEXT_PAYMENT } from './helpers/card-payment';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, VIEW_ALL } from './helpers/cards';

// Eliminar un pago desde el detalle de la tarjeta (criterios/05-pago-de-tarjeta.md, CA-RF32-F34 a F38). El backend
// se simula en el borde del adaptador (lib/api/cards) con una lista de pagos en memoria: lo que se elimina es lo
// que el detalle vuelve a mostrar. Hoy es el 19 de noviembre de 2026.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
  listCardPayments: jest.fn(),
  createCardPayment: jest.fn(),
  deleteCardPayment: jest.fn(),
}));

beforeEach(() => {
  setToday();
  resetRouter();
  jest.mocked(listCards).mockReset();
  jest.mocked(createCard).mockReset();
  jest.mocked(updateCard).mockReset();
  jest.mocked(deleteCard).mockReset();
  deletePaymentMock().mockReset();
  registerPaymentMock().mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

const DELETE_PAYMENT_3 = 'Eliminar el pago de $ 100.000, 15 de noviembre de 2026';
const DELETE_PAYMENT_2 = 'Eliminar el pago de $ 50.000, 10 de noviembre de 2026';
const DETAIL_OF_DIALOG =
  'Pago de tarjeta · $ 100.000 · 15 de noviembre de 2026. Esta acción no se puede deshacer.';

const dialogOpen = () => screen.queryByText(TEXT_PAYMENT.titleDialog) !== null;
const hasAlert = () => screen.queryByRole('alert') !== null;
const deleteMock = () => deletePaymentMock();

/** El detalle con un servidor de pagos en memoria: lo eliminado deja de venir en la lista y en las cifras. */
async function withPayments(initial: CardPayment[] = [PAYMENT_3, PAYMENT_2]) {
  const server = { items: [...initial] };
  deleteMock().mockImplementation(async (_cardId, paymentId) => {
    server.items = server.items.filter((p) => p.id !== paymentId);
  });
  await showDetail({
    payments: () => server.items.map((p) => ({ ...p })),
    projection: (month) =>
      server.items.length ? { ...PAYMENT_PARTIAL, month } : { ...WITHOUT_PAYMENTS, month },
  });
  return server;
}
async function openDialog(name = DELETE_PAYMENT_3) {
  await fireEvent.press(button(name));
  await screen.findByText(TEXT_PAYMENT.titleDialog);
}

describe('Eliminar un pago: la confirmación', () => {
  it('CA-RF32-F34 cada pago tiene su botón de eliminar y al tocarlo se pide confirmación, sin llamar todavía a eliminarPago', async () => {
    await withPayments();
    expect(button(DELETE_PAYMENT_3)).toBeOnTheScreen();
    expect(button(DELETE_PAYMENT_2)).toBeOnTheScreen();

    await fireEvent.press(button(DELETE_PAYMENT_3));

    expect(await screen.findByText('¿Eliminar este pago?')).toBeOnTheScreen();
    expect(screen.getByText(DETAIL_OF_DIALOG)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
    expect(deleteMock()).not.toHaveBeenCalled();
  });

  it('CA-RF32-F34 "Cancelar" cierra el diálogo sin llamar a nada y el pago sigue ahí', async () => {
    await withPayments();
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).not.toHaveBeenCalled();
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(button(DELETE_PAYMENT_3)).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de este mes')).toBeOnTheScreen();
  });

  it('CA-RF32-F35 "Eliminar" llama a eliminarPago una sola vez, cierra el diálogo y vuelve a pedir la proyección y los pagos del mes', async () => {
    await withPayments();
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).toHaveBeenCalledTimes(1);
    expect(deleteMock()).toHaveBeenCalledWith(VISA_ID, 'pago-3');
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
  });

  it('CA-RF32-F35 con lo que responden, la fila ya no está y se ven las demás, sin aviso de "eliminado"', async () => {
    await withPayments();
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(hasButton(DELETE_PAYMENT_3)).toBe(false));
    expect(button(DELETE_PAYMENT_2)).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de este mes')).toBeOnTheScreen();
    expect(hasAlert()).toBe(false);
    expect(flat()).not.toMatch(/eliminad/i);
  });

  it('CA-RF32-F35 si era el último pago del mes, la sección desaparece y lo pagado y la diferencia muestran las cifras nuevas', async () => {
    await withPayments([PAYMENT_3]);
    expect(screen.getByLabelText('Este mes has pagado, $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 246.270')).toBeOnTheScreen();
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(screen.queryByText('Tus pagos de este mes')).toBeNull());
    expect(hasButton(DELETE_PAYMENT_3)).toBe(false);
    expect(await screen.findByLabelText('Este mes has pagado, $ 0')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 346.270')).toBeOnTheScreen();
    expect(screen.queryByText('Te falta pagar $ 246.270')).toBeNull();
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF32-F36 mientras elimina, el botón muestra un indicador y no se puede tocar; dos toques llaman una sola vez', async () => {
    await withPayments();
    await openDialog();
    const response = pending<void>();
    deleteMock().mockReturnValueOnce(response.promise);
    const confirm = button('Eliminar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(theSheet().queryByText('Eliminar')).toBeNull();
    expect(confirm).toBeDisabled();
    expect(deleteMock()).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise());
    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF32-F37 si el pago ya no existe (404) se da por eliminado: el diálogo se cierra, se vuelve a pedir todo y no hay aviso de error', async () => {
    const server = await withPayments();
    deleteMock().mockImplementation(async () => {
      // Ya lo habían eliminado desde otro dispositivo
      server.items = server.items.filter((p) => p.id !== 'pago-3');
      throw new ApiError(404, 'Pago no encontrado');
    });
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(hasButton(DELETE_PAYMENT_3)).toBe(false));
    expect(hasAlert()).toBe(false);
    expect(hasText('Pago no encontrado')).toBe(false);
    expect(hasText(TEXT_PAYMENT.errorDelete)).toBe(false);
    expect(hasText(TEXT.isResourceGone)).toBe(false);
  });
});

describe('Eliminar un pago: si falla', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['con un error del servidor (500)', new ApiError(500, 'x'), TEXT_PAYMENT.errorDelete],
    ['con un error de datos (400)', new ApiError(400, 'x'), TEXT_PAYMENT.errorDelete],
  ])(
    'CA-RF32-F38 si falla %s avisa dentro del diálogo, que sigue abierto, y el pago sigue en la lista',
    async (_cause, error, notice) => {
      await withPayments();
      deleteMock().mockRejectedValueOnce(error);
      await openDialog();

      await fireEvent.press(button('Eliminar'));

      expect(await screen.findByRole('alert')).toHaveTextContent(notice);
      expect(dialogOpen()).toBe(true);
      expect(screen.getByText(notice)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: DELETE_PAYMENT_3, ...VIEW_ALL })).toBeOnTheScreen();
      expect(projectionRequested()).toHaveBeenCalledTimes(1);
      expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF32-F38 después de un fallo puede volver a tocar "Eliminar" y esta vez se elimina', async () => {
    await withPayments();
    deleteMock().mockRejectedValueOnce(new ApiError(500, 'x'));
    await openDialog();
    await fireEvent.press(button('Eliminar'));
    await screen.findByRole('alert');

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(hasButton(DELETE_PAYMENT_3)).toBe(false));
  });

  it('CA-RF32-F38 ante un 401 el diálogo no muestra un aviso de error propio', async () => {
    await withPayments();
    deleteMock().mockRejectedValueOnce(new ApiError(401, 'x'));
    await openDialog();

    await fireEvent.press(button('Eliminar'));
    await waitFor(() => expect(deleteMock()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    expect(hasText(TEXT_PAYMENT.errorDelete)).toBe(false);
    expect(hasText(NETWORK)).toBe(false);
  });
});

// criterios/08-codigos-de-error.md
describe('Eliminar un pago: códigos de error', () => {
  it('CA-RNF04-11 con PAGO_NO_ENCONTRADO se da por eliminado, sin aviso', async () => {
    const server = await withPayments();
    deleteMock().mockImplementation(async () => {
      server.items = server.items.filter((p) => p.id !== 'pago-3');
      throw withCode(404, 'CARD_PAYMENT_NOT_FOUND');
    });
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    await waitFor(() => expect(hasButton(DELETE_PAYMENT_3)).toBe(false));
    expect(hasAlert()).toBe(false);
  });

  it.each([
    ['CA-RNF04-15', 'una dirección que no existe', routeNotFound(), TEXT_PAYMENT.errorDelete],
    ['CA-RNF04-17', 'HTTP_ERROR', httpError(), TEXT_PAYMENT.errorDelete],
    ['CA-RNF04-18', 'un caso sin texto propio', unknown(), MESSAGE_AND_ACTION],
  ])('%s con %s avisa dentro del diálogo y el pago sigue', async (_id, _case, failure, notice) => {
    await withPayments();
    deleteMock().mockRejectedValueOnce(failure);
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(notice);
    expect(dialogOpen()).toBe(true);
    expect(screen.getByRole('button', { name: DELETE_PAYMENT_3, ...VIEW_ALL })).toBeOnTheScreen();
  });
});
