import Budget from '@/app/budget';
import type { BudgetSummary, FixedObligation } from '@/lib/api/budgets';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { EMPTY_SUMMARY, obligation, OBLIGATIONS, row, SUMMARY } from './helpers/budget-data';
import {
  api,
  inOrder,
  press,
  pressInSheet,
  resetApi,
  useDecemberClock,
  writeAmount,
  writes,
} from './helpers/budget';
import { NETWORK, pending, theSheet } from './helpers/cards';
import { returnOnFocus, router } from './helpers/router-mock';

// Pantalla "Presupuesto": mes, estados, pendiente por pagar y presupuestado frente a real
// (criteria/07-budgets.md).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/budgets', () => ({
  getBudgetSummary: jest.fn(),
  listBudgets: jest.fn(),
  putBudget: jest.fn(),
  deleteBudget: jest.fn(),
  listFixedObligations: jest.fn(),
  createFixedObligation: jest.fn(),
  updateFixedObligation: jest.fn(),
  deleteFixedObligation: jest.fn(),
  payFixedObligation: jest.fn(),
  undoFixedObligationPayment: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({ listCards: jest.fn(), listPurchases: jest.fn() }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));

const SUMMARY_FAILED = 'No pudimos cargar tu presupuesto. Inténtalo de nuevo en unos minutos.';
const OBLIGATIONS_FAILED =
  'No pudimos cargar tus gastos fijos. Inténtalo de nuevo en unos minutos.';
const NOTHING_PENDING = 'No tienes nada pendiente este mes.';
const NO_OBLIGATIONS = 'No tienes gastos fijos en este mes. Los de otros meses no se copian.';
const NO_CATEGORIES = 'Todavía no hay gastos ni límites en este mes.';
const ADD = '+ Agregar gasto fijo';
const EDIT_LIMITS = 'Editar límites por categoría';

const rentRow = () => screen.queryByRole('button', { name: /^Arriendo, / });

async function show() {
  await render(<Budget />);
}
async function loaded() {
  await show();
  await screen.findByText('Alimentación');
  await screen.findByRole('button', { name: /^Arriendo, / });
}
const withSummary = (changes: Partial<BudgetSummary>) =>
  api.summary.mockResolvedValue({ ...SUMMARY, ...changes });
const withCategories = (...categories: BudgetSummary['categories']) => withSummary({ categories });

/** Agrega un gasto fijo desde la hoja: la manera más corta de "guardar un cambio". */
async function addExpense() {
  await press(ADD);
  await fireEvent.changeText(theSheet().getByPlaceholderText('Ej: Arriendo'), 'Internet');
  await pressInSheet('Elegir categoría');
  await fireEvent.press(await screen.findByRole('button', { name: 'Servicios' }));
  await writeAmount('80000');
  await fireEvent.press(theSheet().getByRole('button', { name: 'Guardar' }));
}

beforeEach(() => {
  useDecemberClock();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Presupuesto: mes y estados', () => {
  it('CA-RF42-F03 abre en el mes actual, pide ese mes y no cambia nada', async () => {
    await loaded();

    expect(screen.getByText('Presupuesto')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(api.summary).toHaveBeenCalledWith('2026-12');
    expect(api.obligations).toHaveBeenCalledWith('2026-12');
    writes().forEach((write) => expect(write).not.toHaveBeenCalled());
  });

  it.each([
    ['Mes siguiente', ['enero 2027', 'febrero 2027'], ['2027-01', '2027-02']],
    ['Mes anterior', ['noviembre 2026', 'octubre 2026'], ['2026-11', '2026-10']],
  ])('CA-RF42-F04 "%s" cambia el mes sin tope y pide ese mes', async (arrow, names, months) => {
    await loaded();

    for (const [index, month] of months.entries()) {
      await press(arrow);
      expect(screen.getByText(names[index])).toBeOnTheScreen();
      await waitFor(() => expect(api.summary).toHaveBeenLastCalledWith(month));
      expect(api.obligations).toHaveBeenLastCalledWith(month);
    }
  });

  it('CA-RF42-F04 CA-RF42-F18 mientras carga otro mes no muestra el anterior, ni su respuesta si llega tarde', async () => {
    const lateSummary = pending<BudgetSummary>();
    const lateList = pending<FixedObligation[]>();
    api.summary.mockReturnValueOnce(lateSummary.promise);
    api.obligations.mockReturnValueOnce(lateList.promise);
    await show();
    api.summary.mockReturnValue(new Promise(() => {}));
    api.obligations.mockReturnValue(new Promise(() => {}));

    await press('Mes siguiente');
    await act(async () => {
      lateSummary.resolvePromise(SUMMARY);
      lateList.resolvePromise(OBLIGATIONS);
    });

    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(rentRow()).toBeNull();
    expect(screen.getByLabelText('Cargando tu presupuesto')).toBeOnTheScreen();
  });

  it('CA-RF42-F05 mientras carga ve el título, el selector y los dos indicadores, sin cifras ni acciones', async () => {
    api.summary.mockReturnValue(new Promise(() => {}));
    api.obligations.mockReturnValue(new Promise(() => {}));
    await show();

    expect(screen.getByText('Presupuesto')).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tu presupuesto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tus gastos fijos')).toBeOnTheScreen();
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(screen.queryByText(NOTHING_PENDING)).toBeNull();
    expect(screen.queryByText(NO_OBLIGATIONS)).toBeNull();
    expect(screen.queryByText(NO_CATEGORIES)).toBeNull();
    expect(screen.queryByText(ADD)).toBeNull();
    expect(screen.queryByText(new RegExp(EDIT_LIMITS))).toBeNull();
  });

  it('CA-RF42-F06 si falla el resumen se ven los gastos fijos y un solo aviso que reintenta solo el resumen', async () => {
    api.summary.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(SUMMARY_FAILED);
    expect(rentRow()).toBeOnTheScreen();
    expect(screen.getByText(ADD)).toBeOnTheScreen();
    expect(screen.queryByText('Te falta pagar')).toBeNull();
    expect(screen.queryByText('Por categoría')).toBeNull();

    await press('Reintentar');

    expect(await screen.findByText('Te falta pagar')).toBeOnTheScreen();
    expect(api.summary).toHaveBeenCalledTimes(2);
    expect(api.obligations).toHaveBeenCalledTimes(1);
  });

  it('CA-RF42-F06 si fallan los gastos fijos se ve el resumen y el reintento pide solo los gastos fijos', async () => {
    api.obligations.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(OBLIGATIONS_FAILED);
    expect(screen.getByText('Te falta pagar')).toBeOnTheScreen();
    expect(screen.getByText('Por categoría')).toBeOnTheScreen();
    expect(rentRow()).toBeNull();

    await press('Reintentar');

    expect(await screen.findByRole('button', { name: /^Arriendo, / })).toBeOnTheScreen();
    expect(api.obligations).toHaveBeenCalledTimes(2);
    expect(api.summary).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['resumen', 'summary', new ApiError(400, 'period inválido'), SUMMARY_FAILED],
    ['resumen', 'summary', new ApiError(500, 'Internal server error'), SUMMARY_FAILED],
    ['gastos fijos', 'obligations', new ApiError(400, 'period inválido'), OBLIGATIONS_FAILED],
    ['gastos fijos', 'obligations', new ApiError(500, 'Internal server error'), OBLIGATIONS_FAILED],
    ['resumen', 'summary', new NetworkError(), NETWORK],
    ['gastos fijos', 'obligations', new NetworkError(), NETWORK],
  ] as const)(
    'CA-RF42-F07 el fallo de %s (%s, %s) se explica con el texto de la app',
    async (_what, source, failure, message) => {
      api[source].mockRejectedValue(failure);
      await show();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByText(failure.message)).toBeNull();
    },
  );

  it('CA-RF42-F07 con un 401 no muestra un aviso propio', async () => {
    api.summary.mockRejectedValue(new ApiError(401, 'Sesión inválida'));
    api.obligations.mockRejectedValue(new ApiError(401, 'Sesión inválida'));
    await show();

    await waitFor(() => expect(api.obligations).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Sesión inválida')).toBeNull();
  });

  it('CA-RF42-F08 un mes sin nada muestra el vacío de cada sección y sus acciones', async () => {
    api.summary.mockResolvedValue(EMPTY_SUMMARY);
    api.obligations.mockResolvedValue([]);
    await show();

    expect(await screen.findByText(NO_OBLIGATIONS)).toBeOnTheScreen();
    expect(await screen.findByText(NO_CATEGORIES)).toBeOnTheScreen();
    expect(inOrder(['Te falta pagar', '$ 0'])).toEqual(['Te falta pagar', '$ 0']);
    expect(screen.getByText(NOTHING_PENDING)).toBeOnTheScreen();
    expect(screen.getByText(ADD)).toBeOnTheScreen();
    expect(screen.getByText(new RegExp(EDIT_LIMITS))).toBeOnTheScreen();
  });

  it('CA-RF42-F08 sin gastos fijos pero con categorías solo ve el vacío de gastos fijos', async () => {
    api.obligations.mockResolvedValue([]);
    await show();

    expect(await screen.findByText(NO_OBLIGATIONS)).toBeOnTheScreen();
    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(screen.queryByText(NO_CATEGORIES)).toBeNull();
    expect(screen.queryByText(NOTHING_PENDING)).toBeNull();
  });

  it('CA-RF42-F08 con gastos fijos y sin categorías solo ve el vacío de categorías', async () => {
    withCategories();
    await show();

    expect(await screen.findByText(NO_CATEGORIES)).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Arriendo, / })).toBeOnTheScreen();
    expect(screen.queryByText(NO_OBLIGATIONS)).toBeNull();
  });

  it.each([
    [0.4, true],
    [0.5, false],
  ])(
    'CA-RF42-F08 con %s pendiente el aviso de "nada pendiente" depende del total redondeado',
    async (total, visible) => {
      withSummary({ pending: { obligations: total, cards: 0, total, byCard: [] } });
      await loaded();

      expect(screen.queryByText(NOTHING_PENDING) !== null).toBe(visible);
    },
  );

  it('CA-RF42-F09 al volver a la pantalla pide de nuevo el mes que estaba viendo', async () => {
    await loaded();
    await press('Mes anterior');
    await waitFor(() => expect(api.obligations).toHaveBeenLastCalledWith('2026-11'));
    api.summary.mockClear();
    api.obligations.mockClear();

    await returnOnFocus();

    expect(api.summary).toHaveBeenCalledWith('2026-11');
    expect(api.obligations).toHaveBeenCalledWith('2026-11');
  });

  it('CA-RF42-F18 una respuesta anterior a un guardado no reemplaza los datos nuevos', async () => {
    await loaded();
    const oldSummary = pending<BudgetSummary>();
    const oldList = pending<FixedObligation[]>();
    api.summary.mockReturnValueOnce(oldSummary.promise);
    api.obligations.mockReturnValueOnce(oldList.promise);
    await returnOnFocus();
    api.summary.mockResolvedValue({ ...SUMMARY, pending: { ...SUMMARY.pending, total: 359802 } });
    api.obligations.mockResolvedValue([
      ...OBLIGATIONS,
      obligation({ id: 'ob-net', description: 'Internet', budgetedAmount: 80000 }),
    ]);

    await addExpense();
    expect(await screen.findByRole('button', { name: /^Internet, / })).toBeOnTheScreen();
    await act(async () => {
      oldSummary.resolvePromise(SUMMARY);
      oldList.resolvePromise(OBLIGATIONS);
    });

    expect(screen.getByRole('button', { name: /^Internet, / })).toBeOnTheScreen();
    expect(screen.getByText('$ 359.802')).toBeOnTheScreen();
    expect(screen.queryByText('$ 279.802')).toBeNull();
  });

  it('CA-RF42-F18 si la recarga tras guardar falla, cada sección muestra su aviso y no las cifras anteriores', async () => {
    await loaded();
    api.summary.mockRejectedValueOnce(new ApiError(500, 'x'));
    api.obligations.mockRejectedValueOnce(new ApiError(500, 'x'));

    await addExpense();

    expect(await screen.findByText(SUMMARY_FAILED)).toBeOnTheScreen();
    expect(screen.getByText(OBLIGATIONS_FAILED)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Reintentar' })).toHaveLength(2);
    expect(screen.queryByText('$ 279.802')).toBeNull();
    expect(rentRow()).toBeNull();
  });
});

describe('Presupuesto: pendiente por pagar', () => {
  it('CA-RF41-F01 arriba ve el total y de qué se compone, redondeado al peso', async () => {
    await loaded();

    const block = [
      'Te falta pagar',
      '$ 279.802',
      'Gastos fijos sin pagar',
      '$ 180.000',
      'Tarjetas (estimado)',
      '$ 99.802',
      'Visa',
      '$ 99.802',
    ];
    expect(inOrder(block)).toEqual(block);
    expect(inOrder(['Te falta pagar', 'Por categoría'])).toEqual([
      'Te falta pagar',
      'Por categoría',
    ]);
    expect(screen.queryByText(/\d,\d/)).toBeNull();
    expect(screen.queryByText(/149\.802|\$ 50\.000/)).toBeNull();
  });

  it('CA-RF41-F02 el total es el que manda el backend, sin sumar', async () => {
    withSummary({ pending: { obligations: 100, cards: 200, total: 999, byCard: [] } });
    await loaded();

    expect(inOrder(['Te falta pagar', '$ 999'])).toEqual(['Te falta pagar', '$ 999']);
    expect(screen.queryByText('$ 300')).toBeNull();
  });

  it('CA-RF41-F03 una tarjeta sin nada pendiente dice "Al día", en el orden del backend', async () => {
    const card = (cardId: string, name: string, pendingAmount: number) => ({
      cardId,
      name,
      estimated: 1000,
      paid: 1000,
      pending: pendingAmount,
    });
    withSummary({
      pending: {
        obligations: 0,
        cards: 0.4,
        total: 0.4,
        byCard: [card('card-visa', 'Visa', 0), card('card-amex', 'Amex', 0.4)],
      },
    });
    await loaded();

    expect(inOrder(['Visa', 'Al día', 'Amex', 'Al día'])).toEqual([
      'Visa',
      'Al día',
      'Amex',
      'Al día',
    ]);
  });

  it('CA-RF41-F03 sin tarjetas con movimientos ve "Tarjetas (estimado)" en cero y ninguna fila', async () => {
    withSummary({ pending: { obligations: 180000, cards: 0, total: 180000, byCard: [] } });
    await loaded();

    expect(inOrder(['Tarjetas (estimado)', '$ 0'])).toEqual(['Tarjetas (estimado)', '$ 0']);
    expect(screen.queryByText('Visa')).toBeNull();
    expect(screen.queryByText('Al día')).toBeNull();
  });
});

describe('Presupuesto: por categoría', () => {
  it('CA-RF42-F10 una fila por categoría con lo gastado y el límite, en el orden del backend', async () => {
    await loaded();

    const rows = [
      'Por categoría',
      'Alimentación',
      '$ 620.000 / $ 600.000',
      'Hogar',
      '$ 900.000 / $ 900.000',
      'Servicios',
      '$ 0 / $ 180.000',
      'Tecnología',
      '$ 80.000',
      'Transporte',
      '$ 180.000 / $ 250.000',
    ];
    expect(inOrder(rows)).toEqual(rows);
  });

  it('CA-RF42-F10 si el backend manda las categorías sin orden alfabético, se ven en ese mismo orden', async () => {
    withCategories(
      row('c-transport', 'Transporte', 'TRANSPORT', [250000, 180000, -70000, 180000, 72]),
      row('c-food', 'Alimentación', 'FOOD', [600000, 620000, 20000, 620000, 103.33]),
      row('c-home', 'Hogar', 'HOME', [900000, 900000, 0, 900000, 100]),
    );
    await show();
    await screen.findByText('Transporte');

    const order = ['Transporte', 'Alimentación', 'Hogar'];
    expect(inOrder(order)).toEqual(order);
  });

  it('CA-RF42-F11 la barra anuncia el porcentaje que manda el backend aunque no coincida con las cifras', async () => {
    withCategories(row('c-food', 'Alimentación', 'FOOD', [100, 80, -20, 80, 50]));
    await show();
    await screen.findByText('Alimentación');

    const [bar] = screen.getAllByRole('progressbar');
    expect(bar.props.accessibilityValue?.now ?? bar.props['aria-valuenow']).toBe(50);
  });

  it('CA-RF42-F11 las barras usan el porcentaje del backend, sin pasar de 100, y sin porcentaje no hay barra', async () => {
    await loaded();

    const bars = screen.getAllByRole('progressbar');
    expect(
      bars.map((bar) =>
        Math.round(bar.props.accessibilityValue?.now ?? bar.props['aria-valuenow']),
      ),
    ).toEqual([100, 100, 0, 72]);
    expect(screen.getAllByText('Sin límite')).toHaveLength(1);
    expect(inOrder(['Tecnología', 'Sin límite', 'Transporte'])).toEqual([
      'Tecnología',
      'Sin límite',
      'Transporte',
    ]);
  });

  it('CA-RF42-F12 pasarse del límite se dice con palabras, solo en la categoría pasada', async () => {
    await loaded();

    expect(screen.getAllByText(/Te pasaste/)).toHaveLength(1);
    expect(inOrder(['Alimentación', 'Te pasaste por $ 20.000', 'Hogar'])).toEqual([
      'Alimentación',
      'Te pasaste por $ 20.000',
      'Hogar',
    ]);
  });

  it.each([
    [0, null],
    [0.4, null],
    [-10, null],
    [0.5, 'Te pasaste por $ 1'],
  ])('CA-RF42-F12 con una diferencia de %s', async (difference, notice) => {
    withCategories(
      row('c-food', 'Alimentación', 'FOOD', [100, 100 + difference, difference, 100, 100]),
    );
    await loaded();

    if (notice) expect(screen.getByText(notice)).toBeOnTheScreen();
    else expect(screen.queryByText(/Te pasaste/)).toBeNull();
  });

  it('CA-RF42-F13 lo proyectado aparece solo en la fila donde difiere de lo gastado', async () => {
    await loaded();

    expect(screen.getAllByText(/^Proyectado: /)).toHaveLength(1);
    expect(inOrder(['Servicios', 'Proyectado: $ 180.000', 'Tecnología'])).toEqual([
      'Servicios',
      'Proyectado: $ 180.000',
      'Tecnología',
    ]);
  });

  it('CA-RF42-F13 si al redondear proyectado y gastado son iguales no lo repite', async () => {
    withCategories(row('c-food', 'Alimentación', 'FOOD', [500, 100, -400, 100.4, 20]));
    await loaded();

    expect(screen.queryByText(/^Proyectado: /)).toBeNull();
  });

  it('CA-RF42-F14 los totales son los del backend, sin diferencia ni porcentaje total', async () => {
    withSummary({ totals: { budgeted: 1111, actual: 2222, projected: 3333 } });
    await loaded();

    for (const [label, value] of [
      ['Presupuestado', '$ 1.111'],
      ['Gastado', '$ 2.222'],
      ['Proyectado', '$ 3.333'],
    ]) {
      expect(inOrder([label, value])).toEqual([label, value]);
    }
    expect(screen.queryByText(/Diferencia/i)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('CA-RF42-F15 el gasto sin categoría se llama "Sin categoría"', async () => {
    withCategories(row(null, 'Sin categoría', null, [null, 5000, null, 5000, null]));
    await show();

    expect(await screen.findByText('Sin categoría')).toBeOnTheScreen();
  });

  it('CA-RF42-F15 el lector de pantalla lee cada fila como una frase', async () => {
    await loaded();

    expect(
      screen.getByLabelText(
        'Alimentación, gastado $ 620.000 de $ 600.000, Te pasaste por $ 20.000',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Tecnología, gastado $ 80.000, Sin límite')).toBeOnTheScreen();
  });

  it('CA-RF39-F01 "Editar límites por categoría" lleva a los límites del mes que se ve', async () => {
    await loaded();
    await press('Mes anterior');
    await waitFor(() => expect(api.summary).toHaveBeenLastCalledWith('2026-11'));

    await fireEvent.press(await screen.findByText(new RegExp(EDIT_LIMITS)));

    expect(router.push).toHaveBeenCalledTimes(1);
    const destination = JSON.stringify(router.push.mock.calls[0][0]);
    expect(destination).toContain('/budget-limits');
    expect(destination).toContain('2026-11');
  });
});
