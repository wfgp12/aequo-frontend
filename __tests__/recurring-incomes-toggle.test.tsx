import RecurringIncomes from '@/app/recurring-incomes';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { NETWORK, pending, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import { CLASSES, INCOMES, RENT, SALARY } from './helpers/recurring-data';
import {
  ADD_LABEL,
  GONE,
  PREPARE_FAILED,
  SAVE_ANYWAY,
  TODAY_ON_REACTIVATE,
  TODAY_TITLE,
  TOGGLE_FAILED,
} from './helpers/recurring-texts';
import {
  api,
  flip,
  indicators,
  isOn,
  listSwitch,
  modals,
  press,
  resetApi,
  setToday,
  settle,
  sheetButton,
  useDecember18,
} from './helpers/recurring';
import { returnOnFocus } from './helpers/router-mock';
import {
  expectInWindow,
  expectNoWindow,
  closeWindow,
  expectRetryWindow,
  failureWindow,
  retry,
} from './helpers/feedback';

// Activar y desactivar desde el interruptor de la lista, y la generación que lo acompaña
// (criteria/07-income-contributions.md, CA-RF44-F06, F07, F20, F21, F22 y F35).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

// "Clases particulares" con su día en otro lado: no es hoy (hoy es 18 de diciembre de 2026)
const CLASSES_ON_THE_20TH = { ...CLASSES, dayOfMonth: 20 };
const order = (mock: jest.Mock, call = 0) => mock.mock.invocationCallOrder[call];

async function show(list: RecurringIncome[] = INCOMES) {
  api.list.mockResolvedValue(list);
  await render(<RecurringIncomes />);
  await screen.findByRole('button', { name: ADD_LABEL });
}

beforeEach(() => {
  useDecember18();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('El interruptor de la lista cambia solo `active`', () => {
  it('CA-RF44-F20 CA-RF44-F06 desactivar genera primero y luego envía solo { active: false }, sin diálogo ni generación posterior', async () => {
    await show();

    await flip(() => listSwitch('Salario'));

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false });
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.generate).toHaveBeenCalledWith(expect.stringMatching(UUID));
    expect(order(api.generate)).toBeLessThan(order(api.update));
    await settle();
    expect(modals()).toBe(0);
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F20 al responder bien vuelve a pedir la lista y "Salario" queda desactivado', async () => {
    await show();
    api.list.mockResolvedValue([{ ...SALARY, active: false }, RENT, CLASSES]);

    await flip(() => listSwitch('Salario'));

    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(isOn(listSwitch('Salario'))).toBe(false));
    expect(screen.getAllByText('Desactivado')).toHaveLength(2);
  });

  it('CA-RF44-F20 CA-RF44-F06 reactivar (si hoy no es su día) genera, envía { active: true } y vuelve a generar', async () => {
    await show([SALARY, RENT, CLASSES_ON_THE_20TH]);

    await flip(() => listSwitch('Clases particulares'));

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true });
    expect(order(api.generate, 0)).toBeLessThan(order(api.update));
    expect(order(api.update)).toBeLessThan(order(api.generate, 1));
    expect(api.generate.mock.calls[1][0]).toMatch(UUID);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
    expect(modals()).toBe(0);
  });

  it('CA-RF44-F20 si la generación de después falla no se ve ningún error', async () => {
    await show([SALARY, RENT, CLASSES_ON_THE_20TH]);
    api.generate.mockResolvedValueOnce([]).mockRejectedValueOnce(new NetworkError());

    await flip(() => listSwitch('Clases particulares'));

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    await settle();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(api.update).toHaveBeenCalledTimes(1);
  });
});

describe('Mientras el interruptor cambia', () => {
  it('CA-RF44-F21 dos toques envían una sola solicitud, con indicador y ese interruptor deshabilitado', async () => {
    const response = pending<RecurringIncome>();
    api.update.mockReturnValueOnce(response.promise);
    await show();

    await flip(() => listSwitch('Salario'));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    await flip(() => listSwitch('Salario'));

    expect(api.update).toHaveBeenCalledTimes(1);
    expect(listSwitch('Salario')).toBeDisabled();
    expect(listSwitch('Arriendo de local')).toBeEnabled();
    expect(indicators()).toBeGreaterThan(0);
    await act(async () => response.resolvePromise(SALARY));
    expect(api.update).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F21 CA-RF44-F20 una lista pedida antes que llega tarde no pisa a la más reciente', async () => {
    const slow = pending<RecurringIncome[]>();
    await show();
    api.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce([RENT]);
    await flip(() => listSwitch('Salario'));
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));

    await returnOnFocus();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(3));
    await act(async () => slow.resolvePromise(INCOMES));

    expect(screen.getByRole('button', { name: /^Arriendo de local, / })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
  });
});

describe('Mientras la generación previa no responde', () => {
  it('CA-RF44-F21 CA-RF44-F06 dos toques envían una sola generación y un solo cambio, con indicador y ese interruptor deshabilitado', async () => {
    const prior = pending<[]>();
    await show();
    api.generate.mockReturnValueOnce(prior.promise);

    await flip(() => listSwitch('Salario'));
    await flip(() => listSwitch('Salario'));

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.update).not.toHaveBeenCalled();
    expect(listSwitch('Salario')).toBeDisabled();
    expect(listSwitch('Arriendo de local')).toBeEnabled();
    expect(indicators()).toBeGreaterThan(0);
    await act(async () => prior.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });
});

describe('Errores al cambiar el interruptor', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 400', withCode(400, 'VALIDATION_ERROR'), TOGGLE_FAILED],
    ['un 500', withCode(500, 'INTERNAL_ERROR'), TOGGLE_FAILED],
  ])(
    'CA-RF44-F22 ante %s el interruptor vuelve a su estado y avisa en la ventana',
    async (_case, failure, message) => {
      await show();
      api.update.mockRejectedValueOnce(failure);

      await flip(() => listSwitch('Salario'));

      await expectInWindow(message);
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expect(isOn(listSwitch('Salario'))).toBe(true);
    },
  );

  it('CA-RF44-F22 si el ingreso ya no existe lo dice, vuelve a pedir la lista y ya no está', async () => {
    await show();
    api.update.mockRejectedValueOnce(withCode(404, 'RECURRING_INCOME_NOT_FOUND'));
    api.list.mockResolvedValue([RENT, CLASSES]);

    await flip(() => listSwitch('Salario'));

    await expectInWindow(GONE);
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('switch', { name: 'Salario' })).toBeNull());
  });
});

describe('Si la generación previa falla', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 500', withCode(500, 'INTERNAL_ERROR'), PREPARE_FAILED],
    ['un 400', withCode(400, 'VALIDATION_ERROR'), PREPARE_FAILED],
  ])(
    'CA-RF44-F07 ante %s no se hace el cambio, el interruptor vuelve y el aviso trae "Reintentar"',
    async (_case, failure, message) => {
      await show();
      api.generate.mockRejectedValueOnce(failure);

      await flip(() => listSwitch('Salario'));

      await expectRetryWindow(message);
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expect(api.update).not.toHaveBeenCalled();
      await closeWindow();
      expect(isOn(listSwitch('Salario'))).toBe(true);
    },
  );

  it('CA-RF44-F07 "Reintentar" vuelve a generar con una clave nueva y, si responde bien, hace el cambio', async () => {
    await show();
    api.generate.mockRejectedValueOnce(new NetworkError());
    await flip(() => listSwitch('Salario'));
    await expectRetryWindow(NETWORK);

    await press('Reintentar');

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.generate.mock.calls[1][0]).toMatch(UUID);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
    expectNoWindow();
  });

  it('CA-RF44-F07 si falla la generación previa de una reactivación tampoco se envía nada', async () => {
    await show([SALARY, RENT, CLASSES_ON_THE_20TH]);
    api.generate.mockRejectedValueOnce(new ApiError(500, 'x'));

    await flip(() => listSwitch('Clases particulares'));

    await expectRetryWindow(PREPARE_FAILED);
    expect(api.update).not.toHaveBeenCalled();
    await closeWindow();
    expect(isOn(listSwitch('Clases particulares'))).toBe(false);
  });
});

describe('Reactivar un ingreso cuyo día es hoy', () => {
  async function askToReactivate() {
    await show();
    await flip(() => listSwitch('Clases particulares'));
    await screen.findByText(TODAY_TITLE);
  }

  it('CA-RF44-F35 CA-RF44-F20 avisa antes de enviar nada, con "Volver" y "Guardar igual"', async () => {
    await askToReactivate();

    expect(screen.getByText(TODAY_ON_REACTIVATE)).toBeOnTheScreen();
    expect(sheetButton('Volver')).toBeOnTheScreen();
    expect(sheetButton(SAVE_ANYWAY)).toBeOnTheScreen();
    expect(api.generate).not.toHaveBeenCalled();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF44-F35 "Volver" cierra el aviso, deja el interruptor desactivado y no llama a nada', async () => {
    await askToReactivate();

    await fireEvent.press(sheetButton('Volver'));

    expect(modals()).toBe(0);
    expect(isOn(listSwitch('Clases particulares'))).toBe(false);
    expect(api.generate).not.toHaveBeenCalled();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF44-F35 "Guardar igual" genera, activa y vuelve a generar', async () => {
    await askToReactivate();

    await fireEvent.press(sheetButton(SAVE_ANYWAY));

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true });
    expect(order(api.generate, 0)).toBeLessThan(order(api.update));
    expect(order(api.update)).toBeLessThan(order(api.generate, 1));
    expect(modals()).toBe(0);
  });

  it.each<[string, [number, number, number], boolean]>([
    ['el 28 de febrero de 2027 (último día del mes) con día 31', [2027, 1, 28], true],
    ['el 27 de febrero de 2027 con día 31', [2027, 1, 27], false],
  ])('CA-RF44-F35 reactivar desde la lista %s: avisa = %s', async (_case, today, warns) => {
    setToday(...today);
    await show([SALARY, RENT, { ...CLASSES, dayOfMonth: 31 }]);

    await flip(() => listSwitch('Clases particulares'));

    if (warns) {
      expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
      expect(api.update).not.toHaveBeenCalled();
    } else {
      await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true }));
      expect(screen.queryByText(TODAY_TITLE)).toBeNull();
    }
  });

  const sent = () => [api.generate.mock.calls.length, api.update.mock.calls.length];

  /** «Reintentar» vuelve a preguntar: nada sale hasta «Guardar igual». */
  async function expectAskedAgain() {
    const before = sent();

    await retry();
    await settle();

    expect(screen.getByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(sent()).toEqual(before);

    await fireEvent.press(sheetButton(SAVE_ANYWAY));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(2));
    expect(api.update).toHaveBeenLastCalledWith('ri-classes', { active: true });
  }

  it('CA-RF06-237 reactivar el día del ingreso, sin conexión: «Reintentar» vuelve a preguntar y no envía nada antes de confirmar', async () => {
    await askToReactivate();
    api.update.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(sheetButton(SAVE_ANYWAY));
    await failureWindow();

    await expectAskedAgain();
  });

  it('CA-RF06-237 si el primer intento fue la víspera, «Reintentar» ya en el día del ingreso pregunta antes de enviar', async () => {
    setToday(2026, 11, 17);
    await show();
    api.update.mockRejectedValueOnce(new NetworkError());
    await flip(() => listSwitch('Clases particulares'));
    await failureWindow();
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();

    setToday(2026, 11, 18);

    await expectAskedAgain();
  });

  it('CA-RF44-F35 desactivar un ingreso cuyo día es hoy no avisa', async () => {
    await show([SALARY, { ...RENT, dayOfMonth: 18 }, CLASSES]);

    await flip(() => listSwitch('Arriendo de local'));

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-rent', { active: false }));
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });
});
