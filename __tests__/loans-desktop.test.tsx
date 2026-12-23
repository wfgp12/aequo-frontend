import { ApiError } from '@/lib/api/client';
import type { DebtsSummary } from '@/lib/api/debts';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import {
  BANCOLOMBIA,
  DAD,
  fetchDebtsMock,
  leaveToday,
  mountList,
  setToday,
  summary,
  TEXT,
} from './helpers/loans';
import { resetRouter, router } from './helpers/router-mock';
import { button, pending, textsInOrder } from './helpers/cards';

// Escritorio de «Mis préstamos»: lista con total y botón en la cabecera (criteria/06-prestamos-escritorio.md,
// CA-RNF05-92 a 97, issue #114). El backend se simula en el borde del adaptador (lib/api/debts), como en
// loans-list.test.tsx; el ancho de la ventana se cambia con `Dimensions`. No se prueban medidas ni colores.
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

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const REGISTER = '+ Registrar préstamo';
const TOTAL = 'Debes en total';
const order = (...texts: string[]) => {
  const all = textsInOrder();
  const at = texts.map((text) => all.indexOf(text));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};

async function show(debts = [BANCOLOMBIA, DAD], total = 1570000) {
  fetchDebtsMock().mockResolvedValue(summary(debts, total));
  await mountList();
  await screen.findByRole('button', { name: REGISTER });
}

beforeEach(() => {
  setWidth(DESKTOP);
  setToday();
  resetRouter();
  fetchDebtsMock().mockReset().mockResolvedValue(summary([], 0));
});
afterEach(() => leaveToday());
afterAll(() => setWidth(MOBILE));

describe('Préstamos en escritorio', () => {
  it('CA-RNF05-92 con préstamos: título, total y botón en la cabecera; luego las filas y la nota', async () => {
    await show();

    expect(screen.getAllByText(TOTAL)).toHaveLength(1);
    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Debes en total, $ 1.570.000')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: REGISTER })).toHaveLength(1);
    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('Sin interés · 2 préstamos')).toBeOnTheScreen();
    order('Mis préstamos', TOTAL, REGISTER, 'Bancolombia', 'Papá', TEXT.note);
  });

  it('CA-RNF05-93 tocar un préstamo abre su detalle con el id y el nombre', async () => {
    await show();

    await fireEvent.press(screen.getByText('Papá'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/loans/[id]',
      params: { id: 'deuda-papa', name: 'Papá' },
    });
  });

  it.each([
    ['con préstamos', [DAD]],
    ['sin préstamos', []],
  ])('CA-RNF05-94 %s, «+ Registrar préstamo» abre el registro', async (_case, debts) => {
    await show(debts);

    await fireEvent.press(button(REGISTER));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/new-loan');
  });

  it('CA-RNF05-95 sin préstamos invita a registrar el primero, sin total, filas ni nota', async () => {
    await show([], 0);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: REGISTER })).toHaveLength(1);
    expect(screen.queryByText(TOTAL)).toBeNull();
    expect(screen.queryByText(TEXT.note)).toBeNull();
    expect(screen.queryByText(/ · \d+ préstamos?/)).toBeNull();
  });

  it('CA-RNF05-96 mientras carga se ve el indicador, sin total ni botón de registrar', async () => {
    const load = pending<DebtsSummary>();
    fetchDebtsMock().mockReturnValueOnce(load.promise);

    await mountList();

    expect(screen.getByText('Mis préstamos')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(TOTAL)).toBeNull();
    expect(screen.queryByRole('button', { name: REGISTER })).toBeNull();
    await act(async () => load.resolvePromise(summary([DAD], 550000)));
    expect(await screen.findByText('Papá')).toBeOnTheScreen();
    expect(screen.getByLabelText('Debes en total, $ 550.000')).toBeOnTheScreen();
  });

  it('CA-RNF05-96 si la consulta falla avisa y «Reintentar» muestra la lista con su total', async () => {
    fetchDebtsMock()
      .mockRejectedValueOnce(new ApiError(500, 'x'))
      .mockResolvedValueOnce(summary([DAD], 550000));
    await mountList();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.queryByText(TOTAL)).toBeNull();
    expect(screen.queryByRole('button', { name: REGISTER })).toBeNull();
    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText('Papá')).toBeOnTheScreen();
    expect(screen.getAllByText(TOTAL)).toHaveLength(1);
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(fetchDebtsMock()).toHaveBeenCalledTimes(2);
  });
});

describe('Préstamos en móvil: no cambia', () => {
  it('CA-RNF05-97 el total va sobre la lista y el botón punteado al final, una vez cada uno', async () => {
    setWidth(MOBILE);
    await show();

    expect(screen.getAllByText(TOTAL)).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: REGISTER })).toHaveLength(1);
    order('Mis préstamos', TOTAL, 'Bancolombia', 'Papá', REGISTER, TEXT.note);
  });
});
