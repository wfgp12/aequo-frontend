import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtPayment, DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { withCode } from './helpers/errors';
import {
  PAYMENT_YESTERDAY,
  PAYMENT_TODAY,
  PAYMENT_NOV,
  PAYMENT_OCT,
  paymentOf,
  pay,
  payments,
  BANCOLOMBIA,
  withBalance,
  leaveToday,
  deleteMock,
  setToday,
  JUAN,
  listMock,
  showDetailComplete,
  mountDetail,
  DAD,
  DAD_PAID,
  flat,
  removePayment,
  registerMock,
  servePayments,
  TEXT,
  TEXT_PAYMENT,
  ZOE,
} from './helpers/loans';
import { resetRouter, router } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK } from './helpers/cards';
import { dismissWindow } from './helpers/feedback';

// El detalle de una deuda con su resumen, el botón de abonar y el historial de abonos (criteria/06-abonos.md,
// CA-RF38-F08 a F15, F17 y CA-RF36-F05). El backend se simula en el borde del adaptador (lib/api/debts); el detalle
// pide `listDebts` y `listDebtPayments` a la vez.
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
const hasHistory = () => screen.queryByText(TEXT_PAYMENT.history) !== null;
const hasSummary = () => screen.queryByText('Saldo pendiente') !== null;
const deletePaymentOf = (amount: string, date: string) => `Eliminar el abono de ${amount}, ${date}`;
const IN_NOVEMBER = deletePaymentOf('$ 100.000', '15 de noviembre de 2026');
const IN_OCTOBER = deletePaymentOf('$ 50.000', '20 de octubre de 2026');

/** Muestra el detalle de una deuda con lo que responde el backend (la deuda y sus abonos). */
async function show(debt: DebtWithLoans = DAD, theirPayments?: DebtPayment[]) {
  listMock().mockResolvedValue(ALL.map((d) => (d.id === debt.id ? debt : d)));
  if (theirPayments) payments().mockResolvedValue(theirPayments);
  await showDetailComplete(debt);
}

function titleAndBack() {
  expect(screen.getByText('Papá')).toBeOnTheScreen();
  expect(button('Volver')).toBeOnTheScreen();
}

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue(ALL);
  servePayments();
  pay().mockReset();
  removePayment().mockReset();
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Detalle: la carga de la deuda y sus abonos', () => {
  it('CA-RF38-F08 mientras carga solo ve el título, "Volver" y el indicador, y pide la deuda y sus abonos una vez cada una', async () => {
    const debts = pending<DebtWithLoans[]>();
    const theirPayments = pending<DebtPayment[]>();
    listMock().mockReturnValue(debts.promise);
    payments().mockReturnValue(theirPayments.promise);

    await mountDetail();

    titleAndBack();
    expect(screen.getByLabelText(TEXT.loadingDetail)).toBeOnTheScreen();
    expect(hasSummary()).toBe(false);
    expect(hasButtonPay()).toBe(false);
    expect(hasHistory()).toBe(false);
    expect(screen.queryByText(TEXT_PAYMENT.borrowed)).toBeNull();
    expect(listMock()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledWith('deuda-papa');
    expect(pay()).not.toHaveBeenCalled();
    expect(removePayment()).not.toHaveBeenCalled();
    expect(registerMock()).not.toHaveBeenCalled();
    expect(deleteMock()).not.toHaveBeenCalled();

    await act(async () => {
      debts.resolvePromise([DAD]);
      theirPayments.resolvePromise([PAYMENT_NOV, PAYMENT_OCT]);
    });

    expect(await screen.findByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(hasSummary()).toBe(true);
    expect(button(BUTTON_PAY)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingDetail)).toBeNull();
  });

  it('CA-RF38-F08 si solo llegó una de las dos respuestas, todavía solo ve el indicador', async () => {
    const theirPayments = pending<DebtPayment[]>();
    payments().mockReturnValue(theirPayments.promise);

    await mountDetail();
    await act(async () => {});

    expect(screen.getByLabelText(TEXT.loadingDetail)).toBeOnTheScreen();
    expect(hasSummary()).toBe(false);
    expect(hasButtonPay()).toBe(false);
    expect(screen.queryByText(TEXT_PAYMENT.borrowed)).toBeNull();

    await act(async () => theirPayments.resolvePromise([PAYMENT_NOV, PAYMENT_OCT]));

    expect(await screen.findByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
  });

  it.each([
    [
      'la deuda falla sin conexión',
      () => listMock().mockRejectedValueOnce(new NetworkError()),
      NETWORK,
    ],
    [
      'la deuda falla con un 500',
      () => listMock().mockRejectedValueOnce(new ApiError(500, 'x')),
      TEXT.errorLoad,
    ],
    [
      'los abonos fallan sin conexión',
      () => payments().mockRejectedValueOnce(new NetworkError()),
      NETWORK,
    ],
    [
      'los abonos fallan con un 500',
      () => payments().mockRejectedValueOnce(new ApiError(500, 'x')),
      TEXT.errorLoad,
    ],
  ])(
    'CA-RF38-F09 si %s: avisa con "Reintentar", sin resumen, historial ni préstamos',
    async (_case, fail, message) => {
      fail();

      await mountDetail();

      expect(await screen.findByText(message)).toBeOnTheScreen();
      titleAndBack();
      expect(button('Reintentar')).toBeOnTheScreen();
      expect(hasSummary()).toBe(false);
      expect(hasHistory()).toBe(false);
      expect(screen.queryByText(TEXT_PAYMENT.borrowed)).toBeNull();
      expect(hasButtonPay()).toBe(false);
    },
  );

  it('CA-RF38-F09 "Reintentar" vuelve a pedir las dos, una vez cada una aunque se toque dos veces', async () => {
    payments().mockRejectedValueOnce(new NetworkError());
    await mountDetail();
    await screen.findByText(NETWORK);
    const debts = pending<DebtWithLoans[]>();
    const theirPayments = pending<DebtPayment[]>();
    listMock().mockReturnValueOnce(debts.promise);
    payments().mockReturnValueOnce(theirPayments.promise);

    await fireEvent.press(button('Reintentar'));
    await dismissWindow();
    // Si el botón sigue ahí mientras carga, un segundo toque no debe repetir las consultas
    const second = screen.queryByRole('button', { name: 'Reintentar' });
    if (second) await fireEvent.press(second);

    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);

    await act(async () => {
      debts.resolvePromise([DAD]);
      theirPayments.resolvePromise([PAYMENT_NOV, PAYMENT_OCT]);
    });

    expect(await screen.findByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF38-F09 un 404 DEUDA_NO_ENCONTRADA al pedir los abonos dice que el préstamo ya no existe, sin "Reintentar"', async () => {
    payments().mockRejectedValue(withCode(404, 'DEBT_NOT_FOUND'));

    await mountDetail();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    titleAndBack();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hasSummary()).toBe(false);
    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF38-F09 si la deuda no viene entre las que responde el backend, dice que ya no existe, sin "Reintentar"', async () => {
    listMock().mockResolvedValue([BANCOLOMBIA]);

    await mountDetail();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hasButtonPay()).toBe(false);
  });

  it.each([
    [
      'la deuda',
      () => listMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida')),
    ],
    [
      'los abonos',
      () => payments().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida')),
    ],
  ])(
    'CA-RF38-F09 un 401 al pedir %s no muestra un aviso propio ni "Reintentar"',
    async (_case, fail) => {
      fail();

      await mountDetail();
      await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(payments()).toHaveBeenCalledTimes(1));
      await act(async () => {});

      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByText('Reintentar')).toBeNull();
      expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
      expect(screen.queryByText(TEXT.isResourceGone)).toBeNull();
    },
  );
});

describe('Detalle: el resumen de la deuda', () => {
  it('CA-RF38-F10 muestra el saldo pendiente y, debajo, lo prestado, los intereses y lo abonado', async () => {
    await show();

    expect(screen.getByText('Saldo pendiente')).toBeOnTheScreen();
    expect(flat()).toMatch(
      /Saldo pendiente.*\$ 550\.000.*Prestado.*\$ 700\.000.*Intereses.*\$ 0.*Abonado.*\$ 150\.000/,
    );
  });

  it('CA-RF38-F10 el resumen se anuncia en frases con su cifra', async () => {
    await show();

    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F10 con interés de tasa, ve los intereses junto a la condición', async () => {
    await show(BANCOLOMBIA);

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 20\.000/);
    expect(screen.getByLabelText('Saldo pendiente, $ 1.020.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F10 con interés de valor fijo, ve el total del interés y los intereses que lleguen', async () => {
    await show({
      ...DAD,
      interestType: 'FIXED_AMOUNT',
      interestValue: 50000,
      interest: 48000,
      balance: 598000,
    });

    expect(screen.getByText('Interés total: $ 50.000')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 48\.000/);
  });

  it('CA-RF38-F11 no calcula: muestra las cifras que llegan aunque no cuadren', async () => {
    await show({ ...DAD, borrowed: 700000, interest: 5, paid: 150000, balance: 123 });

    expect(screen.getByLabelText('Saldo pendiente, $ 123')).toBeOnTheScreen();
    expect(flat()).toMatch(/Prestado.*\$ 700\.000/);
    expect(flat()).toMatch(/Intereses.*\$ 5(?![\d.,])/);
    expect(flat()).toMatch(/Abonado.*\$ 150\.000/);
    expect(flat()).not.toContain('$ 550.005');
  });

  it('CA-RF38-F11 no muestra barra de progreso, porcentaje pagado, cuotas ni "E.A."', async () => {
    // Con un abono sin la palabra "cuota" en su nota
    await show(DAD, [PAYMENT_OCT]);

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(flat()).not.toMatch(/cuota|E\.A\.|%/i);
  });

  it('CA-RF38-F11 redondea las cifras al peso solo al mostrarlas, sin decimales ni "NaN"', async () => {
    await show({ ...DAD, interest: 14999.985, balance: 348332.985 });

    expect(screen.getByLabelText('Saldo pendiente, $ 348.333')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 15\.000/);
    expect(flat()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });

  it('CA-RF38-F12 un saldo a favor dice "Saldo a tu favor" con la cifra, sin "Saldo pendiente" ni signo "−"', async () => {
    await show(ZOE);

    expect(screen.getByLabelText('Saldo a tu favor, $ 80.000')).toBeOnTheScreen();
    expect(screen.queryByText('Saldo pendiente')).toBeNull();
    expect(flat()).not.toMatch(/[−-]\s?\$|\$\s?[−-]/);
  });

  it('CA-RF38-F12 un saldo de −0,4 se ve como "Saldo pendiente" de "$ 0"', async () => {
    await show(withBalance(DAD, -0.4));

    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(screen.queryByText('Saldo a tu favor')).toBeNull();
  });
});

describe('Detalle: una deuda pagada no ofrece abonar', () => {
  it('CA-RF38-F13 una deuda pagada dice "Pagada", "$ 0" y que no necesita más abonos, sin el botón', async () => {
    await show(DAD_PAID);

    expect(flat()).toMatch(/Sin interés.{0,5}Pagada/);
    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT_PAYMENT.alreadyPaid)).toBeOnTheScreen();
    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF38-F13 una deuda sin pagar ofrece el botón y no dice que ya está pagada', async () => {
    await show(DAD);

    expect(button(BUTTON_PAY)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_PAYMENT.alreadyPaid)).toBeNull();
    expect(flat()).not.toMatch(/Pagada/);
  });

  it('CA-RF38-F13 con saldo 0,5 y sin saldar ve "$ 1" y el botón: decide el estado que llega, no el monto que se ve', async () => {
    await show(withBalance(DAD, 0.5, false));

    expect(screen.getByLabelText('Saldo pendiente, $ 1')).toBeOnTheScreen();
    expect(button(BUTTON_PAY)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_PAYMENT.alreadyPaid)).toBeNull();
  });

  it('CA-RF38-F13 con saldo 0,495 y saldada ve "$ 0", "Pagada" y no el botón', async () => {
    await show(withBalance(DAD, 0.495, true));

    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(flat()).toMatch(/Pagada/);
    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF38-F13 el historial y los préstamos de la deuda pagada se ven como en las demás', async () => {
    await show(DAD_PAID);

    expect(screen.getByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: deletePaymentOf('$ 80.000', '1 de febrero de 2026') }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText(TEXT_PAYMENT.borrowed)).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Eliminar el préstamo de $ 80.000, 10 de enero de 2026' }),
    ).toBeOnTheScreen();
  });
});

describe('Detalle: el historial de abonos', () => {
  it('CA-RF38-F14 muestra una fila por abono, con su descripción, su fecha en letras y su valor', async () => {
    await show();

    expect(screen.getByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(screen.getByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(screen.getByText('15 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Abono a deuda')).toBeOnTheScreen();
    expect(screen.getByText('20 de octubre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 50.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F14 las filas siguen el orden del backend, sin reordenar', async () => {
    await show(DAD, [PAYMENT_OCT, PAYMENT_NOV]);

    const text = flat();
    expect(text.indexOf('20 de octubre de 2026')).toBeLessThan(
      text.indexOf('15 de noviembre de 2026'),
    );
  });

  it('CA-RF38-F14 cada fila se anuncia como una frase y tiene su botón de eliminar', async () => {
    await show();

    expect(
      screen.getByLabelText('Cuota de noviembre, 15 de noviembre de 2026, $ 100.000'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: IN_NOVEMBER })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: IN_OCTOBER })).toBeOnTheScreen();
  });

  it('CA-RF38-F14 un abono de hoy dice "Hoy" y uno de ayer dice "Ayer"', async () => {
    await show(DAD, [PAYMENT_TODAY, PAYMENT_YESTERDAY]);

    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.getByText('$ 20.000')).toBeOnTheScreen();
    expect(screen.getByText('Ayer')).toBeOnTheScreen();
    expect(screen.getByText('Para el mercado')).toBeOnTheScreen();
    expect(screen.getByText('$ 30.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F14 el valor de cada abono se redondea al peso: 100000,5 se ve "$ 100.001"', async () => {
    await show(DAD, [paymentOf('abono-decimal', 100000.5, '2026-11-15')]);

    expect(screen.getByText('$ 100.001')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });

  it('CA-RF38-F14 tocar una fila no abre nada: los abonos no se editan', async () => {
    await show();

    await fireEvent.press(screen.getByText('Cuota de noviembre'));

    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Pago de deuda')).toBeNull();
    expect(screen.queryByText(TEXT_PAYMENT.titleDialog)).toBeNull();
    expect(pay()).not.toHaveBeenCalled();
    expect(removePayment()).not.toHaveBeenCalled();
  });

  it('CA-RF38-F14 la lista de lo prestado sigue ahí, con sus montos y su botón de eliminar', async () => {
    await show();

    expect(screen.getByText(TEXT_PAYMENT.borrowed)).toBeOnTheScreen();
    expect(screen.getByText('Para el arriendo')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026',
      }),
    ).toBeOnTheScreen();
    const text = flat();
    expect(text.indexOf(TEXT_PAYMENT.history)).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(TEXT_PAYMENT.borrowed)).toBeGreaterThanOrEqual(0);
  });

  it('CA-RF38-F15 sin abonos, el historial lo dice y no hay filas', async () => {
    await show(JUAN, []);

    expect(screen.getByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Eliminar el abono/ })).toBeNull();
    expect(flat()).toMatch(/Abonado.*\$ 0/);
  });

  it('CA-RF38-F15 con abonos no dice que no hay', async () => {
    await show();

    expect(screen.queryByText(TEXT_PAYMENT.withoutPayments)).toBeNull();
  });
});

describe('Detalle: consultas que se solapan', () => {
  /** Elimina un abono desde su diálogo; las consultas de después quedan en manos de la prueba. */
  async function deletePaymentInScreen(name: string) {
    await fireEvent.press(screen.getByRole('button', { name: name }));
    await screen.findByText(TEXT_PAYMENT.titleDialog);
    await fireEvent.press(theSheet().getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByText(TEXT_PAYMENT.titleDialog)).toBeNull());
  }

  async function withTwoDeletionsInFlight() {
    await show(DAD, [PAYMENT_NOV, PAYMENT_OCT]);
    removePayment().mockResolvedValue(undefined);
    const second = { debts: pending<DebtWithLoans[]>(), payments: pending<DebtPayment[]>() };
    const third = { debts: pending<DebtWithLoans[]>(), payments: pending<DebtPayment[]>() };
    listMock().mockReturnValueOnce(second.debts.promise);
    payments().mockReturnValueOnce(second.payments.promise);
    await deletePaymentInScreen(IN_NOVEMBER);
    listMock().mockReturnValueOnce(third.debts.promise);
    payments().mockReturnValueOnce(third.payments.promise);
    await deletePaymentInScreen(IN_OCTOBER);
    expect(listMock()).toHaveBeenCalledTimes(3);
    expect(payments()).toHaveBeenCalledTimes(3);
    return { second, third };
  }

  const WITHOUT_PAYMENTS = { ...DAD, paid: 0, balance: 700000 };
  const ONLY_OCTOBER = { ...DAD, paid: 50000, balance: 650000 };

  it('CA-RF38-F17 si la respuesta de la primera consulta llega después, no pisa lo que respondió la última', async () => {
    const { second, third } = await withTwoDeletionsInFlight();

    await act(async () => {
      third.debts.resolvePromise([WITHOUT_PAYMENTS]);
      third.payments.resolvePromise([]);
    });
    await act(async () => {
      second.debts.resolvePromise([ONLY_OCTOBER]);
      second.payments.resolvePromise([PAYMENT_OCT]);
    });

    expect(await screen.findByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: IN_OCTOBER })).toBeNull();
  });

  it('CA-RF38-F17 si la consulta tardía es la que falla, la pantalla no cambia por un aviso', async () => {
    const { second, third } = await withTwoDeletionsInFlight();

    await act(async () => {
      third.debts.resolvePromise([WITHOUT_PAYMENTS]);
      third.payments.resolvePromise([]);
    });
    await act(async () => {
      second.debts.rejectPromise(new NetworkError());
      await dismissWindow();
      second.payments.rejectPromise(new NetworkError());
    });

    expect(await screen.findByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF38-F17 con las respuestas en orden, también queda lo de la última', async () => {
    const { second, third } = await withTwoDeletionsInFlight();

    await act(async () => {
      second.debts.resolvePromise([ONLY_OCTOBER]);
      second.payments.resolvePromise([PAYMENT_OCT]);
    });
    await act(async () => {
      third.debts.resolvePromise([WITHOUT_PAYMENTS]);
      third.payments.resolvePromise([]);
    });

    expect(await screen.findByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
  });
});

describe('Detalle: los intereses de la deuda (RF-36)', () => {
  it('CA-RF36-F05 con interés de tasa dice la condición y, en el resumen, los intereses generados', async () => {
    await show(BANCOLOMBIA);

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 20\.000/);
  });

  it('CA-RF36-F05 con interés de valor fijo dice "Interés total: $ 50.000" y, aparte, los intereses que llegan', async () => {
    // `intereses` distinto de `interestValue`, para que la condición no pueda dar por buenos los intereses
    await show({
      ...JUAN,
      interestType: 'FIXED_AMOUNT',
      interestValue: 50000,
      interest: 48000,
      balance: 348000,
    });

    expect(screen.getByText('Interés total: $ 50.000')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 48\.000/);
  });

  it('CA-RF36-F05 sin interés dice "Sin interés" e "Intereses $ 0"', async () => {
    await show(JUAN);

    expect(screen.getByText('Sin interés')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 0(?![\d.,])/);
  });

  it('CA-RF36-F05 la app no calcula meses ni porcentajes: con tasa del 2 % e intereses de 7 ve "$ 7"', async () => {
    await show({ ...BANCOLOMBIA, interest: 7, balance: 1000007 });

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(flat()).toMatch(/Intereses.*\$ 7(?![\d.,])/);
    expect(flat()).not.toContain('$ 20.000');
  });
});

describe('Detalle: mirarlo no cambia nada', () => {
  it('CA-RF38-F08 solo por mirar el detalle no se registra ni se elimina ningún abono, y no se vuelve a pedir nada', async () => {
    await show();
    await act(async () => {});

    expect(pay()).not.toHaveBeenCalled();
    expect(removePayment()).not.toHaveBeenCalled();
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(listMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF38-F14 el historial de una deuda no trae los abonos de otra', async () => {
    await show(DAD_PAID);

    expect(screen.queryByText('Cuota de noviembre')).toBeNull();
    expect(
      screen.getByRole('button', { name: deletePaymentOf('$ 80.000', '1 de febrero de 2026') }),
    ).toBeOnTheScreen();
  });
});
