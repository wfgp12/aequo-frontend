import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtPayment, DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CODES_AND_JARGON, withCode } from './helpers/errors';
import {
  PAYMENT_MARKET,
  PAYMENT_NOV,
  PAYMENT_OCT,
  pay,
  payments,
  BANCOLOMBIA,
  leaveToday,
  deleteMock,
  setToday,
  JUAN,
  listMock,
  showDetailComplete,
  DAD,
  DAD_PAID,
  flat,
  removePayment,
  registerMock,
  TEXT,
  TEXT_PAYMENT,
  ZOE,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK } from './helpers/cards';
import { expectInWindow } from './helpers/feedback';

// Eliminar un abono desde el historial del detalle (criteria/06-abonos.md, CA-RF37-F20 a F23). El backend se
// simula en el borde del adaptador con una deuda y sus abonos en memoria: al eliminar un abono, la siguiente consulta
// ya no lo trae y la deuda trae las cifras nuevas.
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

const OF_NOVEMBER = 'Eliminar el abono de $ 100.000, 15 de noviembre de 2026';
const OF_OCTOBER = 'Eliminar el abono de $ 50.000, 20 de octubre de 2026';
const OF_MARKET = 'Eliminar el abono de $ 80.000, 1 de febrero de 2026';
const DETAIL =
  'Se quitará el abono de $ 100.000 (15 de noviembre de 2026) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.';

const dialogOpen = () => screen.queryByText(TEXT_PAYMENT.titleDialog) !== null;
const hasRow = (name: string) => screen.queryByRole('button', { name: name }) !== null;
const hasAlert = () => screen.queryByRole('alert') !== null;
const deleteOfDialog = () => theSheet().getByRole('button', { name: 'Eliminar' });
const confirm = () => fireEvent.press(deleteOfDialog());

/** Lo que el servidor tiene de la deuda que se mira. */
let debtOfServer: DebtWithLoans;
let paymentsOfServer: DebtPayment[];

function removeOfServer(paymentId: string) {
  paymentsOfServer = paymentsOfServer.filter((a) => a.id !== paymentId);
  const paid = paymentsOfServer.reduce((sum, a) => sum + a.amount, 0);
  const balance = debtOfServer.borrowed + debtOfServer.interest - paid;
  debtOfServer = { ...debtOfServer, paid, balance, settled: balance < 0.5 };
}

async function openDialog(
  debt: DebtWithLoans = DAD,
  theirPayments: DebtPayment[] = [PAYMENT_NOV, PAYMENT_OCT],
  name = OF_NOVEMBER,
) {
  debtOfServer = debt;
  paymentsOfServer = theirPayments;
  await showDetailComplete(debt);
  await fireEvent.press(screen.getByRole('button', { name: name }));
  await screen.findByText(TEXT_PAYMENT.titleDialog);
}

beforeEach(() => {
  setToday();
  resetRouter();
  debtOfServer = DAD;
  paymentsOfServer = [PAYMENT_NOV, PAYMENT_OCT];
  listMock()
    .mockReset()
    .mockImplementation(async () => [BANCOLOMBIA, debtOfServer, JUAN, ZOE]);
  payments()
    .mockReset()
    .mockImplementation(async () => paymentsOfServer);
  removePayment()
    .mockReset()
    .mockImplementation(async (_debtId, paymentId) => removeOfServer(paymentId));
  pay().mockReset();
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Eliminar un abono: la confirmación', () => {
  it('CA-RF37-F20 pide confirmación con el abono y lo que pasa con el saldo, sin llamar todavía al backend', async () => {
    await openDialog();

    expect(screen.getByText(TEXT_PAYMENT.titleDialog)).toBeOnTheScreen();
    expect(screen.getByText(DETAIL)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(deleteOfDialog()).toBeOnTheScreen();
    expect(removePayment()).not.toHaveBeenCalled();
  });

  it('CA-RF37-F20 "Cancelar" cierra el diálogo sin eliminar nada y el abono sigue ahí', async () => {
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(removePayment()).not.toHaveBeenCalled();
    expect(hasRow(OF_NOVEMBER)).toBe(true);
    expect(listMock()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F20 el diálogo habla del abono elegido, no de otro', async () => {
    await openDialog(DAD, [PAYMENT_NOV, PAYMENT_OCT], OF_OCTOBER);

    expect(
      screen.getByText(/Se quitará el abono de \$ 50\.000 \(20 de octubre de 2026\)/),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/\$ 100\.000 \(15 de noviembre/)).toBeNull();
  });
});

describe('Eliminar un abono: confirmar', () => {
  it('CA-RF37-F21 confirmar elimina solo ese abono, cierra el diálogo y vuelve a pedir la deuda y sus abonos', async () => {
    await openDialog();

    await confirm();

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(removePayment()).toHaveBeenCalledTimes(1);
    expect(removePayment()).toHaveBeenCalledWith('deuda-papa', 'abono-nov');
    await waitFor(() => expect(hasRow(OF_NOVEMBER)).toBe(false));
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
    expect(hasRow(OF_OCTOBER)).toBe(true);
    expect(screen.getByLabelText('Saldo pendiente, $ 650.000')).toBeOnTheScreen();
    // "Abonado" pasó de $ 150.000 a $ 50.000: el "$ 50.000" se ve en el resumen y en la fila que queda (antes solo en la fila)
    expect(flat()).not.toContain('$ 150.000');
    expect(flat().match(/\$ 50\.000/g)).toHaveLength(2);
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF37-F21 mientras elimina muestra un indicador y el doble toque no repite', async () => {
    const response = pending<void>();
    removePayment().mockReturnValue(response.promise);
    await openDialog();
    const buttonDelete = deleteOfDialog();

    await fireEvent.press(buttonDelete);
    await fireEvent.press(buttonDelete);

    expect(removePayment()).toHaveBeenCalledTimes(1);
    expect(theSheet().getByText(TEXT_PAYMENT.titleDialog)).toBeOnTheScreen();
    expect(theSheet().queryByText('Eliminar')).toBeNull();
    expect(buttonDelete).toBeDisabled();

    await act(async () => response.resolvePromise());

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(removePayment()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F21 si era el último abono, el historial dice que no hay', async () => {
    await openDialog(DAD, [PAYMENT_NOV]);

    await confirm();

    expect(await screen.findByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    expect(hasRow(OF_NOVEMBER)).toBe(false);
  });

  it('CA-RF37-F21 si la deuda estaba pagada y el backend la devuelve sin pagar, desaparece "Pagada" y vuelve el botón "Registrar abono"', async () => {
    await openDialog(DAD_PAID, [PAYMENT_MARKET], OF_MARKET);
    expect(flat()).toMatch(/Pagada/);
    expect(screen.queryByRole('button', { name: 'Registrar abono' })).toBeNull();

    await confirm();

    expect(await screen.findByRole('button', { name: 'Registrar abono' })).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Pagada/);
    expect(screen.queryByText(TEXT_PAYMENT.alreadyPaid)).toBeNull();
    expect(screen.getByLabelText('Saldo pendiente, $ 80.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F21 si esa nueva consulta falla, el diálogo ya está cerrado y ve el aviso con "Reintentar"; "Reintentar" no vuelve a eliminar', async () => {
    await openDialog();
    listMock().mockRejectedValueOnce(new NetworkError());

    await confirm();

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(dialogOpen()).toBe(false);
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Saldo pendiente|HISTORIAL|LO QUE TE HAN PRESTADO/);

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(hasRow(OF_NOVEMBER)).toBe(false);
    expect(listMock()).toHaveBeenCalledTimes(3);
    expect(payments()).toHaveBeenCalledTimes(3);
    expect(removePayment()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F21 si esa nueva consulta da un 401, no muestra un aviso propio', async () => {
    await openDialog();
    payments().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await confirm();
    await waitFor(() => expect(payments()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
  });
});

describe('Eliminar un abono: si ya no existe', () => {
  it.each(['DEBT_PAYMENT_NOT_FOUND', 'DEBT_NOT_FOUND'])(
    'CA-RF37-F22 con %s cierra el diálogo sin aviso y vuelve a pedir la deuda y sus abonos',
    async (code) => {
      removePayment().mockImplementation(async (_debtId, paymentId) => {
        removeOfServer(paymentId);
        throw withCode(404, code);
      });
      await openDialog();

      await confirm();

      await waitFor(() => expect(dialogOpen()).toBe(false));
      await waitFor(() => expect(hasRow(OF_NOVEMBER)).toBe(false));
      expect(listMock()).toHaveBeenCalledTimes(2);
      expect(payments()).toHaveBeenCalledTimes(2);
      expect(hasAlert()).toBe(false);
    },
  );

  it('CA-RF37-F22 con DEUDA_NO_ENCONTRADA, si la deuda ya no viene, el detalle dice que el préstamo ya no existe', async () => {
    removePayment().mockRejectedValue(withCode(404, 'DEBT_NOT_FOUND'));
    await openDialog();
    listMock().mockResolvedValue([BANCOLOMBIA]);

    await confirm();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(dialogOpen()).toBe(false);
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  it('CA-RF37-F22 si esa nueva consulta falla, ve el aviso con "Reintentar"', async () => {
    removePayment().mockRejectedValue(withCode(404, 'DEBT_PAYMENT_NOT_FOUND'));
    await openDialog();
    listMock().mockRejectedValueOnce(new ApiError(500, 'x'));

    await confirm();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(dialogOpen()).toBe(false);
  });
});

describe('Eliminar un abono: errores', () => {
  const failure = (status: number, code: string) =>
    withCode(status, code, 'mensaje del servidor', 'acción del servidor');

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      '409 DEUDA_ACTIVA_EXISTENTE',
      failure(409, 'DEBT_ALREADY_ACTIVE'),
      TEXT_PAYMENT.activeExisting,
    ],
    ['400', failure(400, 'VALIDATION_ERROR'), TEXT_PAYMENT.errorDelete],
    ['500', failure(500, 'INTERNAL_ERROR'), TEXT_PAYMENT.errorDelete],
    ['500 sin code', new ApiError(500, 'Internal server error'), TEXT_PAYMENT.errorDelete],
  ])(
    'CA-RF37-F23 %s: la confirmación se cierra, el abono sigue ahí y lo explica en la ventana',
    async (_case, error, message) => {
      removePayment().mockRejectedValueOnce(error);
      await openDialog();

      await confirm();

      await expectInWindow(message);
      expect(dialogOpen()).toBe(false);
      expect(hasRow(OF_NOVEMBER)).toBe(true);
      expect(flat()).not.toContain('mensaje del servidor');
      expect(flat()).not.toContain('acción del servidor');
      if (error instanceof ApiError) expect(flat()).not.toContain(error.message);
      expect(flat()).not.toMatch(CODES_AND_JARGON);
      expect(listMock()).toHaveBeenCalledTimes(1);
      expect(payments()).toHaveBeenCalledTimes(1);

      // Puede volver a intentarlo
      await fireEvent.press(screen.getByRole('button', { name: OF_NOVEMBER }));
      await confirm();

      await waitFor(() => expect(dialogOpen()).toBe(false));
      expect(removePayment()).toHaveBeenCalledTimes(2);
      expect(hasAlert()).toBe(false);
    },
  );

  it('CA-RF37-F23 ante un 401 el diálogo no muestra un aviso propio', async () => {
    removePayment().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await openDialog();

    await confirm();
    await waitFor(() => expect(removePayment()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hasAlert()).toBe(false);
    for (const text of [NETWORK, TEXT_PAYMENT.errorDelete, TEXT_PAYMENT.activeExisting]) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });
});
