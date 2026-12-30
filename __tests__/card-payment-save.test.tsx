import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  type CardPayment,
  type CardProjection,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  leaveToday,
  setToday,
  hasLoading,
  showDetail,
  PAYMENT_3,
  PAYMENT_PARTIAL,
  paymentsRequested,
  flat,
  projectionRequested,
  serveDetail,
  cardRequested,
  TEXT,
  VISA_ID,
} from './helpers/card-detail';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
  ERROR_ALERT,
  expectNoDoubtAfter,
} from './helpers/errors';
import {
  openSheet,
  buttonSavePayment,
  fieldNote,
  fieldValue,
  keysOfPayment,
  bodiesOfPayment,
  deletePaymentMock,
  writeNote,
  writeValue,
  waitSheetClosed,
  saveAndConfirm,
  sheetOpen,
  showSheetFilled,
  paymentRegisteredOf,
  registerPaymentMock,
  TEXT_PAYMENT,
} from './helpers/card-payment';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, UUID, VIEW_ALL } from './helpers/cards';

// Registrar un pago: lo que se ve al guardar, los errores, la clave de idempotencia y la sesión vencida
// (criteria/05-pago-de-tarjeta.md, CA-RF32-F13 a F24, F49 y F50). El backend se simula en el borde del adaptador
// (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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
  registerPaymentMock().mockReset().mockResolvedValue(paymentRegisteredOf());
  serveDetail();
});
afterEach(() => leaveToday());

const tap = (name: string) => fireEvent.press(button(name));
const hasAlert = () => screen.queryByRole('alert') !== null;
const hasText = (text: string | RegExp) => screen.queryByText(text) !== null;
/** Lo que se ve de la hoja, sin lo que queda detrás de ella. */
const inTheSheet = (text: string | RegExp) => theSheet().queryByText(text) !== null;
const backFromConfirmation = () => theSheet().getByRole('button', { name: 'Volver' });

/** El detalle de "Visa Bancolombia" con cifras y la hoja llena con $ 100.000 de hoy, por transferencia. */
async function sheetWithFigures(value = '100000') {
  await showDetail();
  await openSheet();
  await writeValue(value);
}

describe('Registrar un pago: la confirmación', () => {
  it('CA-RF32-F13 al guardar ve "¡Listo!", "Registramos tu pago de $ 100.000 a Visa Bancolombia." y el botón "Listo", sin el formulario', async () => {
    await sheetWithFigures();

    await saveAndConfirm();

    expect(
      screen.getByText('Registramos tu pago de $ 100.000 a Visa Bancolombia.'),
    ).toBeOnTheScreen();
    expect(button('Listo')).toBeOnTheScreen();
    expect(screen.queryByText('Guardar pago')).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.queryByLabelText('Nota')).toBeNull();
    expect(screen.queryByText('Valor del pago')).toBeNull();
  });

  it('CA-RF32-F13 el valor de la confirmación sale de la respuesta del guardado, no de lo escrito', async () => {
    registerPaymentMock().mockResolvedValue(paymentRegisteredOf({ value: 120000 }));
    await sheetWithFigures('100000');

    await saveAndConfirm();

    expect(
      screen.getByText('Registramos tu pago de $ 120.000 a Visa Bancolombia.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/\$ 100\.000 a Visa/)).toBeNull();
  });

  it('CA-RF32-F13 mientras se ve la confirmación no se llama otra vez a registrarPago ni se vuelve a pedir nada', async () => {
    await sheetWithFigures();

    await saveAndConfirm();
    await act(async () => {});

    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(deletePaymentMock()).not.toHaveBeenCalled();
  });

  it('CA-RF32-F14 muestra la comparación del mes del pago tal como llega, con el mes por su nombre', async () => {
    await sheetWithFigures();

    await saveAndConfirm();

    expect(screen.getByText('Estimado de noviembre 2026: $ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('Pagado en noviembre 2026: $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 246.270')).toBeOnTheScreen();
  });

  it('CA-RF32-F14 si el pago es de otro mes, la comparación nombra ese mes y nunca dice "este mes"', async () => {
    registerPaymentMock().mockResolvedValue(
      paymentRegisteredOf(
        { date: '2026-10-28' },
        { month: '2026-10', estimated: 200000, paid: 150000, difference: -50000 },
      ),
    );
    await sheetWithFigures();

    await saveAndConfirm();

    expect(screen.getByText('Estimado de octubre 2026: $ 200.000')).toBeOnTheScreen();
    expect(screen.getByText('Pagado en octubre 2026: $ 150.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 50.000')).toBeOnTheScreen();
    expect(inTheSheet(/este mes/i)).toBe(false);
  });

  it.each([
    ['negativa', 'Te falta pagar $ 246.270', -246270.05016469],
    ['positiva', 'Pagaste de más $ 53.730', 53729.94983531],
    ['cero', 'Pagaste justo lo estimado', 0],
  ])(
    'CA-RF32-F15 una diferencia %s se dice con palabras cotidianas: "%s"',
    async (_sign, text, difference) => {
      registerPaymentMock().mockResolvedValue(paymentRegisteredOf({}, { difference }));
      await sheetWithFigures();

      await saveAndConfirm();

      expect(screen.getByText(text)).toBeOnTheScreen();
      const seen = flat();
      expect(seen).not.toMatch(/−|diferencia|difference|NaN|undefined/i);
      expect(seen).not.toMatch(/\$ [\d.]*,/);
    },
  );

  it.each([
    [-0.05016469, 'Pagaste justo lo estimado'],
    [0.4, 'Pagaste justo lo estimado'],
    [-0.6, 'Te falta pagar $ 1'],
  ])(
    'CA-RF32-F16 una diferencia de %s se lee como "%s": menos de medio peso cuenta como "justo"',
    async (difference, text) => {
      registerPaymentMock().mockResolvedValue(paymentRegisteredOf({}, { difference }));
      await sheetWithFigures();

      await saveAndConfirm();

      expect(screen.getByText(text)).toBeOnTheScreen();
      expect(screen.queryByText('Te falta pagar $ 0')).toBeNull();
      expect(screen.queryByText('Pagaste de más $ 0')).toBeNull();
    },
  );

  it('CA-RF32-F18 la confirmación muestra lo que responde el backend aunque las cifras no cuadren: "Pagaste de más $ 5"', async () => {
    registerPaymentMock().mockResolvedValue(
      paymentRegisteredOf({}, { estimated: 346270, paid: 100000, difference: 5 }),
    );
    await sheetWithFigures();

    await saveAndConfirm();

    expect(screen.getByText('Pagaste de más $ 5')).toBeOnTheScreen();
    expect(screen.getByText('Estimado de noviembre 2026: $ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('Pagado en noviembre 2026: $ 100.000')).toBeOnTheScreen();
    expect(screen.queryByText('Te falta pagar $ 246.270')).toBeNull();
  });
});

describe('Registrar un pago: al cerrar la confirmación', () => {
  it('CA-RF32-F17 "Listo" cierra la hoja y vuelve a pedir la proyección y los pagos del mes que se veía, una vez cada una', async () => {
    await sheetWithFigures();
    await saveAndConfirm();

    await tap('Listo');

    await waitSheetClosed();
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    await act(async () => {});
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(paymentsRequested()).toHaveBeenCalledTimes(2);
    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF32-F17 "Volver" de la confirmación hace lo mismo que "Listo"', async () => {
    await sheetWithFigures();
    await saveAndConfirm();

    await fireEvent.press(backFromConfirmation());

    await waitSheetClosed();
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF32-F17 cuando llegan las respuestas, el detalle muestra las cifras y la lista nuevas', async () => {
    await sheetWithFigures();
    await saveAndConfirm();
    projectionRequested().mockImplementation(async (_id, month) => ({ ...PAYMENT_PARTIAL, month }));
    paymentsRequested().mockResolvedValue([{ ...PAYMENT_3 }]);

    await tap('Listo');

    expect(await screen.findByLabelText('Este mes has pagado, $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 246.270')).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de este mes')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Eliminar el pago de $ 100.000, 15 de noviembre de 2026',
      }),
    ).toBeOnTheScreen();
  });

  it('CA-RF32-F17 el selector sigue en el mes que se veía aunque el pago sea de otro mes', async () => {
    registerPaymentMock().mockResolvedValue(
      paymentRegisteredOf({ date: '2026-10-28' }, { month: '2026-10' }),
    );
    await sheetWithFigures();
    await saveAndConfirm();

    await tap('Listo');

    await waitSheetClosed();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('octubre 2026')).toBeNull();
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
  });

  it('CA-RF32-F17 con el detalle en otro mes, pide ese mes y el selector no cambia', async () => {
    await showDetail();
    await tap('Mes siguiente');
    await screen.findByText('Pagas en diciembre 2026');
    await openSheet();
    await writeValue('100000');
    await saveAndConfirm();

    await tap('Listo');

    await waitSheetClosed();
    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(3));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-12');
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-12');
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
  });

  it('CA-RF32-F17 mientras llegan las respuestas se siguen viendo las cifras que ya estaban, sin indicador', async () => {
    await sheetWithFigures();
    await saveAndConfirm();
    const projection = pending<CardProjection>();
    const payments = pending<CardPayment[]>();
    projectionRequested().mockReturnValueOnce(projection.promise);
    paymentsRequested().mockReturnValueOnce(payments.promise);

    await tap('Listo');

    await waitSheetClosed();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.766.529')).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);

    await act(async () => {
      projection.resolvePromise({ ...PAYMENT_PARTIAL });
      payments.resolvePromise([{ ...PAYMENT_3 }]);
    });
    expect(await screen.findByLabelText('Este mes has pagado, $ 100.000')).toBeOnTheScreen();
  });
});

describe('Registrar un pago: guardado sin comparación', () => {
  // El pago se guardó y solo falló el cálculo de la comparación: el 201 trae `comparacion: null`
  beforeEach(() => {
    registerPaymentMock().mockResolvedValue({ ...paymentRegisteredOf(), comparison: null });
  });

  it('CA-RF32-F49 es un éxito: sin las líneas de la comparación ni texto en su lugar, sin error y sin volver a enviar', async () => {
    await sheetWithFigures();

    await saveAndConfirm();

    expect(
      screen.getByText('Registramos tu pago de $ 100.000 a Visa Bancolombia.'),
    ).toBeOnTheScreen();
    expect(button('Listo')).toBeOnTheScreen();
    // Solo dentro de la hoja: el detalle que queda detrás sí dice lo que falta pagar
    expect(
      inTheSheet(/estimado|pagado|te falta|pagaste|detalle|compara|calcul|no pudimos|error/i),
    ).toBe(false);
    expect(hasAlert()).toBe(false);
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText('Guardar pago')).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.queryByLabelText('Nota')).toBeNull();
    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['Listo', () => tap('Listo')],
    ['Volver', () => fireEvent.press(backFromConfirmation())],
  ])(
    'CA-RF32-F50 "%s" cierra la hoja y actualiza el detalle sin volver a enviar el pago',
    async (_button, close) => {
      await sheetWithFigures();
      await saveAndConfirm();

      await close();

      await waitSheetClosed();
      await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
      await act(async () => {});
      expect(projectionRequested()).toHaveBeenCalledTimes(2);
      expect(paymentsRequested()).toHaveBeenCalledTimes(2);
      expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
      expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
      expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
    },
  );
});

describe('Registrar un pago: errores al guardar', () => {
  it('CA-RF32-F19 sin conexión avisa dentro de la hoja como alerta, con lo escrito intacto y "Guardar pago" disponible', async () => {
    registerPaymentMock().mockRejectedValueOnce(new NetworkError());
    await sheetWithFigures();
    await writeNote('Cuota');
    await tap('Efectivo');

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: NETWORK })).toBeOnTheScreen();
    expect(sheetOpen()).toBe(true);
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
    expect(fieldNote()).toHaveDisplayValue('Cuota');
    expect(button('Efectivo')).toBeSelected();
    expect(buttonSavePayment()).toBeEnabled();
  });

  it('CA-RF32-F19 al volver a tocarlo sin cambiar nada, lleva la misma clave y el mismo cuerpo, y el aviso desaparece al lograr guardar', async () => {
    registerPaymentMock().mockRejectedValueOnce(new NetworkError());
    await sheetWithFigures();
    await fireEvent.press(buttonSavePayment());
    await screen.findByText(NETWORK);

    await fireEvent.press(buttonSavePayment());

    await screen.findByText('¡Listo!');
    expect(registerPaymentMock()).toHaveBeenCalledTimes(2);
    const [first, second] = keysOfPayment();
    expect(first).toMatch(UUID);
    expect(second).toBe(first);
    expect(bodiesOfPayment()[1]).toEqual(bodiesOfPayment()[0]);
    expect(hasText(NETWORK)).toBe(false);
    expect(hasAlert()).toBe(false);
  });

  it.each([400, 422, 500])(
    'CA-RF32-F20 un %s avisa "No pudimos guardar tu pago…" sin términos técnicos, con la hoja abierta y lo escrito intacto',
    async (status) => {
      registerPaymentMock().mockRejectedValueOnce(new ApiError(status, 'mensaje del backend'));
      await sheetWithFigures();
      await writeNote('Cuota');

      await fireEvent.press(buttonSavePayment());

      expect(await screen.findByText(TEXT_PAYMENT.errorSave)).toBeOnTheScreen();
      expect(screen.getByRole('alert', { name: TEXT_PAYMENT.errorSave })).toBeOnTheScreen();
      expectNoDoubtAfter(new ApiError(status, 'x'));
      expect(screen.queryByText(/mensaje del backend/)).toBeNull();
      expect(flat()).not.toMatch(/\b(400|422|500)\b|idempoten|payload/i);
      expect(sheetOpen()).toBe(true);
      expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
      expect(fieldNote()).toHaveDisplayValue('Cuota');
    },
  );

  it.each([400, 422, 500])(
    'CA-RF32-F20 tras un %s, volver a tocar "Guardar pago" sin cambiar nada lleva la misma clave',
    async (status) => {
      registerPaymentMock().mockRejectedValueOnce(new ApiError(status, 'x'));
      await sheetWithFigures();
      await fireEvent.press(buttonSavePayment());
      await screen.findByText(TEXT_PAYMENT.errorSave);

      await fireEvent.press(buttonSavePayment());

      await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(2));
      expect(keysOfPayment()[1]).toBe(keysOfPayment()[0]);
    },
  );

  it('CA-RF32-F21 si todavía se está procesando (409) avisa que espere, no que los datos son incorrectos, y reintenta con la misma clave', async () => {
    registerPaymentMock().mockRejectedValueOnce(new ApiError(409, 'x'));
    await sheetWithFigures();

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText(TEXT_PAYMENT.processing)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_PAYMENT.errorSave)).toBeNull();
    expect(buttonSavePayment()).toBeEnabled();

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(2));
    expect(keysOfPayment()[1]).toBe(keysOfPayment()[0]);
  });

  it('CA-RF32-F22 si la tarjeta ya no existe (404) avisa "Esta tarjeta ya no existe." dentro de la hoja, que sigue abierta con lo escrito', async () => {
    registerPaymentMock().mockRejectedValueOnce(new ApiError(404, 'Tarjeta no encontrada'));
    await sheetWithFigures();
    await writeNote('Cuota');

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText(TEXT.isResourceGone, VIEW_ALL)).toBeOnTheScreen();
    expect(inTheSheet(TEXT.isResourceGone)).toBe(true);
    expect(screen.queryByText('Tarjeta no encontrada', VIEW_ALL)).toBeNull();
    expect(sheetOpen()).toBe(true);
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
    expect(fieldNote()).toHaveDisplayValue('Cuota');
  });

  it('CA-RF32-F22 al cerrar la hoja con "Volver", el detalle vuelve a pedir sus datos y muestra "Esta tarjeta ya no existe."', async () => {
    registerPaymentMock().mockRejectedValueOnce(new ApiError(404, 'Tarjeta no encontrada'));
    await sheetWithFigures();
    projectionRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));
    paymentsRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));
    cardRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));
    await fireEvent.press(buttonSavePayment());
    // Si el detalle ya se actualizó por detrás, el aviso también está allí: basta con que se vea
    await screen.findAllByText(TEXT.isResourceGone, VIEW_ALL);

    await fireEvent.press(theSheet().getByRole('button', { name: 'Volver' }));

    await waitSheetClosed();
    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(projectionRequested().mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();
  });
});

describe('Registrar un pago: la clave de idempotencia y la sesión', () => {
  it.each([
    ['el valor', () => writeValue('120000'), { value: 120000 }],
    ['la fecha', () => tap('Ayer'), { date: '2026-11-18' }],
    ['el método', () => tap('Efectivo'), { paymentMethod: 'CASH' }],
    ['la nota', () => writeNote('Cuota'), { description: 'Cuota' }],
  ])(
    'CA-RF32-F23 tras un rechazo claro, cambiar %s es una acción nueva: otra clave y el cuerpo nuevo',
    async (_field, change, changed) => {
      registerPaymentMock().mockRejectedValueOnce(new ApiError(400, 'x'));
      await sheetWithFigures();
      await fireEvent.press(buttonSavePayment());
      await screen.findByText(TEXT_PAYMENT.errorSave);

      await change();
      await fireEvent.press(buttonSavePayment());

      await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(2));
      const [first, second] = keysOfPayment();
      expect(second).toMatch(UUID);
      expect(second).not.toBe(first);
      expect(bodiesOfPayment()[1]).toEqual({ ...bodiesOfPayment()[0], ...changed });
    },
  );

  it('CA-RF32-F23 un pago nuevo después de guardar lleva otra clave, aunque los datos sean idénticos', async () => {
    await sheetWithFigures();
    await saveAndConfirm();
    await tap('Listo');
    await waitSheetClosed();

    await openSheet();
    await writeValue('100000');
    await saveAndConfirm();

    expect(registerPaymentMock()).toHaveBeenCalledTimes(2);
    const [first, second] = keysOfPayment();
    expect(second).toMatch(UUID);
    expect(second).not.toBe(first);
    expect(bodiesOfPayment()[1]).toEqual(bodiesOfPayment()[0]);
  });

  it('CA-RF32-F23 cerrar la hoja tras un rechazo claro y abrirla de nuevo con los mismos datos lleva otra clave', async () => {
    registerPaymentMock().mockRejectedValueOnce(new ApiError(400, 'x'));
    await showSheetFilled();
    await fireEvent.press(buttonSavePayment());
    await screen.findByText(TEXT_PAYMENT.errorSave);
    await fireEvent.press(theSheet().getByRole('button', { name: 'Volver' }));
    await waitSheetClosed();

    await openSheet();
    await writeValue('100000');
    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(2));
    const [first, second] = keysOfPayment();
    expect(second).toMatch(UUID);
    expect(second).not.toBe(first);
    expect(bodiesOfPayment()[1]).toEqual(bodiesOfPayment()[0]);
  });

  it('CA-RF32-F24 ante un 401 la hoja no muestra un aviso de error propio', async () => {
    registerPaymentMock().mockRejectedValueOnce(new ApiError(401, 'x'));
    await sheetWithFigures();

    await fireEvent.press(buttonSavePayment());
    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    expect(hasText(TEXT_PAYMENT.errorSave)).toBe(false);
    expect(hasText(TEXT_PAYMENT.processing)).toBe(false);
    expect(hasText(NETWORK)).toBe(false);
    expect(hasText(TEXT.isResourceGone)).toBe(false);
  });
});

// criteria/08-codigos-de-error.md
describe('Registrar un pago: códigos de error', () => {
  async function fail(failure: Error) {
    registerPaymentMock().mockRejectedValueOnce(failure);
    await sheetWithFigures();
    await fireEvent.press(buttonSavePayment());
    const alert = await screen.findByRole('alert', ERROR_ALERT);
    expectNoDoubtAfter(failure);
    return alert;
  }
  async function retry() {
    await fireEvent.press(buttonSavePayment());
    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(2));
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar y reintenta con la misma clave', async () => {
    const alert = await fail(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(TEXT_PAYMENT.processing);
    await retry();
    expect(keysOfPayment()[1]).toBe(keysOfPayment()[0]);
  });

  it('CA-RNF04-08 si la clave ya se usó avisa que puede estar guardado y el siguiente intento lleva otra clave', async () => {
    registerPaymentMock().mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await sheetWithFigures();
    await fireEvent.press(buttonSavePayment());

    expect(
      await screen.findByRole('alert', {
        name: 'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_PAYMENT.errorSave)).toBeNull();
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
    await retry();
    expect(keysOfPayment()[1]).toMatch(UUID);
    expect(keysOfPayment()[1]).not.toBe(keysOfPayment()[0]);
  });

  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA dice que la tarjeta ya no existe', async () => {
    const alert = await fail(withCode(404, 'CARD_NOT_FOUND'));

    expect(alert).toHaveTextContent(TEXT.isResourceGone);
  });

  it('CA-RNF04-13 con un 404 sin code dice que la tarjeta ya no existe, diga lo que diga el message', async () => {
    const alert = await fail(new ApiError(404, 'Not Found'));

    expect(alert).toHaveTextContent(TEXT.isResourceGone);
  });

  it('CA-RNF04-15 una dirección que no existe muestra el texto general', async () => {
    const alert = await fail(routeNotFound());

    expect(alert).toHaveTextContent(TEXT_PAYMENT.errorSave);
    expect(screen.queryByText(TEXT.isResourceGone, VIEW_ALL)).toBeNull();
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor',
    async (_id, _code, failure) => {
      const alert = await fail(failure);

      expect(alert).toHaveTextContent(TEXT_PAYMENT.errorSave);
      expect(screen.queryByText(failure.message, VIEW_ALL)).toBeNull();
    },
  );

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y el action y deja reintentar', async () => {
    const alert = await fail(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
    await retry();
  });
});
