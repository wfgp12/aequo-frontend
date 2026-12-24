import type { RegisteredDebtPayment } from '@/lib/api/debts';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  buttonSavePayment,
  DAD,
  JUAN,
  leaveToday,
  listMock,
  openSheetOfPayment,
  pay,
  paymentRegistered,
  servePayments,
  setToday,
  sheetOpen,
  sheetWithAmount,
  showDetailComplete,
  waitSheetClosed,
  ZOE,
  DAD_PAID,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, pending } from './helpers/cards';
import { animations, settle, tapBackdrop } from './helpers/sheets';

// El fondo de la hoja «Pago de deuda» (criteria/12-ajustes-iphone.md, CA-RF49-13 y CA-RF49-17, issue #138): tocarlo
// la cierra, salvo mientras guarda; entra con la animación «fade». El backend se simula en el borde del adaptador
// (lib/api/debts). Hoy es el 28 de noviembre de 2026.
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

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue(ALL);
  servePayments();
  pay().mockReset().mockResolvedValue(paymentRegistered());
});
afterEach(() => leaveToday());

describe('El fondo de la hoja «Pago de deuda»', () => {
  it('CA-RF49-13 tocar el fondo la cierra sin guardar nada y el detalle sigue ahí', async () => {
    await showDetailComplete(DAD);
    await openSheetOfPayment();

    await tapBackdrop();

    await waitSheetClosed();
    expect(pay()).not.toHaveBeenCalled();
    expect(button('Registrar abono')).toBeOnTheScreen();
  });

  it('CA-RF49-13 mientras guarda, tocar el fondo no la cierra; al llegar la respuesta se ve «¡Listo!»', async () => {
    const answer = pending<RegisteredDebtPayment>();
    pay().mockReturnValue(answer.promise);
    await sheetWithAmount('100000');
    await fireEvent.press(buttonSavePayment());
    await settle();

    await tapBackdrop();
    await settle();

    expect(sheetOpen()).toBe(true);
    expect(pay()).toHaveBeenCalledTimes(1);

    await act(async () => answer.resolvePromise(paymentRegistered()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
  });

  it('CA-RF49-17 la hoja «Pago de deuda» entra con la animación «fade»', async () => {
    await showDetailComplete(DAD);
    await openSheetOfPayment();

    expect(animations()).toEqual(['fade']);
  });
});
