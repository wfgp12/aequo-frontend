import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtPayment, RegisteredDebtPayment, DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CODES_AND_JARGON, expectNoDoubtAfter, withCode } from './helpers/errors';
import {
  pay,
  paymentOf,
  paymentSent,
  paymentRegistered,
  payments,
  openSheetOfPayment,
  BANCOLOMBIA,
  buttonSavePayment,
  fieldAmount,
  keyOfPayment,
  keysOfPayment,
  leaveToday,
  deleteMock,
  writeAmount,
  writeNotePayment,
  waitSheetClosed,
  setToday,
  saveAndConfirm,
  sheetOpen,
  sheetWithAmount,
  JUAN,
  listMock,
  DAD,
  DAD_PAID,
  flat,
  removePayment,
  registerMock,
  servePayments,
  TEXT,
  TEXT_PAYMENT,
  backFromPaymentSheet,
  PAYMENT_NOV,
  PAYMENT_OCT,
  ZOE,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, UUID } from './helpers/cards';
import { expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Registrar un abono: lo que se ve al guardar, los errores, la clave de idempotencia y la sesión vencida
// (criteria/06-abonos.md, CA-RF37-F14 a F19). El backend se simula en el borde del adaptador (lib/api/debts). Hoy es
// el 28 de noviembre de 2026.
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));

const ALL = [BANCOLOMBIA, DAD, DAD_PAID, ZOE, JUAN];
const BUTTON_PAY = 'Registrar abono';
const hasButtonPay = () => screen.queryByRole('button', { name: BUTTON_PAY }) !== null;
const hasAlert = () => screen.queryByRole('alert') !== null;
const hasText = (text: string | RegExp) => screen.queryByText(text) !== null;
const tap = (name: string) => fireEvent.press(button(name));
const backFromConfirmation = () => theSheet().getByRole('button', { name: 'Volver' });

/** Papá después de un abono de $ 100.000, con lo que responde el backend al volver a pedirlo. */
const DAD_AFTER: DebtWithLoans = { ...DAD, paid: 250000, balance: 450000 };
const PAYMENT_NEW = paymentOf('abono-nuevo', 40000, '2026-11-20', 'Compra del mercado');
const DELETE_THE_NEW = 'Eliminar el abono de $ 40.000, 20 de noviembre de 2026';

/** Lo que responderán las consultas del detalle de ahí en adelante. */
function afterOfPayment(
  debt: DebtWithLoans = DAD_AFTER,
  theirPayments: DebtPayment[] = [PAYMENT_NEW, PAYMENT_NOV, PAYMENT_OCT],
) {
  listMock().mockResolvedValue(ALL.map((d) => (d.id === debt.id ? debt : d)));
  payments().mockResolvedValue(theirPayments);
}

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue(ALL);
  servePayments();
  pay().mockReset().mockResolvedValue(paymentRegistered());
  removePayment().mockReset();
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Registrar un abono: la confirmación', () => {
  it('CA-RF37-F14 al guardar ve "¡Listo!", el abono, lo que todavía debe y "Listo", sin el formulario', async () => {
    await sheetWithAmount('100000');

    await saveAndConfirm();

    expect(screen.getByText('Registramos tu abono de $ 100.000 a Papá.')).toBeOnTheScreen();
    expect(screen.getByText('Todavía le debes $ 450.000.')).toBeOnTheScreen();
    expect(button('Listo')).toBeOnTheScreen();
    expect(screen.queryByText('Guardar abono')).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.queryByLabelText('Nota')).toBeNull();
  });

  it('CA-RF37-F14 el monto de la confirmación sale de la respuesta del guardado, no de lo escrito', async () => {
    pay().mockResolvedValue(paymentRegistered(120000));
    await sheetWithAmount('100000');

    await saveAndConfirm();

    expect(screen.getByText('Registramos tu abono de $ 120.000 a Papá.')).toBeOnTheScreen();
    expect(screen.queryByText(/\$ 100\.000 a Papá/)).toBeNull();
  });

  it('CA-RF37-F14 lo que debe es el saldo que llega, redondeado al peso solo al mostrarlo', async () => {
    pay().mockResolvedValue(paymentRegistered(100000, { balance: 450000.4 }));
    await sheetWithAmount('100000');

    await saveAndConfirm();

    expect(screen.getByText('Todavía le debes $ 450.000.')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/\$ [\d.]*,/);
  });

  it('CA-RF37-F14 no calcula: con un saldo que no cuadra a propósito, ve ese valor', async () => {
    pay().mockResolvedValue(paymentRegistered(100000, { balance: 123 }));
    await sheetWithAmount('100000');

    await saveAndConfirm();

    expect(screen.getByText('Todavía le debes $ 123.')).toBeOnTheScreen();
    expect(flat()).not.toContain('$ 450.000');
  });

  it('CA-RF37-F14 mientras se ve la confirmación no se llama otra vez a registrarAbono ni se vuelve a pedir nada', async () => {
    await sheetWithAmount('100000');

    await saveAndConfirm();
    await act(async () => {});

    expect(pay()).toHaveBeenCalledTimes(1);
    expect(listMock()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(removePayment()).not.toHaveBeenCalled();
  });

  it.each([
    ['0', 0],
    ['0,495', 0.495],
  ])(
    'CA-RF37-F15 si el abono salda la deuda (saldo %s), dice que ya no debe nada y no "Todavía le debes"',
    async (_case, balance) => {
      pay().mockResolvedValue(paymentRegistered(550000, { settled: true, balance, paid: 700000 }));
      await sheetWithAmount('550000');

      await saveAndConfirm();

      expect(screen.getByText('Registramos tu abono de $ 550.000 a Papá.')).toBeOnTheScreen();
      expect(screen.getByText('Ya no le debes nada a Papá.')).toBeOnTheScreen();
      expect(hasText(/Todavía le debes/)).toBe(false);
    },
  );
});

describe('Registrar un abono: al cerrar la confirmación', () => {
  it('CA-RF37-F16 "Listo" cierra la hoja y vuelve a pedir la deuda y sus abonos, una vez cada una', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();

    await tap('Listo');

    await waitSheetClosed();
    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(payments()).toHaveBeenCalledTimes(2));
    expect(payments()).toHaveBeenLastCalledWith('deuda-papa');
    await act(async () => {});
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
    expect(pay()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F16 "Volver" de la confirmación hace lo mismo que "Listo"', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();

    await fireEvent.press(backFromConfirmation());

    await waitSheetClosed();
    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(payments()).toHaveBeenCalledTimes(2));
    expect(pay()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F16 cuando llegan las respuestas, el detalle muestra el saldo, lo abonado y el historial nuevos', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();
    afterOfPayment();

    await tap('Listo');

    expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
    expect(flat()).toMatch(/Abonado.*\$ 250\.000/);
    expect(screen.getByRole('button', { name: DELETE_THE_NEW })).toBeOnTheScreen();
    expect(screen.getByText('Compra del mercado')).toBeOnTheScreen();
  });

  it('CA-RF37-F16 mientras llegan las respuestas se siguen viendo las cifras que ya estaban, sin indicador', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();
    const debts = pending<DebtWithLoans[]>();
    const theirPayments = pending<DebtPayment[]>();
    listMock().mockReturnValueOnce(debts.promise);
    payments().mockReturnValueOnce(theirPayments.promise);

    await tap('Listo');

    await waitSheetClosed();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingDetail)).toBeNull();

    await act(async () => {
      debts.resolvePromise([DAD_AFTER]);
      theirPayments.resolvePromise([PAYMENT_NEW, PAYMENT_NOV, PAYMENT_OCT]);
    });

    expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F16 si la deuda quedó pagada, ve "Pagada" y que no necesita más abonos, y ya no el botón', async () => {
    pay().mockResolvedValue(paymentRegistered(550000, { settled: true, balance: 0, paid: 700000 }));
    await sheetWithAmount('550000');
    await saveAndConfirm();
    afterOfPayment({ ...DAD, paid: 700000, balance: 0, settled: true });

    await tap('Listo');

    expect(await screen.findByText(TEXT_PAYMENT.alreadyPaid)).toBeOnTheScreen();
    expect(flat()).toMatch(/Pagada/);
    expect(hasButtonPay()).toBe(false);
  });

  it.each([
    [
      'la deuda falla sin conexión',
      () => listMock().mockRejectedValueOnce(new NetworkError()),
      NETWORK,
    ],
    [
      'los abonos fallan con un 500',
      () => payments().mockRejectedValueOnce(new ApiError(500, 'x')),
      TEXT.errorLoad,
    ],
  ])(
    'CA-RF37-F16 si %s, ve el aviso con "Reintentar", sin cifras a medias; "Reintentar" no vuelve a abonar',
    async (_case, fail, message) => {
      await sheetWithAmount('100000');
      await saveAndConfirm();
      await dismissWindow();
      fail();

      await tap('Listo');

      expect(await screen.findByText(message)).toBeOnTheScreen();
      await waitSheetClosed();
      expect(flat()).not.toMatch(/Saldo pendiente|HISTORIAL|LO QUE TE HAN PRESTADO/);
      expect(hasButtonPay()).toBe(false);

      afterOfPayment();
      await fireEvent.press(button('Reintentar'));

      expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
      expect(listMock()).toHaveBeenCalledTimes(3);
      expect(payments()).toHaveBeenCalledTimes(3);
      expect(pay()).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF37-F16 si esas consultas dan un 401, no muestra un aviso propio', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();
    listMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await tap('Listo');
    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    expect(hasText('Reintentar')).toBe(false);
    expect(hasText(TEXT.errorLoad)).toBe(false);
  });
});

describe('Registrar un abono: errores al guardar', () => {
  const failure = (status: number, code: string) =>
    withCode(status, code, 'mensaje del servidor', 'acción del servidor');

  async function fail(error: Error, amount = '100000') {
    pay().mockRejectedValueOnce(error);
    await sheetWithAmount(amount);
    await fireEvent.press(buttonSavePayment());
    await screen.findAllByRole('alert');
    await dismissWindow();
    expectNoDoubtAfter(error);
  }

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      '409 IDEMPOTENCIA_EN_PROCESO',
      failure(409, 'IDEMPOTENCY_IN_PROGRESS'),
      TEXT_PAYMENT.inProgress,
    ],
    ['409 ABONO_EXCEDE_SALDO', failure(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'), TEXT_PAYMENT.exceeds],
    ['409 DEUDA_SALDADA', failure(409, 'DEBT_SETTLED'), TEXT_PAYMENT.alreadyPaid],
    ['404 DEUDA_NO_ENCONTRADA', failure(404, 'DEBT_NOT_FOUND'), TEXT.isResourceGone],
    ['400 VALIDACION', failure(400, 'VALIDATION_ERROR'), TEXT_PAYMENT.errorSave],
    [
      '422 IDEMPOTENCIA_CLAVE_REUTILIZADA',
      failure(422, 'IDEMPOTENCY_KEY_REUSED'),
      'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
    ],
    ['500 ERROR_INTERNO', failure(500, 'INTERNAL_ERROR'), TEXT_PAYMENT.errorSave],
    ['500 sin code', new ApiError(500, 'Internal server error'), TEXT_PAYMENT.errorSave],
  ])(
    'CA-RF37-F17 %s: avisa como alerta dentro de la hoja, con lo escrito intacto y "Guardar abono" disponible',
    async (_case, error, message) => {
      pay().mockRejectedValueOnce(error);
      await sheetWithAmount('100000');
      await fireEvent.press(buttonSavePayment());

      await expectInWindow(message);
      expectNoDoubtAfter(error);
      expect(sheetOpen()).toBe(true);
      expectAmount(fieldAmount(), '$ 100.000,00');
      expect(buttonSavePayment()).toBeEnabled();
      expect(flat()).not.toContain('mensaje del servidor');
      expect(flat()).not.toContain('acción del servidor');
      // El error de red no trae un mensaje del backend; los demás sí y no deben verse
      if (error instanceof ApiError) expect(flat()).not.toContain(error.message);
    },
  );

  it('CA-RF37-F17 nunca muestra los textos del backend ni palabras técnicas', async () => {
    await fail(
      withCode(
        409,
        'DEBT_PAYMENT_EXCEEDS_BALANCE',
        'El abono supera el saldo de la deuda',
        'Abona como máximo el saldo pendiente',
      ),
    );

    await expectInWindow(TEXT_PAYMENT.exceeds);
    expect(flat()).not.toMatch(/supera el saldo|como máximo|saldada/);
    expect(flat()).not.toMatch(CODES_AND_JARGON);
  });

  it('CA-RF37-F17 ante un 401 la hoja no muestra un aviso propio', async () => {
    pay().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await sheetWithAmount('100000');

    await fireEvent.press(buttonSavePayment());
    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    for (const text of [
      NETWORK,
      TEXT_PAYMENT.errorSave,
      TEXT_PAYMENT.inProgress,
      TEXT_PAYMENT.exceeds,
      TEXT.isResourceGone,
    ]) {
      expect(hasText(text)).toBe(false);
    }
  });
});

describe('Registrar un abono: si la deuda ya está pagada o ya no existe', () => {
  /** El guardado falla, el usuario ve el aviso y toca "Volver". */
  async function failThenReturn(error: Error, onChange: () => void = () => {}) {
    pay().mockRejectedValueOnce(error);
    await sheetWithAmount('100000');
    onChange();
    await fireEvent.press(buttonSavePayment());
    await screen.findAllByRole('alert');
    await dismissWindow();
    await fireEvent.press(backFromPaymentSheet());
    await waitSheetClosed();
  }

  const settled = { ...DAD, paid: 700000, balance: 0, settled: true };

  it('CA-RF37-F18 con DEUDA_SALDADA, "Volver" cierra la hoja, vuelve a pedir la deuda y sus abonos y, si ya viene pagada, la muestra así', async () => {
    await failThenReturn(withCode(409, 'DEBT_SETTLED'), () =>
      afterOfPayment(settled, [PAYMENT_NOV, PAYMENT_OCT]),
    );

    expect(await screen.findByText(TEXT_PAYMENT.alreadyPaid)).toBeOnTheScreen();
    expect(flat()).toMatch(/Pagada/);
    expect(hasButtonPay()).toBe(false);
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 con DEUDA_SALDADA, si la nueva respuesta todavía no la trae pagada, muestra lo que llega', async () => {
    await failThenReturn(withCode(409, 'DEBT_SETTLED'));

    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: BUTTON_PAY })).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Pagada/);
    expect(hasText(TEXT_PAYMENT.alreadyPaid)).toBe(false);
    expect(payments()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 con DEUDA_NO_ENCONTRADA, "Volver" cierra la hoja y el detalle dice que el préstamo ya no existe', async () => {
    await failThenReturn(withCode(404, 'DEBT_NOT_FOUND'), () =>
      listMock().mockResolvedValue([BANCOLOMBIA]),
    );

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(hasText('Reintentar')).toBe(false);
    expect(hasButtonPay()).toBe(false);
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 si esa nueva consulta falla, ve el aviso con "Reintentar"', async () => {
    await failThenReturn(withCode(409, 'DEBT_SETTLED'), () =>
      listMock().mockRejectedValueOnce(new NetworkError()),
    );

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(hasButtonPay()).toBe(false);
  });

  it.each([['DEBT_PAYMENT_EXCEEDS_BALANCE', withCode(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE')]])(
    'CA-RF37-F18 con %s, cerrar la hoja no vuelve a pedir nada',
    async (_case, error) => {
      await failThenReturn(error);
      await act(async () => {});

      expect(listMock()).toHaveBeenCalledTimes(1);
      expect(payments()).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
    },
  );
});

describe('Registrar un abono: reintentar no lo duplica', () => {
  async function withAFirstFailure(error: Error = new NetworkError()) {
    pay().mockRejectedValueOnce(error);
    await sheetWithAmount('100000');
    await fireEvent.press(buttonSavePayment());
    await screen.findAllByRole('alert');
  }

  async function otherKey() {
    await fireEvent.press(buttonSavePayment());
    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(2));
    expect(keyOfPayment(1)).toMatch(UUID);
    expect(keyOfPayment(1)).not.toBe(keyOfPayment(0));
  }

  it.each([
    ['sin conexión', new NetworkError()],
    ['un 500', withCode(500, 'INTERNAL_ERROR')],
    ['IDEMPOTENCY_IN_PROGRESS', withCode(409, 'IDEMPOTENCY_IN_PROGRESS')],
  ])(
    'CA-RF37-F19 tras %s, volver a guardar sin cambiar nada lleva la misma clave y el mismo cuerpo, y el aviso desaparece',
    async (_case, error) => {
      await withAFirstFailure(error);
      await dismissWindow();

      await fireEvent.press(buttonSavePayment());

      await screen.findByText('¡Listo!');
      expect(pay()).toHaveBeenCalledTimes(2);
      expect(keyOfPayment(0)).toMatch(UUID);
      expect(keyOfPayment(1)).toBe(keyOfPayment(0));
      expect(paymentSent(1)).toEqual(paymentSent(0));
      expect(hasAlert()).toBe(false);
    },
  );

  it.each([
    ['el monto', () => writeAmount('120000'), { amount: 120000 }],
    ['la fecha', () => tap('Ayer'), { date: '2026-11-27' }],
    ['la nota', () => writeNotePayment('Cuota'), { description: 'Cuota' }],
  ])(
    'CA-RF37-F19 tras un rechazo claro, cambiar %s es una acción nueva: otra clave y el cuerpo nuevo',
    async (_field, change, changed) => {
      await withAFirstFailure(withCode(400, 'VALIDATION_ERROR'));

      await change();
      await otherKey();

      expect(paymentSent(1)).toEqual({ ...paymentSent(0), ...changed });
    },
  );

  it('CA-RF37-F19 si la clave ya se usó (IDEMPOTENCIA_CLAVE_REUTILIZADA), el siguiente intento lleva una nueva', async () => {
    await withAFirstFailure(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

    await otherKey();

    expect(paymentSent(1)).toEqual(paymentSent(0));
  });

  it.each([
    ['409 ABONO_EXCEDE_SALDO', withCode(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE')],
    ['409 DEUDA_SALDADA', withCode(409, 'DEBT_SETTLED')],
    ['400 VALIDACION', withCode(400, 'VALIDATION_ERROR')],
    ['400 sin code', new ApiError(400, 'Bad Request')],
  ])(
    'CA-RF37-F26 tras un %s, volver a guardar sin cambiar nada lleva una clave nueva y el mismo cuerpo',
    async (_case, error) => {
      await withAFirstFailure(error);

      await otherKey();

      expect(paymentSent(1)).toEqual(paymentSent(0));
    },
  );

  it.each([
    ['409 ABONO_EXCEDE_SALDO', withCode(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE')],
    ['409 DEUDA_SALDADA', withCode(409, 'DEBT_SETTLED')],
    ['400 VALIDACION', withCode(400, 'VALIDATION_ERROR')],
  ])(
    'CA-RF37-F26 tras un %s, cambiar el monto también lleva una clave nueva y el cuerpo nuevo',
    async (_case, error) => {
      await withAFirstFailure(error);
      await dismissWindow();

      await writeAmount('50000');
      await otherKey();

      expect(paymentSent(1)).toEqual({ ...paymentSent(0), amount: 50000 });
    },
  );

  it('CA-RF37-F26 la clave se conserva solo si no hubo respuesta definitiva: tras un 500 sigue siendo la misma', async () => {
    await withAFirstFailure(withCode(500, 'INTERNAL_ERROR'));
    await dismissWindow();

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(2));
    expect(keyOfPayment(1)).toBe(keyOfPayment(0));
  });

  it('CA-RF37-F19 un abono nuevo después de guardar lleva otra clave, aunque los datos sean idénticos', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();
    await tap('Listo');
    await waitSheetClosed();

    await openSheetOfPayment();
    await writeAmount('100000');
    await saveAndConfirm();

    expect(pay()).toHaveBeenCalledTimes(2);
    expect(keyOfPayment(1)).toMatch(UUID);
    expect(keyOfPayment(1)).not.toBe(keyOfPayment(0));
    expect(paymentSent(1)).toEqual(paymentSent(0));
  });

  it('CA-RF37-F19 cerrar la hoja tras un rechazo claro y abrirla de nuevo con los mismos datos lleva otra clave', async () => {
    await withAFirstFailure(withCode(400, 'VALIDATION_ERROR'));
    await dismissWindow();
    await fireEvent.press(backFromPaymentSheet());
    await waitSheetClosed();

    await openSheetOfPayment();
    await writeAmount('100000');
    await otherKey();

    expect(paymentSent(1)).toEqual(paymentSent(0));
    expect(keysOfPayment()).toHaveLength(2);
  });
});
