import RecurringIncomes from '@/app/recurring-incomes';
import { ApiError } from '@/lib/api/client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { UUID } from './helpers/cards';
import { ADD_LABEL, SHEET_TITLE, TODAY_TITLE } from './helpers/recurring-texts';
import { api, flip, listSwitch, modals, press, resetApi, useDecember18 } from './helpers/recurring';
import { expectInWindow } from './helpers/feedback';

// Escritorio de «Ingresos recurrentes» (la ruta se conserva): la lista y el formulario como panel lateral
// (criteria/04-ahorro-escritorio.md, CA-RNF05-116 a 118, issue #118). El backend se simula en el borde de los
// adaptadores, como en recurring-incomes-list.test.tsx; el ancho de la ventana se cambia con `Dimensions`.
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const SAVE_FAILED =
  'No pudimos guardar tu ingreso recurrente. Revisa los datos e inténtalo de nuevo.';
const panelTitle = () => screen.queryByText(SHEET_TITLE);
const description = () => screen.getByPlaceholderText('Ej: Salario');
const save = () => screen.getByRole('button', { name: 'Guardar ingreso recurrente' });

async function show() {
  await render(<RecurringIncomes />);
  await screen.findByRole('button', { name: /^Salario, / });
}
async function openNew() {
  await show();
  await press(ADD_LABEL);
  await screen.findByText(SHEET_TITLE);
  // En escritorio el formulario es un panel, no una ventana modal (D3)
  expect(modals()).toBe(0);
}
async function pick(current: string, name: string) {
  await fireEvent.press(screen.getByText(current));
  await fireEvent.press(await screen.findByRole('button', { name }));
}
async function fill() {
  await fireEvent.changeText(description(), 'Salario');
  await pick('Elegir categoría', 'Salario');
  await pick('Elegir método', 'Transferencia');
  await fireEvent.changeText(screen.getByPlaceholderText('$ 0,00'), '350000000');
  await fireEvent.changeText(screen.getByPlaceholderText('Ej: 30'), '15');
}

beforeEach(() => {
  setWidth(DESKTOP);
  useDecember18();
  resetApi();
});
afterEach(() => jest.useRealTimers());
afterAll(() => setWidth(MOBILE));

describe('Ingresos recurrentes en escritorio', () => {
  it('CA-RNF05-116 tocar un ingreso o «+ Agregar» abre el panel lateral, sin ventana modal, y «Cerrar» lo oculta sin guardar', async () => {
    await show();

    await press(/^Salario, /);

    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(description()).toHaveDisplayValue('Salario');
    expect(screen.getByRole('button', { name: 'Eliminar ingreso recurrente' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Arriendo de local, / })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(panelTitle()).toBeNull());

    await press(ADD_LABEL);

    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(description()).toHaveDisplayValue('');
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(panelTitle()).toBeNull());
    [api.create, api.update, api.remove].forEach((write) => expect(write).not.toHaveBeenCalled());
  });

  it('CA-RNF05-117 guardar un ingreso nuevo envía lo mismo que hoy, cierra el panel y vuelve a pedir la lista', async () => {
    await openNew();
    await fill();
    api.list.mockClear();

    await fireEvent.press(save());

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(api.create).toHaveBeenCalledWith(
      {
        categoryId: 'c-salary',
        description: 'Salario',
        amount: 3500000,
        dayOfMonth: 15,
        paymentMethod: 'TRANSFER',
      },
      expect.stringMatching(UUID),
    );
    await waitFor(() => expect(panelTitle()).toBeNull());
    await waitFor(() => expect(api.list).toHaveBeenCalled());
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-117 si guardar falla avisa y el panel sigue abierto con lo escrito', async () => {
    api.create.mockRejectedValue(new ApiError(500, 'x'));
    await openNew();
    await fill();

    await fireEvent.press(save());

    await expectInWindow(SAVE_FAILED);
    expect(panelTitle()).toBeOnTheScreen();
    expect(description()).toHaveDisplayValue('Salario');
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-118 el aviso de «hoy» al reactivar un ingreso sigue siendo una ventana modal', async () => {
    await show();

    await flip(() => listSwitch('Clases particulares'));

    expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(modals()).toBe(1);
  });
});

describe('Ingresos recurrentes en móvil: no cambia', () => {
  it('CA-RNF05-118 en móvil el formulario sigue siendo una hoja modal con «Volver»', async () => {
    setWidth(MOBILE);
    await show();

    await press(ADD_LABEL);

    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(modals()).toBe(1);
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull();
  });
});
