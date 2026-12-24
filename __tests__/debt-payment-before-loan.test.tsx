import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  buttonSavePayment,
  DAD,
  JUAN,
  leaveToday,
  listMock,
  pay,
  paymentRegistered,
  servePayments,
  setToday,
  sheetOpen,
  sheetWithAmount,
  ZOE,
  DAD_PAID,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button } from './helpers/cards';
import { longDate } from '@/lib/utils/dates';

// El abono no puede ser anterior al préstamo más antiguo de la deuda (criteria/12-ajustes-iphone.md, CA-RF49-18 a
// CA-RF49-20, issue #138). El backend se simula en el borde del adaptador (lib/api/debts). Hoy es el 28 de
// noviembre de 2026. Papá tiene dos préstamos: del 15 de agosto y del 20 de septiembre de 2026; Bancolombia, uno del
// 1 de octubre.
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

/** Elige «Otra fecha» y, en el calendario, el día (retrocediendo los meses que haga falta desde noviembre). */
async function chooseDate(iso: string, monthsBack: number) {
  await fireEvent.press(button('Otra fecha'));
  for (let i = 0; i < monthsBack; i++) await fireEvent.press(button('Mes anterior'));
  await fireEvent.press(screen.getByLabelText(longDate(iso)));
}
const NOTICE = (iso: string) => `El abono no puede ser anterior al préstamo (${longDate(iso)}).`;

describe('Abono con fecha anterior al préstamo', () => {
  it('CA-RF49-18 con una fecha anterior al préstamo más antiguo no llama al backend y avisa con esa fecha en letras', async () => {
    await sheetWithAmount('100000', DAD);
    await chooseDate('2026-08-14', 3);

    await fireEvent.press(buttonSavePayment());
    await act(async () => {});

    expect(pay()).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent(NOTICE('2026-08-15'));
    expect(sheetOpen()).toBe(true);
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });

  it('CA-RF49-18 la fecha del aviso es la del préstamo más antiguo de ESA deuda, no la de otra', async () => {
    await sheetWithAmount('100000', BANCOLOMBIA);
    await chooseDate('2026-09-30', 2);

    await fireEvent.press(buttonSavePayment());
    await act(async () => {});

    expect(pay()).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent(NOTICE('2026-10-01'));
  });

  it('CA-RF49-19 el mismo día del préstamo más antiguo sí se guarda', async () => {
    await sheetWithAmount('100000', DAD);
    await chooseDate('2026-08-15', 3);

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(pay()).toHaveBeenCalledTimes(1);
    expect(pay().mock.calls[0][1]).toMatchObject({ amount: 100000, date: '2026-08-15' });
  });

  it('CA-RF49-19 un día después del préstamo más antiguo, aunque sea antes del más reciente, también se guarda', async () => {
    await sheetWithAmount('100000', DAD);
    await chooseDate('2026-08-16', 3);

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(pay().mock.calls[0][1]).toMatchObject({ date: '2026-08-16' });
  });

  it('CA-RF49-20 al corregir la fecha el aviso desaparece y se puede guardar', async () => {
    await sheetWithAmount('100000', DAD);
    await chooseDate('2026-08-14', 3);
    await fireEvent.press(buttonSavePayment());
    await screen.findByRole('alert');

    await fireEvent.press(button('Hoy'));

    expect(screen.queryByRole('alert')).toBeNull();
    await fireEvent.press(buttonSavePayment());
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(pay()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF49-20 un abono de hoy sigue guardándose como antes', async () => {
    await sheetWithAmount('100000', DAD);

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(pay().mock.calls[0][1]).toMatchObject({ date: '2026-11-28' });
  });
});
