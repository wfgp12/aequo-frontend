import { createCashAdvance, listCards } from '@/lib/api/cards';
import { createLoan, listDebts } from '@/lib/api/debts';
import { fireEvent, screen } from '@testing-library/react-native';
import { AMEX_T, leaveClock, purchaseOf, useClock, VISA_T } from './helpers/card-purchase';
import { cashAdvanceToTheSummary } from './helpers/cash-advance';
import { leaveToday, registered, setToday, toSummary } from './helpers/loans';
import { resetRouter } from './helpers/router-mock';

// «Registrar otro» es solo del registro de movimientos (criteria/13-mejoras-registro.md, CA-RF06-70, issue #143).
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createCashAdvance: jest.fn(),
}));
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));

async function saveAndExpectOnlyDone() {
  await fireEvent.press(screen.getByText('Guardar'));
  await screen.findByText('¡Listo!');

  expect(screen.getByRole('button', { name: 'Listo' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Registrar otro' })).toBeNull();
}

beforeEach(() => resetRouter());

it('CA-RF06-70 la confirmación del avance en efectivo no ofrece «Registrar otro»', async () => {
  useClock();
  jest.mocked(listCards).mockResolvedValue([AMEX_T, VISA_T]);
  jest.mocked(createCashAdvance).mockResolvedValue(purchaseOf({ type: 'CASH_ADVANCE' }));
  await cashAdvanceToTheSummary();

  await saveAndExpectOnlyDone();
  leaveClock();
});

it('CA-RF06-70 la confirmación del préstamo no ofrece «Registrar otro»', async () => {
  setToday();
  jest.mocked(listDebts).mockResolvedValue([]);
  jest.mocked(createLoan).mockResolvedValue(registered());
  await toSummary();

  await saveAndExpectOnlyDone();
  leaveToday();
});
