import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans, DebtsSummary } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  fetchDebtsMock,
  leaveToday,
  deleteMock,
  setToday,
  mountList,
  DAD,
  DAD_PAID,
  flat,
  registerMock,
  summary,
  TEXT,
} from './helpers/loans';
import { resetRouter, router, returnOnFocus } from './helpers/router-mock';
import { button, pending, NETWORK, textsInOrder } from './helpers/cards';

// "Mis préstamos" (criterios/06-prestamos.md, CA-RF34-F03 a F09 y CA-RF35-F05; la lista se pide con
// `fetchDebts` desde criterios/06-abonos.md). El backend se simula en el borde del adaptador (lib/api/debts).
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));

const REGISTER = '+ Registrar préstamo';
const hasRegister = () => screen.queryByRole('button', { name: REGISTER }) !== null;

async function show(debts: DebtWithLoans[] = [BANCOLOMBIA, DAD]) {
  fetchDebtsMock().mockResolvedValue(summary(debts));
  await mountList();
  await screen.findByRole('button', { name: REGISTER });
}

beforeEach(() => {
  setToday();
  resetRouter();
  fetchDebtsMock().mockReset().mockResolvedValue(summary([], 0));
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Mis préstamos: carga', () => {
  it('CA-RF34-F03 mientras carga ve el título, "Volver" y el indicador, sin filas, vacío ni botón de registrar', async () => {
    const load = pending<DebtsSummary>();
    fetchDebtsMock().mockReturnValueOnce(load.promise);

    await mountList();

    expect(screen.getByText('Mis préstamos')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.empty)).toBeNull();
    expect(hasRegister()).toBe(false);
    expect(fetchDebtsMock()).toHaveBeenCalledTimes(1);
    expect(registerMock()).not.toHaveBeenCalled();
    expect(deleteMock()).not.toHaveBeenCalled();

    await act(async () => load.resolvePromise(summary([DAD], 550000)));

    expect(await screen.findByText('Papá')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'Internal server error'), TEXT.errorLoad],
  ])('CA-RF34-F04 %s: avisa y "Reintentar" vuelve a consultar', async (_case, failure, message) => {
    fetchDebtsMock()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(summary([DAD], 550000));
    await mountList();

    expect(await screen.findByText(message)).toBeOnTheScreen();

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText('Papá')).toBeOnTheScreen();
    expect(screen.queryByText(message)).toBeNull();
    expect(fetchDebtsMock()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF34-F04 ante un 401 no muestra un aviso propio', async () => {
    fetchDebtsMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await mountList();
    await waitFor(() => expect(fetchDebtsMock()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  it('CA-RF34-F05 sin préstamos invita a registrar el primero', async () => {
    await show([]);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(button(REGISTER)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Mis préstamos: las filas', () => {
  it('CA-RF34-F06 una fila por deuda, en el orden del backend, con interés y cantidad, y debajo el botón y la nota', async () => {
    await show([BANCOLOMBIA, DAD]);

    expect(screen.getByText('Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('Papá')).toBeOnTheScreen();
    expect(screen.getByText('Sin interés · 2 préstamos')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.empty)).toBeNull();
    const texts = textsInOrder();
    expect(texts.indexOf('Bancolombia')).toBeLessThan(texts.indexOf('Papá'));
    expect(texts.indexOf('Papá')).toBeLessThan(texts.indexOf(REGISTER));
    expect(texts.indexOf('Papá')).toBeLessThan(texts.indexOf(TEXT.note));
  });

  it('CA-RF34-F06 no muestra cuotas ni "E.A." (los saldos y el total, en criterios/06-abonos.md)', async () => {
    await show();

    expect(flat()).not.toMatch(/cuota|E\.A\./i);
  });

  it('CA-RF34-F06 conserva el orden en que llegan, sin reordenar por nombre', async () => {
    await show([DAD, BANCOLOMBIA]);

    const texts = textsInOrder();
    expect(texts.indexOf('Papá')).toBeLessThan(texts.indexOf('Bancolombia'));
  });

  it('CA-RF34-F06 el interés de valor fijo se dice con el total en pesos', async () => {
    await show([{ ...BANCOLOMBIA, interestType: 'FIXED_AMOUNT', interestValue: 50000 }]);

    expect(screen.getByText('Interés total: $ 50.000 · 1 préstamo')).toBeOnTheScreen();
  });

  it('CA-RF34-F07 una deuda pagada se marca en su fila', async () => {
    await show([DAD_PAID]);

    expect(screen.getByText('Sin interés · 1 préstamo · Pagada')).toBeOnTheScreen();
  });

  it('CA-RF34-F08 al volver a la lista se consulta de nuevo y muestra lo que responda', async () => {
    await show([DAD]);
    fetchDebtsMock().mockResolvedValue(summary([BANCOLOMBIA, DAD]));

    await returnOnFocus();

    expect(await screen.findByText('Bancolombia')).toBeOnTheScreen();
    expect(fetchDebtsMock()).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['con préstamos', [DAD]],
    ['sin préstamos', [] as DebtWithLoans[]],
  ])('CA-RF34-F09 %s, "+ Registrar préstamo" abre el registro', async (_case, debts) => {
    await show(debts);

    await fireEvent.press(button(REGISTER));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/new-loan');
  });

  it('CA-RF35-F05 tocar una fila abre el detalle con el id y el nombre', async () => {
    await show();

    await fireEvent.press(screen.getByText('Papá'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/loans/[id]',
      params: { id: 'deuda-papa', name: 'Papá' },
    });
  });
});
