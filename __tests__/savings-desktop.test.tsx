import SavingsGoalScreen from '@/app/savings-goal';
import { ApiError } from '@/lib/api/client';
import { getRecommendations } from '@/lib/api/recommendations';
import {
  createGoal,
  deleteGoal,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  type SavingsGoal,
  type SavingsProgress,
} from '@/lib/api/savings';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { ADD_LABEL, LOAD_FAILED, SHEET_TITLE } from './helpers/recurring-texts';
import {
  api,
  inOrder,
  isOn,
  listSwitch,
  modals,
  press,
  resetApi,
  useClock,
} from './helpers/recurring';

// Escritorio de «Meta de ahorro»: dos columnas con los ingresos recurrentes y la meta del mes
// (criteria/04-ahorro-escritorio.md, CA-RNF05-107 a 115, issue #118). El backend se simula en el borde de los
// adaptadores, como en savings-goal-screen.test.tsx y recurring-incomes-list.test.tsx; el ancho de la ventana se
// cambia con `Dimensions`. Hoy es el 17 de septiembre de 2026. No se prueban medidas ni colores.
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/savings', () => ({
  getMonthGoal: jest.fn(),
  getSavingsProgress: jest.fn(),
  createGoal: jest.fn(),
  updateGoal: jest.fn(),
  deleteGoal: jest.fn(),
  getCumulativeSavings: jest.fn(),
  saveActualSavings: jest.fn(),
}));
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));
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

const AT = '2026-09-01T10:00:00.000Z';
const GOAL: SavingsGoal = {
  id: 'm1',
  period: '2026-09',
  goalType: 'FIXED_AMOUNT',
  targetValue: 1500000,
  actualSavings: 0,
  createdAt: AT,
  updatedAt: AT,
};
const PROGRESS: SavingsProgress = {
  period: '2026-09',
  ownIncome: 4500000,
  expenses: 3250000,
  monthSavings: 1250000,
  goal: { id: 'm1', goalType: 'FIXED_AMOUNT', targetValue: 1500000, goalAmount: 1500000 },
  available: -250000,
  progressPercentage: 83.3333,
};
const RECOMMENDATION = 'Para llegar a tu meta de ahorro aún te hacen falta $ 250.000.';
const INTRO = /Se agregan automáticamente cada mes hasta que los desactives\./;
const PANEL_TITLE = 'Ingresos recurrentes';
const GOAL_TITLE = 'Tu meta este mes';
const PROGRESS_FAILED =
  'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.';

const goalMock = jest.mocked(getMonthGoal);
const progressMock = jest.mocked(getSavingsProgress);
const createGoalMock = jest.mocked(createGoal);
const deleteGoalMock = jest.mocked(deleteGoal);

const descriptionField = () => screen.getByPlaceholderText('Ej: Salario');
const panelTitle = () => screen.queryByText(SHEET_TITLE);

async function show(goal: SavingsGoal | null = GOAL, withIncomes = true) {
  goalMock.mockResolvedValue(goal);
  await render(<SavingsGoalScreen />);
  await screen.findByRole('button', { name: 'Guardar meta' });
  if (withIncomes) await screen.findByRole('button', { name: /^Salario, / });
}
async function openNew() {
  await show();
  await press(ADD_LABEL);
  await screen.findByText(SHEET_TITLE);
  // En escritorio el formulario es un panel, no una ventana modal (D3)
  expect(modals()).toBe(0);
}

beforeEach(() => {
  setWidth(DESKTOP);
  useClock(2026, 8, 17);
  resetApi();
  [goalMock, progressMock, createGoalMock, deleteGoalMock].forEach((mock) => mock.mockReset());
  goalMock.mockResolvedValue(GOAL);
  progressMock.mockResolvedValue(PROGRESS);
  jest
    .mocked(getCumulativeSavings)
    .mockReset()
    .mockResolvedValue({
      total: 0,
      months: [{ period: '2026-09', actualSavings: 0, cumulative: 0 }],
    });
  jest
    .mocked(getRecommendations)
    .mockReset()
    .mockResolvedValue({
      period: '2026-09',
      recommendations: [{ code: 'GOAL_AT_RISK', message: RECOMMENDATION, data: {} }],
    } as never);
});
afterEach(() => jest.useRealTimers());
afterAll(() => setWidth(MOBILE));

describe('Meta de ahorro en escritorio: la pantalla', () => {
  it('CA-RNF05-107 se ven los ingresos recurrentes a la izquierda, la meta del mes a la derecha y el ahorro anotado debajo', async () => {
    await show();

    const expected = [
      'Meta de ahorro',
      PANEL_TITLE,
      'Salario',
      '$ 3.500.000',
      'Arriendo de local',
      'Clases particulares',
      ADD_LABEL,
      GOAL_TITLE,
      'Septiembre 2026',
      'Ahorro de este mes',
      '$ 1.250.000',
      '83%',
      'Te faltan $ 250.000 para tu meta',
      'Meta mensual',
      'Guardar meta',
      'Quitar meta',
      'Ahorro que has anotado',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getAllByText(PANEL_TITLE)).toHaveLength(1);
    expect(screen.getByText(INTRO)).toBeOnTheScreen();
    const recommendations = ['Tu meta este mes', 'Recomendaciones para tu ahorro', RECOMMENDATION];
    expect(inOrder([...recommendations, 'Ahorro que has anotado'])).toEqual([
      ...recommendations,
      'Ahorro que has anotado',
    ]);
    expect(modals()).toBe(0);
    expect(panelTitle()).toBeNull();
  });

  it('CA-RNF05-108 cada ingreso recurrente trae su interruptor y su estado, en el orden del backend', async () => {
    await show();

    expect(screen.getAllByRole('switch')).toHaveLength(3);
    expect(isOn(listSwitch('Salario'))).toBe(true);
    expect(isOn(listSwitch('Clases particulares'))).toBe(false);
    expect(screen.getAllByText('Desactivado')).toHaveLength(1);
    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-109 desactivar un ingreso desde el panel lo envía como en «Ingresos recurrentes»', async () => {
    await show();

    await fireEvent(listSwitch('Salario'), 'valueChange', false);

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-110 la meta se guarda y se quita como hoy; el diálogo de quitar sigue siendo modal', async () => {
    await show(null, false);
    createGoalMock.mockResolvedValue(GOAL);
    expect(screen.queryByRole('button', { name: 'Quitar meta' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '150000000');

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar meta' }));

    await waitFor(() => expect(createGoalMock).toHaveBeenCalledTimes(1));
    expect(createGoalMock.mock.calls[0][0]).toEqual({
      goalType: 'FIXED_AMOUNT',
      targetValue: 1500000,
      period: '2026-09',
    });
    expect(await screen.findByText('Meta guardada.')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar meta' }));
    expect(await screen.findByText('¿Quitar tu meta de ahorro?')).toBeOnTheScreen();
    expect(modals()).toBe(1);
  });
});

describe('Meta de ahorro en escritorio: formulario del ingreso recurrente como panel lateral', () => {
  it('CA-RNF05-111 tocar un ingreso abre el panel con sus datos, sin ventana modal y con la pantalla a la vista', async () => {
    await show();

    await press(/^Salario, /);

    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(descriptionField()).toHaveDisplayValue('Salario');
    expect(screen.getByRole('button', { name: 'Guardar ingreso recurrente' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    expect(screen.getByText(GOAL_TITLE)).toBeOnTheScreen();
  });

  it('CA-RNF05-112 «+ Agregar ingreso recurrente» abre el panel vacío y «Cerrar» lo oculta sin guardar', async () => {
    await openNew();

    expect(descriptionField()).toHaveDisplayValue('');
    expect(screen.queryByText('Eliminar ingreso recurrente')).toBeNull();
    await fireEvent.changeText(descriptionField(), 'Algo');

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    await waitFor(() => expect(panelTitle()).toBeNull());
    [api.create, api.update, api.remove].forEach((write) => expect(write).not.toHaveBeenCalled());
    await press(ADD_LABEL);
    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(descriptionField()).toHaveDisplayValue('');
  });

  it('CA-RNF05-113 guardar un cambio lo envía como hoy, cierra el panel y vuelve a pedir la lista', async () => {
    await show();
    await press(/^Salario, /);
    await screen.findByText(SHEET_TITLE);
    await fireEvent.changeText(descriptionField(), 'Sueldo');
    api.list.mockClear();

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar ingreso recurrente' }));

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { description: 'Sueldo' });
    await waitFor(() => expect(panelTitle()).toBeNull());
    await waitFor(() => expect(api.list).toHaveBeenCalled());
    expect(modals()).toBe(0);
  });
});

describe('Meta de ahorro en escritorio: estados, cada fuente por separado', () => {
  it('CA-RNF05-114 sin ingresos recurrentes queda el botón de agregar y la meta se ve igual', async () => {
    api.list.mockResolvedValue([]);
    goalMock.mockResolvedValue(GOAL);
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(/Todavía no tienes ingresos recurrentes/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ADD_LABEL })).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('CA-RNF05-114 mientras cargan los ingresos recurrentes se ve su indicador y lo demás ya está a la vista', async () => {
    api.list.mockReturnValue(new Promise(() => {}));
    await render(<SavingsGoalScreen />);

    expect(screen.getByLabelText('Cargando tus ingresos recurrentes')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.queryByText(ADD_LABEL)).toBeNull();
  });

  it('CA-RNF05-114 si fallan los ingresos recurrentes avisa con «Reintentar» y la meta sigue a la vista', async () => {
    api.list.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(LOAD_FAILED)).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.getByText('83%')).toBeOnTheScreen();
    api.list.mockClear();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Reintentar' }).slice(-1)[0]);

    expect(await screen.findByRole('button', { name: /^Salario, / })).toBeOnTheScreen();
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(LOAD_FAILED)).toBeNull();
  });

  it('CA-RNF05-114 si falla el progreso se ven los ingresos recurrentes y su reintento pide solo el progreso', async () => {
    progressMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show(GOAL, false);

    expect(await screen.findByText(PROGRESS_FAILED)).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Salario, / })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar progreso de ahorro' }));

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(progressMock).toHaveBeenCalledTimes(2);
    expect(api.list).toHaveBeenCalledTimes(1);
  });
});

describe('Meta de ahorro en móvil: no cambia', () => {
  it('CA-RNF05-115 en móvil la pantalla es la de hoy: sin ingresos recurrentes ni «Tu meta este mes»', async () => {
    setWidth(MOBILE);
    goalMock.mockResolvedValue(GOAL);
    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    const expected = ['Meta de ahorro', 'Septiembre 2026', 'Ahorro de este mes', 'Guardar meta'];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.queryByText(PANEL_TITLE)).toBeNull();
    expect(screen.queryByText(GOAL_TITLE)).toBeNull();
    expect(screen.queryByText(ADD_LABEL)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
  });
});
