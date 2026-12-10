import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  PAYMENT_OCT,
  payments,
  BANCOLOMBIA,
  leaveToday,
  setToday,
  listMock,
  mountDetail,
  DAD,
  DAD_PAID,
  flat,
  servePayments,
  TEXT,
} from './helpers/loans';
import { resetRouter, router } from './helpers/router-mock';
import { button, pending, NETWORK } from './helpers/cards';

// El detalle de una deuda (criterios/06-prestamos.md, CA-RF35-F06 y F07 y CA-RF34-F07; desde criterios/06-abonos.md
// también se piden sus abonos). No hay GET de una sola deuda: se busca en la lista que entrega listDebts.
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

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue([BANCOLOMBIA, DAD, DAD_PAID]);
  servePayments();
});
afterEach(() => leaveToday());

const SECTION = 'LO QUE TE HAN PRESTADO';

async function show(debt: DebtWithLoans = DAD) {
  await mountDetail(debt);
  await screen.findByText(SECTION);
}

function titleAndBack() {
  expect(screen.getByText('Papá')).toBeOnTheScreen();
  expect(button('Volver')).toBeOnTheScreen();
}

describe('Detalle: carga y errores', () => {
  it('CA-RF35-F06 mientras carga ve el nombre, "Volver" y el indicador', async () => {
    listMock().mockReturnValue(pending<DebtWithLoans[]>().promise);

    await mountDetail();

    titleAndBack();
    expect(screen.getByLabelText(TEXT.loadingDetail)).toBeOnTheScreen();

    await fireEvent.press(button('Volver'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'x'), TEXT.errorLoad],
  ])('CA-RF35-F06 %s: avisa y "Reintentar" vuelve a consultar', async (_case, failure, message) => {
    listMock().mockRejectedValueOnce(failure);
    await mountDetail();

    expect(await screen.findByText(message)).toBeOnTheScreen();
    titleAndBack();

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText(SECTION)).toBeOnTheScreen();
    expect(listMock()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF35-F06 si la deuda no viene en la lista, dice que ya no existe, sin "Reintentar"', async () => {
    listMock().mockResolvedValue([BANCOLOMBIA]);

    await mountDetail();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    titleAndBack();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText('Bancolombia')).toBeNull();
  });
});

describe('Detalle: los montos prestados', () => {
  it('CA-RF35-F07 muestra cada monto con descripción, fecha, valor y botón de eliminar, en el orden del backend', async () => {
    await show();

    titleAndBack();
    expect(screen.getByText('Sin interés')).toBeOnTheScreen();
    for (const text of ['Para el arriendo', 'Préstamo recibido', '$ 200.000', '$ 500.000']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(flat()).toContain('20 de septiembre de 2026');
    expect(flat()).toContain('15 de agosto de 2026');
    expect(button('Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026')).toBeOnTheScreen();
    expect(button('Eliminar el préstamo de $ 500.000, 15 de agosto de 2026')).toBeOnTheScreen();
    const text = flat();
    expect(text.indexOf('Para el arriendo')).toBeLessThan(text.indexOf('Préstamo recibido'));
    expect(text.indexOf('$ 200.000')).toBeLessThan(text.indexOf('$ 500.000'));
  });

  it('CA-RF35-F07 no muestra barra de progreso, cuotas ni "E.A." (el resumen y el historial, en criterios/06-abonos.md)', async () => {
    // Con un abono sin la palabra "cuota" en su nota
    payments().mockResolvedValue([PAYMENT_OCT]);
    await show();

    expect(flat()).not.toMatch(/cuota|E\.A\./i);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it.each([
    ['RATE', 0.02, 'Interés: 2 % al mes'],
    ['FIXED_AMOUNT', 50000, 'Interés total: $ 50.000'],
  ] as const)(
    'CA-RF35-F07 con interés %s dice sus condiciones',
    async (interestType, interestValue, text) => {
      const debt = { ...DAD, interestType, interestValue };
      listMock().mockResolvedValue([debt]);

      await show(debt);

      expect(screen.getByText(text)).toBeOnTheScreen();
    },
  );

  it('CA-RF34-F07 una deuda pagada muestra "Pagada" junto al interés', async () => {
    await show(DAD_PAID);
    await act(async () => {});

    expect(flat()).toMatch(/Sin interés.{0,5}Pagada/);
    // Es la deuda del id de la ruta, no otra de la misma persona
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
    expect(screen.queryByText('Para el arriendo')).toBeNull();
  });
});
