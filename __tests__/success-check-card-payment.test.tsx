import { screen } from '@testing-library/react-native';
import { leaveToday, setToday, serveDetail } from './helpers/card-detail';
import {
  paymentRegisteredOf,
  registerPaymentMock,
  saveAndConfirm,
  showSheetFilled,
} from './helpers/card-payment';
import { resetRouter } from './helpers/router-mock';
import { VIEW_ALL } from './helpers/cards';

// La marca de éxito de la confirmación «¡Listo!» de un pago de tarjeta (criteria/12-ajustes-iphone.md, CA-RF49-21,
// issue #138). Es decorativa: se busca incluyendo los elementos ocultos. El backend se simula en el borde del
// adaptador (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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
  registerPaymentMock().mockReset().mockResolvedValue(paymentRegisteredOf());
  serveDetail();
});
afterEach(() => leaveToday());

it('CA-RF49-21 al registrar un pago de tarjeta la confirmación trae la marca de éxito; antes de guardar no', async () => {
  await showSheetFilled();
  expect(screen.queryByTestId('success-check', VIEW_ALL)).toBeNull();

  await saveAndConfirm();

  expect(screen.getByTestId('success-check', VIEW_ALL)).toBeOnTheScreen();
});
