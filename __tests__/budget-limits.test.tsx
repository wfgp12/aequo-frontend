import BudgetLimits from '@/app/budget-limits';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { Budget } from '@/lib/api/budgets';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BUDGETS, CATEGORIES } from './helpers/budget-data';
import {
  amountField,
  api,
  closeSheets,
  indicators,
  inOrder,
  modals,
  press,
  resetApi,
  sheetButton,
  tryToLeave,
  useDecemberClock,
  writeAmount,
} from './helpers/budget';
import { gestureBack, NETWORK, pending, theSheet } from './helpers/cards';
import { withCode } from './helpers/errors';
import { setRouteParams } from './helpers/router-mock';
import { expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Pantalla "Límites por categoría" (criteria/07-budgets.md, RF-39).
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

const LOAD_FAILED = 'No pudimos cargar tus límites. Inténtalo de nuevo en unos minutos.';
const SAVE_FAILED = 'No pudimos guardar el límite. Revisa el valor e inténtalo de nuevo.';
const DELETE_FAILED = 'No pudimos quitar el límite. Inténtalo de nuevo en unos minutos.';
const DELETE_DETAIL = 'Alimentación quedará sin límite en diciembre 2026. Tus gastos no se borran.';

async function show(params: Record<string, string | undefined> = { month: '2026-12' }) {
  setRouteParams(params);
  await render(<BudgetLimits />);
}
async function openLimit(name: string) {
  await show();
  await fireEvent.press(await screen.findByText(name));
  await screen.findByText(`Límite de ${name}`);
}
/** La hoja de "Servicios" (sin límite) con 200000 escritos. */
async function newLimit() {
  await openLimit('Servicios');
  await writeAmount('200000');
}
const save = () => sheetButton('Guardar');
async function openDelete() {
  await openLimit('Alimentación');
  await fireEvent.press(sheetButton('Quitar límite'));
  await screen.findByText('¿Quitar este límite?');
}

beforeEach(() => {
  useDecemberClock();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Límites por categoría: la lista', () => {
  it('CA-RF39-F02 muestra cada categoría de egresos con su límite del mes o "Sin límite"', async () => {
    await show();
    await screen.findByText('Alimentación');

    expect(screen.getByText('Límites por categoría')).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('Cada mes tiene sus propios límites.')).toBeOnTheScreen();
    expect(
      screen.getByText('Sin límite propio se usa la suma de tus gastos fijos.'),
    ).toBeOnTheScreen();
    const list = [
      'Alimentación',
      '$ 600.000',
      'Transporte',
      '$ 250.000',
      'Servicios',
      'Sin límite',
    ];
    expect(inOrder(list)).toEqual(list);
    expect(api.categories).toHaveBeenCalledWith('EXPENSE');
    expect(api.budgets).toHaveBeenCalledWith('2026-12');
    expect(api.putBudget).not.toHaveBeenCalled();
    expect(api.deleteBudget).not.toHaveBeenCalled();
  });

  it('CA-RF39-F02 con month 2026-11 muestra noviembre 2026 y pide los límites de ese mes', async () => {
    await show({ month: '2026-11' });

    expect(await screen.findByText('noviembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('diciembre 2026')).toBeNull();
    expect(api.budgets).toHaveBeenCalledWith('2026-11');
    expect(api.budgets).not.toHaveBeenCalledWith('2026-12');
  });

  it.each(['categories', 'budgets'] as const)(
    'CA-RF39-F03 mientras no responde %s ve el indicador y ninguna fila',
    async (source) => {
      api[source].mockReturnValue(new Promise<never>(() => {}));
      await show();

      expect(screen.getByLabelText('Cargando tus límites')).toBeOnTheScreen();
      expect(screen.queryByText('Alimentación')).toBeNull();
      expect(screen.queryByText('Sin límite')).toBeNull();
    },
  );

  it.each([
    ['categories', new ApiError(500, 'x'), LOAD_FAILED],
    ['budgets', new ApiError(500, 'x'), LOAD_FAILED],
    ['categories', new NetworkError(), NETWORK],
    ['budgets', new NetworkError(), NETWORK],
  ] as const)(
    'CA-RF39-F03 si falla %s (%s) avisa sin filas y "Reintentar" vuelve a consultar',
    async (source, failure, message) => {
      api[source].mockRejectedValueOnce(failure);
      await show();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByText('Sin límite')).toBeNull();
      expect(screen.queryByText('$ 600.000')).toBeNull();

      await press('Reintentar');

      expect(await screen.findByText('$ 600.000')).toBeOnTheScreen();
    },
  );

  it('CA-RF39-F03 sin categorías de egresos lo dice', async () => {
    api.categories.mockResolvedValue([]);
    await show();

    expect(await screen.findByText('Todavía no tienes categorías de egresos.')).toBeOnTheScreen();
  });

  it.each([
    ['sin month', {}],
    ['con 2026-13', { month: '2026-13' }],
    ['con 2026-1', { month: '2026-1' }],
    ['con abc', { month: 'abc' }],
  ])('CA-RF39-F10 %s usa el mes actual', async (_case, params) => {
    await show(params);

    expect(await screen.findByText('diciembre 2026')).toBeOnTheScreen();
    expect(api.budgets).toHaveBeenCalledWith('2026-12');
    expect(api.budgets).toHaveBeenCalledTimes(1);
  });
});

describe('Límites por categoría: poner o cambiar', () => {
  it('CA-RF39-F04 guarda el límite de la categoría en ese mes y vuelve a pedir la lista', async () => {
    await openLimit('Servicios');
    expect(theSheet().getByText('Límite del mes')).toBeOnTheScreen();
    await writeAmount('200000');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.putBudget).toHaveBeenCalledTimes(1);
    expect(api.putBudget).toHaveBeenCalledWith({
      categoryId: 'c-serv',
      period: '2026-12',
      amount: 200000,
    });
    await waitFor(() => expect(api.budgets).toHaveBeenCalledTimes(2));
  });

  it('CA-RF39-F04 guarda en el mes que llega en la ruta', async () => {
    await show({ month: '2026-11' });
    await fireEvent.press(await screen.findByText('Servicios'));
    await writeAmount('1000');

    await fireEvent.press(save());

    await waitFor(() => expect(api.putBudget).toHaveBeenCalledTimes(1));
    expect(api.putBudget.mock.calls[0][0].period).toBe('2026-11');
  });

  it('CA-RF39-F04 la hoja trae el límite actual y sin cambios cierra sin llamar al backend', async () => {
    await openLimit('Alimentación');
    expectAmount(amountField(), '$ 600.000,00');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.putBudget).not.toHaveBeenCalled();
  });

  it('CA-RF39-F04 un límite con decimales que no se toca no se envía al guardar (D15)', async () => {
    api.budgets.mockResolvedValue([{ ...BUDGETS[0], amount: 600000.55 }, BUDGETS[1]]);
    await openLimit('Alimentación');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.putBudget).not.toHaveBeenCalled();
  });

  it('CA-RF39-F05 sin valor avisa y no llama al backend', async () => {
    await openLimit('Servicios');

    await fireEvent.press(save());

    expect(await theSheet().findByText('Escribe un valor mayor que cero.')).toBeOnTheScreen();
    expect(api.putBudget).not.toHaveBeenCalled();
  });

  it('CA-RF39-F06 dos toques envían una sola solicitud, con indicador y sin poder salir', async () => {
    const response = pending<Budget>();
    await newLimit();
    api.putBudget.mockReturnValueOnce(response.promise);
    const button = save();

    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(api.putBudget).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await tryToLeave();
    expect(screen.getByText('Límite de Servicios')).toBeOnTheScreen();
    await act(async () => response.resolvePromise(BUDGETS[0]));
    await waitFor(() => expect(modals()).toBe(0));
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['400', new ApiError(400, 'amount inválido'), SAVE_FAILED],
    ['500', new ApiError(500, 'Internal server error'), SAVE_FAILED],
  ])(
    'CA-RF39-F06 ante %s la hoja sigue abierta con lo escrito',
    async (_case, failure, message) => {
      await newLimit();
      api.putBudget.mockRejectedValueOnce(failure);

      await fireEvent.press(save());

      await expectInWindow(message);
      expect(screen.queryByText(failure.message)).toBeNull();
      expectAmount(amountField(), '$ 200.000,00');
      expect(save()).toBeEnabled();
    },
  );

  it('CA-RF39-F06 si la categoría ya no existe lo dice y vuelve a pedir la lista', async () => {
    await newLimit();
    api.putBudget.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));

    await fireEvent.press(save());

    await expectInWindow('Esta categoría ya no existe.');
    await waitFor(() => expect(api.budgets.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it('CA-RF39-F06 si la categoría ya no existe vuelve a pedir también las categorías y esa desaparece', async () => {
    await newLimit();
    api.putBudget.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));
    api.categories.mockResolvedValue(CATEGORIES.filter((c) => c.id !== 'c-serv'));

    await fireEvent.press(save());

    await expectInWindow('Esta categoría ya no existe.');
    await waitFor(() => expect(api.categories.mock.calls.length).toBeGreaterThanOrEqual(2));
    await closeSheets();
    await waitFor(() => expect(screen.queryByText('Servicios')).toBeNull());
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
  });

  it('CA-RF39-F06 al cerrar tras un guardado fallido vuelve a pedir la lista', async () => {
    await newLimit();
    api.putBudget.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(save());
    await expectInWindow(NETWORK);
    api.budgets.mockClear();

    await closeSheets();

    await waitFor(() => expect(api.budgets).toHaveBeenCalledWith('2026-12'));
  });

  it('CA-RF42-F18 si la recarga tras guardar falla muestra el aviso con "Reintentar", no las cifras viejas', async () => {
    await newLimit();
    api.budgets.mockRejectedValueOnce(new ApiError(500, 'x'));

    await fireEvent.press(save());

    expect(await screen.findByText(LOAD_FAILED)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    expect(screen.queryByText('$ 600.000')).toBeNull();
  });
});

describe('Límites por categoría: quitar', () => {
  it('CA-RF39-F07 pide confirmación y "Cancelar" no llama al backend', async () => {
    await openDelete();

    expect(theSheet().getByText(DELETE_DETAIL)).toBeOnTheScreen();
    expect(sheetButton('Eliminar')).toBeOnTheScreen();
    await fireEvent.press(sheetButton('Cancelar'));

    expect(screen.queryByText('¿Quitar este límite?')).toBeNull();
    expect(api.deleteBudget).not.toHaveBeenCalled();
  });

  it('CA-RF39-F07 en otro mes el diálogo dice ese mes', async () => {
    await show({ month: '2026-11' });
    await fireEvent.press(await screen.findByText('Alimentación'));
    await fireEvent.press(sheetButton('Quitar límite'));

    expect(
      await theSheet().findByText(
        'Alimentación quedará sin límite en noviembre 2026. Tus gastos no se borran.',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RF39-F07 confirmar elimina una sola vez, con indicador y sin poder salir', async () => {
    const response = pending<void>();
    await openDelete();
    api.deleteBudget.mockReturnValueOnce(response.promise);
    const confirm = sheetButton('Eliminar');
    const cancel = sheetButton('Cancelar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(api.deleteBudget).toHaveBeenCalledTimes(1);
    expect(api.deleteBudget).toHaveBeenCalledWith('b-food');
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await gestureBack();
    expect(screen.getByText('¿Quitar este límite?')).toBeOnTheScreen();

    await act(async () => response.resolvePromise());
    await waitFor(() => expect(modals()).toBe(0));
    await waitFor(() => expect(api.budgets).toHaveBeenCalledTimes(2));
  });

  it('CA-RF39-F07 una categoría sin límite no muestra "Quitar límite"', async () => {
    await openLimit('Servicios');

    expect(theSheet().queryByRole('button', { name: 'Quitar límite' })).toBeNull();
  });

  it('CA-RF39-F08 si ya no existe se da por quitado, sin aviso', async () => {
    await openDelete();
    api.deleteBudget.mockRejectedValueOnce(withCode(404, 'BUDGET_NOT_FOUND'));

    await fireEvent.press(sheetButton('Eliminar'));

    await waitFor(() => expect(modals()).toBe(0));
    await dismissWindow();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(api.budgets).toHaveBeenCalledTimes(2));
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['500', new ApiError(500, 'x'), DELETE_FAILED],
    ['400', new ApiError(400, 'x'), DELETE_FAILED],
  ])(
    'CA-RF39-F08 ante %s la confirmación se cierra y avisa en la ventana',
    async (_case, failure, message) => {
      await openDelete();
      api.deleteBudget.mockRejectedValueOnce(failure);

      await fireEvent.press(sheetButton('Eliminar'));

      await expectInWindow(message);
      expect(screen.queryByText('¿Quitar este límite?')).toBeNull();
    },
  );
});
