import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans, DebtsSummary } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  withBalance,
  fetchDebtsMock,
  leaveToday,
  setToday,
  JUAN,
  mountList,
  DAD,
  DAD_PAID,
  flat,
  summary,
  TEXT,
  ZOE,
} from './helpers/loans';
import { resetRouter, router, returnOnFocus } from './helpers/router-mock';
import { button, pending, NETWORK, textsInOrder } from './helpers/cards';

// "Mis préstamos" con el total y el saldo de cada deuda (criterios/06-abonos.md, CA-RF38-F01 a F07 y CA-RF36-F05, la
// parte de la lista). El backend se simula en el borde del adaptador (lib/api/debts); la lista se pide con
// `fetchDebts`.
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
const hasTotal = () => screen.queryByText('Debes en total') !== null;
const hasAmounts = () => /\$/.test(flat());
/** Cuántas veces aparece "$ 0" como monto entero (no "$ 0,5" ni "$ 0.100"). */
const zerosSeen = () => (flat().match(/\$ 0(?![\d.,])/g) ?? []).length;

async function show(debts: DebtWithLoans[] = [BANCOLOMBIA, DAD], total = 1570000) {
  fetchDebtsMock().mockResolvedValue(summary(debts, total));
  await mountList();
  await screen.findByRole('button', { name: REGISTER });
}

/** Una deuda de prueba con otro nombre y otro saldo. */
const debtWith = (creditor: string, balance: number, settled = false): DebtWithLoans => ({
  ...withBalance(DAD, balance, settled),
  id: `deuda-${creditor.toLowerCase()}`,
  creditor,
});

beforeEach(() => {
  setToday();
  resetRouter();
  fetchDebtsMock().mockReset().mockResolvedValue(summary([], 0));
});
afterEach(() => leaveToday());

describe('Mis préstamos: "Debes en total"', () => {
  it('CA-RF38-F01 muestra el total que dice el backend, antes de las filas de las deudas', async () => {
    await show([BANCOLOMBIA, DAD], 1570000);

    expect(screen.getByText('Debes en total')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.indexOf('Debes en total')).toBeLessThan(texts.indexOf('Bancolombia'));
    expect(texts.indexOf('$ 1.570.000')).toBeLessThan(texts.indexOf('Bancolombia'));
  });

  it('CA-RF38-F01 no suma los saldos: con un total de 999 ve "$ 999"', async () => {
    await show([BANCOLOMBIA, DAD], 999);

    expect(screen.getByText('$ 999')).toBeOnTheScreen();
    expect(flat()).not.toContain('$ 1.570.000');
  });

  it('CA-RF38-F01 redondea el total al peso solo al mostrarlo: 1570000,4 se ve "$ 1.570.000"', async () => {
    await show([BANCOLOMBIA, DAD], 1570000.4);

    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/\$ [\d.]*,/);
  });
});

describe('Mis préstamos: el saldo de cada fila', () => {
  it('CA-RF38-F02 cada fila dice su interés y cuántos préstamos tiene, y a la derecha su saldo', async () => {
    await show([BANCOLOMBIA, DAD], 1570000);

    expect(screen.getByText('Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.020.000')).toBeOnTheScreen();
    expect(screen.getByText('Papá')).toBeOnTheScreen();
    expect(screen.getByText('Sin interés · 2 préstamos')).toBeOnTheScreen();
    expect(screen.getByText('$ 550.000')).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.indexOf('Sin interés · 2 préstamos')).toBeLessThan(texts.indexOf('$ 550.000'));
  });

  it('CA-RF38-F02 cada fila se anuncia como una sola frase con su saldo', async () => {
    await show([BANCOLOMBIA, DAD], 1570000);

    expect(
      screen.getByLabelText('Papá, Sin interés · 2 préstamos, Saldo $ 550.000'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Bancolombia, Interés: 2 % al mes · 1 préstamo, Saldo $ 1.020.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF38-F02 las filas siguen en el orden del backend, sin reordenar por saldo ni por nombre', async () => {
    await show([DAD, BANCOLOMBIA, JUAN], 1870000);

    const texts = textsInOrder();
    expect(texts.indexOf('Papá')).toBeLessThan(texts.indexOf('Bancolombia'));
    expect(texts.indexOf('Bancolombia')).toBeLessThan(texts.indexOf('Juan'));
  });

  it('CA-RF38-F02 tocar una fila abre el detalle, como antes', async () => {
    await show([BANCOLOMBIA, DAD]);

    await fireEvent.press(screen.getByText('Papá'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/loans/[id]',
      params: { id: 'deuda-papa', name: 'Papá' },
    });
  });

  it('CA-RF38-F02 no muestra cuotas, "E.A." ni barras de progreso', async () => {
    await show();

    expect(flat()).not.toMatch(/cuota|E\.A\./i);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('CA-RF38-F03 el saldo se redondea al peso solo al mostrarlo, sin decimales, "NaN" ni "undefined"', async () => {
    await show(
      [
        debtWith('Ana', 348332.985),
        debtWith('Beto', 1570000.4),
        debtWith('Carla', 0.5),
        debtWith('Dani', 0.4),
      ],
      777,
    );

    expect(screen.getByText('$ 348.333')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 1')).toBeOnTheScreen();
    expect(zerosSeen()).toBe(1);
    expect(flat()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });
});

describe('Mis préstamos: un saldo a favor', () => {
  it('CA-RF38-F04 la deuda con saldo a favor dice "A tu favor", sin signo "−" y sin "$ 0"', async () => {
    await show([ZOE], 777);

    expect(flat()).toContain('A tu favor $ 80.000');
    expect(flat()).not.toMatch(/[−-]\s?\$|\$\s?[−-]/);
    expect(zerosSeen()).toBe(0);
  });

  it('CA-RF38-F04 se decide después de redondear: −0,0000000001 y −0,4 son "$ 0" y −0,6 es "A tu favor $ 1"', async () => {
    await show(
      [
        debtWith('Ana', -0.0000000001, true),
        debtWith('Beto', -0.4, true),
        debtWith('Carla', -0.6, true),
      ],
      777,
    );

    expect(zerosSeen()).toBe(2);
    expect(flat()).toMatch(/A tu favor \$ 1(?![\d.,])/);
    expect(flat()).not.toMatch(/A tu favor \$ 0/);
    expect(flat()).not.toMatch(/[−-]\s?\$|\$\s?[−-]|NaN/);
  });

  it('CA-RF38-F04 no resta el saldo a favor del total: muestra el total que llega', async () => {
    await show([DAD, ZOE], 550000);

    // El total ("Debes en total") y la fila de Papá dicen lo mismo: dos veces
    expect(screen.getAllByText('$ 550.000')).toHaveLength(2);
    expect(flat()).toContain('A tu favor $ 80.000');
    expect(flat()).not.toContain('$ 470.000');
  });
});

describe('Mis préstamos: una deuda pagada', () => {
  it('CA-RF38-F05 se ve con "Pagada" y "$ 0"', async () => {
    await show([DAD_PAID], 0);

    expect(screen.getByText('Sin interés · 1 préstamo · Pagada')).toBeOnTheScreen();
    // Una vez en el total y otra en la fila
    expect(zerosSeen()).toBe(2);
  });

  it('CA-RF38-F05 si todas están pagadas y el total es 0, "Debes en total" muestra "$ 0"', async () => {
    await show([DAD_PAID], 0);

    expect(screen.getByText('Debes en total')).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.indexOf('$ 0')).toBeLessThan(texts.indexOf('Papá'));
  });
});

describe('Mis préstamos: sin total mientras carga, si falla o si no hay deudas', () => {
  it('CA-RF38-F06 mientras carga no ve el total ni ningún monto', async () => {
    fetchDebtsMock().mockReturnValueOnce(pending<DebtsSummary>().promise);

    await mountList();

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(hasTotal()).toBe(false);
    expect(hasAmounts()).toBe(false);
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'Internal server error'), TEXT.errorLoad],
  ])(
    'CA-RF38-F06 %s: avisa con "Reintentar" y no ve el total ni ningún monto',
    async (_case, failure, message) => {
      fetchDebtsMock().mockRejectedValueOnce(failure);

      await mountList();

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(button('Reintentar')).toBeOnTheScreen();
      expect(hasTotal()).toBe(false);
      expect(hasAmounts()).toBe(false);
    },
  );

  it('CA-RF38-F06 sin deudas ve la invitación a registrar el primero y no ve el total ni ningún monto', async () => {
    await show([], 0);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(button(REGISTER)).toBeOnTheScreen();
    expect(hasTotal()).toBe(false);
    expect(hasAmounts()).toBe(false);
  });

  it('CA-RF38-F06 ante un 401 no muestra un aviso propio ni el total', async () => {
    fetchDebtsMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await mountList();
    await waitFor(() => expect(fetchDebtsMock()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hasTotal()).toBe(false);
  });
});

describe('Mis préstamos: al volver se actualizan el total y los saldos', () => {
  it('CA-RF38-F07 al volver a la lista se consulta de nuevo y muestra el total y los saldos que respondan', async () => {
    await show([DAD], 555000);
    fetchDebtsMock().mockResolvedValue(summary([BANCOLOMBIA, withBalance(DAD, 450000)], 1470000));

    await returnOnFocus();

    expect(await screen.findByText('$ 1.470.000')).toBeOnTheScreen();
    expect(fetchDebtsMock()).toHaveBeenCalledTimes(2);
    expect(screen.getByText('$ 450.000')).toBeOnTheScreen();
    expect(flat()).not.toContain('$ 550.000');
    expect(flat()).not.toContain('$ 555.000');
  });

  it('CA-RF38-F07 si esa nueva consulta falla, ve el aviso con "Reintentar", sin total ni filas a medias', async () => {
    await show([DAD], 555000);
    fetchDebtsMock().mockRejectedValueOnce(new NetworkError());

    await returnOnFocus();

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(hasTotal()).toBe(false);
    expect(screen.queryByText('Papá')).toBeNull();
    expect(hasAmounts()).toBe(false);
  });

  it('CA-RF38-F07 si esa nueva consulta da un 401, no muestra un aviso propio', async () => {
    await show([DAD], 555000);
    fetchDebtsMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await returnOnFocus();
    await waitFor(() => expect(fetchDebtsMock()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Mis préstamos: el interés generado (RF-36)', () => {
  it('CA-RF36-F05 la lista dice solo la condición del interés y el saldo, no "Intereses"', async () => {
    await show(
      [
        BANCOLOMBIA,
        {
          ...JUAN,
          interestType: 'FIXED_AMOUNT',
          interestValue: 50000,
          interest: 50000,
          balance: 350000,
        },
      ],
      1370000,
    );

    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('Interés total: $ 50.000 · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('$ 350.000')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Intereses/);
    expect(flat()).not.toContain('$ 20.000');
  });
});
