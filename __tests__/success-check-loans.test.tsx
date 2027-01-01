import { fireEvent, screen } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  buttonSavePayment,
  DAD,
  DAD_PAID,
  leaveToday,
  listMock,
  pay,
  paymentRegistered,
  registered,
  registerMock,
  save,
  saveAndConfirm,
  servePayments,
  setToday,
  sheetWithAmount,
  toSummary,
  ZOE,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { VIEW_ALL } from './helpers/cards';
import { dismissWindow } from './helpers/feedback';

// La marca de éxito de la confirmación «¡Listo!» de un préstamo y de un abono (criteria/12-ajustes-iphone.md, CA-RF49-21,
// issue #138). Es decorativa (no la lee el lector de pantalla), por eso se busca incluyendo los elementos ocultos. El
// backend se simula en el borde del adaptador (lib/api/debts). Hoy es el 28 de noviembre de 2026.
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

const check = () => screen.queryByTestId('success-check', VIEW_ALL);

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue([BANCOLOMBIA, DAD, DAD_PAID, ZOE]);
  servePayments();
  registerMock().mockReset().mockResolvedValue(registered());
  pay().mockReset().mockResolvedValue(paymentRegistered());
});
afterEach(() => leaveToday());

describe('La marca de éxito de «¡Listo!»', () => {
  it('CA-RF49-21 al registrar un préstamo la confirmación trae la marca de éxito; antes de guardar no', async () => {
    await toSummary();
    expect(check()).toBeNull();

    await save();
    await screen.findByText('¡Listo!');

    expect(check()).toBeOnTheScreen();
  });

  it('CA-RF49-21 al registrar un abono la confirmación trae la marca de éxito; antes de guardar no', async () => {
    await sheetWithAmount('100000');
    expect(check()).toBeNull();

    await saveAndConfirm();

    expect(check()).toBeOnTheScreen();
  });

  it('CA-RF49-21 si el abono no se guarda (falla), no aparece la marca', async () => {
    pay().mockRejectedValue(new Error('x'));
    await sheetWithAmount('100000');

    await fireEvent.press(buttonSavePayment());
    await screen.findAllByRole('alert');
    await dismissWindow();

    expect(check()).toBeNull();
  });
});
