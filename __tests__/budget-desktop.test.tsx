import Budget from '@/app/budget';
import { ApiError } from '@/lib/api/client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { category, CATEGORIES } from './helpers/budget-data';
import { api, inOrder, modals, press, resetApi, useDecemberClock, writes } from './helpers/budget';
import { UUID } from './helpers/cards';
import { router } from './helpers/router-mock';
import { shownAmount } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Escritorio de «Presupuesto»: dos paneles y formulario lateral (criteria/07-presupuesto-escritorio.md,
// CA-RNF05-98 a 106, issue #116). El backend se simula en el borde de los adaptadores, como en budget-screen.test.tsx;
// el ancho de la ventana se cambia con `Dimensions`. No se prueban medidas ni colores.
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

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const ADD = '+ Agregar gasto fijo';
const SUMMARY_FAILED = 'No pudimos cargar tu presupuesto. Inténtalo de nuevo en unos minutos.';
const OBLIGATIONS_FAILED =
  'No pudimos cargar tus gastos fijos. Inténtalo de nuevo en unos minutos.';
const SAVE_FAILED = 'No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.';

const rentRow = () => screen.queryByRole('button', { name: /^Arriendo, / });
const panelTitle = () => screen.queryByText('Gasto fijo');
const nameField = () => screen.getByPlaceholderText('Ej: Arriendo');
const amountField = () => screen.getByPlaceholderText('$ 0,00');

async function show() {
  await render(<Budget />);
}
async function loaded() {
  await show();
  await screen.findByText('Alimentación');
  await screen.findByRole('button', { name: /^Arriendo, / });
}
async function openNew() {
  await loaded();
  await press(ADD);
  await screen.findByText('Gasto fijo');
  // En escritorio el formulario es un panel, no una ventana modal (D4)
  expect(modals()).toBe(0);
}
async function fill() {
  await fireEvent.changeText(nameField(), 'Internet');
  await fireEvent.press(screen.getByText('Elegir categoría'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Servicios' }));
  await fireEvent.changeText(amountField(), '8000000');
}

beforeEach(() => {
  setWidth(DESKTOP);
  useDecemberClock();
  resetApi();
  api.categories.mockResolvedValue([...CATEGORIES, category('c-home', 'Hogar', 'HOME')]);
});
afterEach(() => jest.useRealTimers());
afterAll(() => setWidth(MOBILE));

describe('Presupuesto en escritorio: la pantalla', () => {
  it('CA-RNF05-98 se ve la cabecera con el mes y los paneles de gastos fijos y de gastos variables, sin ventana modal', async () => {
    await loaded();

    const expected = [
      'Presupuesto',
      'diciembre 2026',
      'Gastos fijos',
      'Te falta pagar',
      'Arriendo',
      'Pagado',
      '$ 900.000',
      'Energía',
      'Estimado · pendiente',
      '$ 120.000',
      'Agua',
      'Estimado · pendiente',
      '$ 60.000',
      ADD,
      'Gastos variables',
      'Alimentación',
      '$ 620.000 / $ 600.000',
      'Transporte',
      'Editar límites por categoría →',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(panelTitle()).toBeNull();
  });

  it('CA-RNF05-99 "Mes anterior" en la cabecera cambia el mes y pide ese mes', async () => {
    await loaded();

    await press('Mes anterior');

    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    await waitFor(() => expect(api.summary).toHaveBeenLastCalledWith('2026-11'));
    expect(api.obligations).toHaveBeenLastCalledWith('2026-11');
  });

  it('CA-RNF05-100 "Editar límites por categoría" lleva a los límites del mes que se ve', async () => {
    await loaded();
    await press('Mes anterior');
    await waitFor(() => expect(api.summary).toHaveBeenLastCalledWith('2026-11'));
    await screen.findByText('Alimentación');

    await press(/Editar límites por categoría/);

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/budget-limits',
      params: { month: '2026-11' },
    });
  });
});

describe('Presupuesto en escritorio: formulario del gasto fijo como panel lateral', () => {
  it('CA-RNF05-101 tocar un gasto fijo abre el panel con sus datos, sin ventana modal y con la lista a la vista', async () => {
    await loaded();

    await press(/^Energía, /);

    expect(await screen.findByText('Gasto fijo')).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(nameField()).toHaveDisplayValue('Energía');
    expect(shownAmount(amountField())).toMatch(/120/);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Quitar de este mes' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    expect(rentRow()).toBeOnTheScreen();
  });

  it('CA-RNF05-102 "+ Agregar gasto fijo" abre el panel vacío y "Cerrar" lo oculta sin guardar', async () => {
    await openNew();

    expect(nameField()).toHaveDisplayValue('');
    expect(amountField()).toHaveDisplayValue('');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Quitar de este mes' })).toBeNull();
    await fireEvent.changeText(nameField(), 'Internet');

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    await waitFor(() => expect(panelTitle()).toBeNull());
    writes().forEach((write) => expect(write).not.toHaveBeenCalled());
    await press(ADD);
    expect(await screen.findByText('Gasto fijo')).toBeOnTheScreen();
    expect(nameField()).toHaveDisplayValue('');
  });

  it('CA-RNF05-103 guardar un gasto nuevo lo envía con clave, cierra el panel y vuelve a pedir la lista y el resumen', async () => {
    await loaded();
    await press('Mes anterior');
    await waitFor(() => expect(api.obligations).toHaveBeenLastCalledWith('2026-11'));
    await press(ADD);
    await screen.findByText('Gasto fijo');
    await fill();
    expect(modals()).toBe(0);
    api.obligations.mockClear();
    api.summary.mockClear();

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(api.create).toHaveBeenCalledWith(
      { categoryId: 'c-serv', period: '2026-11', description: 'Internet', budgetedAmount: 80000 },
      expect.stringMatching(UUID),
    );
    await waitFor(() => expect(panelTitle()).toBeNull());
    await waitFor(() => expect(api.obligations).toHaveBeenCalledWith('2026-11'));
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2026-11'));
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-104 si guardar falla avisa y el panel sigue abierto con lo escrito', async () => {
    api.create.mockRejectedValue(new ApiError(500, 'x'));
    await openNew();
    await fill();

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));

    await expectInWindow(SAVE_FAILED);
    expect(panelTitle()).toBeOnTheScreen();
    expect(nameField()).toHaveDisplayValue('Internet');
    expect(modals()).toBe(0);
  });
});

describe('Presupuesto en escritorio: estados', () => {
  it('CA-RNF05-105 mientras carga se ven el título, el mes y los indicadores, sin cifras ni botón de agregar', async () => {
    api.summary.mockReturnValue(new Promise(() => {}));
    api.obligations.mockReturnValue(new Promise(() => {}));

    await show();

    expect(screen.getByText('Presupuesto')).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tu presupuesto')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tus gastos fijos')).toBeOnTheScreen();
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(screen.queryByText(ADD)).toBeNull();
    expect(panelTitle()).toBeNull();
  });

  it('CA-RNF05-105 sin gastos fijos no hay filas y queda el botón de agregar, con el resumen a la vista', async () => {
    api.obligations.mockResolvedValue([]);
    await show();

    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: ADD })).toBeOnTheScreen();
    expect(rentRow()).toBeNull();
    expect(screen.queryByRole('button', { name: /^Energía, / })).toBeNull();
    expect(screen.getByText('Te falta pagar')).toBeOnTheScreen();
  });

  it('CA-RNF05-105 si falla el resumen se ven los gastos fijos y "Reintentar" pide solo el resumen', async () => {
    api.summary.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(SUMMARY_FAILED);
    expect(await screen.findByRole('button', { name: /^Arriendo, / })).toBeOnTheScreen();
    expect(screen.queryByText('Te falta pagar')).toBeNull();

    await press('Reintentar');

    expect(await screen.findByText('Te falta pagar')).toBeOnTheScreen();
    expect(api.summary).toHaveBeenCalledTimes(2);
    expect(api.obligations).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-105 si fallan los gastos fijos se ve el resumen y "Reintentar" pide solo los gastos fijos', async () => {
    api.obligations.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(OBLIGATIONS_FAILED);
    expect(await screen.findByText('Te falta pagar')).toBeOnTheScreen();
    expect(rentRow()).toBeNull();

    await press('Reintentar');

    expect(await screen.findByRole('button', { name: /^Arriendo, / })).toBeOnTheScreen();
    expect(api.obligations).toHaveBeenCalledTimes(2);
    expect(api.summary).toHaveBeenCalledTimes(1);
  });
});

describe('Presupuesto en móvil: no cambia', () => {
  it.each([
    ['"+ Agregar gasto fijo"', () => press(ADD)],
    ['una fila de gasto fijo', () => press(/^Energía, /)],
  ])('CA-RNF05-106 en móvil %s abre la hoja modal "Gasto fijo"', async (_case, open) => {
    setWidth(MOBILE);
    await loaded();

    await open();

    expect(await screen.findByText('Gasto fijo')).toBeOnTheScreen();
    expect(modals()).toBe(1);
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull();
  });

  it('CA-RNF05-106 en móvil "Por categoría" va después de los gastos fijos y no hay "Gastos variables"', async () => {
    setWidth(MOBILE);
    await loaded();

    const expected = ['Gastos fijos', ADD, 'Por categoría', 'Alimentación'];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.queryByText('Gastos variables')).toBeNull();
  });
});
