import RecurringIncomes from '@/app/recurring-incomes';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { returnOnFocus } from './helpers/router-mock';
import { gestureBack, NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import { CATEGORIES, CLASSES, income, INCOMES, RENT, SALARY } from './helpers/recurring-data';
import {
  DELETE_FAILED,
  DELETE_TEXT,
  DELETE_TITLE,
  GONE,
  NO_CATEGORY,
  NO_CATEGORY_ANYMORE,
  PREPARE_FAILED,
  SAVE_ANYWAY,
  SAVE_FAILED,
  SHEET_TITLE,
  TODAY_ON_REACTIVATE,
  TODAY_TITLE,
} from './helpers/recurring-texts';
import {
  amountField,
  api,
  choose,
  dayField,
  descriptionField,
  flip,
  indicators,
  isOn,
  modals,
  resetApi,
  save,
  setToday,
  settle,
  sheetButton,
  listSwitch,
  sheetSwitch,
  useDecember18,
  writeAmount,
  writeDay,
  writeDescription,
} from './helpers/recurring';
import { expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Editar y eliminar un ingreso recurrente desde su hoja (criteria/07-income-contributions.md, CA-RF44-F07, F32 a
// F40 y F35).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const order = (mock: jest.Mock, call = 0) => mock.mock.invocationCallOrder[call];
/** De esos botones de la hoja, los que están y no están deshabilitados. */
const enabledActions = (names: string[]) =>
  names.flatMap((name) => theSheet().queryAllByRole('button', { name, disabled: false }));
const reloaded = () => waitFor(() => expect(api.list.mock.calls.length).toBeGreaterThanOrEqual(2));

async function open(name: string, list: RecurringIncome[] = INCOMES) {
  api.list.mockResolvedValue(list);
  await render(<RecurringIncomes />);
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${name}, `) }));
  await screen.findByText(SHEET_TITLE);
}

beforeEach(() => {
  useDecember18();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Editar: la hoja con los datos del ingreso', () => {
  it('CA-RF44-F32 al tocar "Salario" trae todos sus datos, el interruptor "Activo" activado y "Eliminar ingreso recurrente"', async () => {
    await open('Salario');

    expect(descriptionField()).toHaveDisplayValue('Salario');
    expectAmount(amountField(), '$ 3.500.000,00');
    expect(dayField()).toHaveDisplayValue('30');
    expect(await theSheet().findByText('Salario')).toBeOnTheScreen();
    expect(theSheet().getByText('Transferencia')).toBeOnTheScreen();
    expect(isOn(sheetSwitch('Activo'))).toBe(true);
    expect(sheetButton('Guardar ingreso recurrente')).toBeOnTheScreen();
    expect(sheetButton('Volver')).toBeOnTheScreen();
    expect(sheetButton('Eliminar ingreso recurrente')).toBeOnTheScreen();
    expect(api.categories).toHaveBeenCalledWith('INCOME');
  });

  it('CA-RF44-F32 con "Clases particulares" el interruptor "Activo" está desactivado y trae su categoría propia y su método', async () => {
    await open('Clases particulares');

    expect(isOn(sheetSwitch('Activo'))).toBe(false);
    expect(await theSheet().findByText('Clases')).toBeOnTheScreen();
    expect(theSheet().getByText('Tarjeta débito')).toBeOnTheScreen();
    expect(dayField()).toHaveDisplayValue('18');
  });

  it('CA-RF44-F32 mientras la lista de categorías no responde la categoría dice "Cargando categoría"', async () => {
    const late = pending<typeof CATEGORIES>();
    // Todas las consultas de categorías de esta prueba esperan la misma respuesta, sea cual sea la primera
    api.categories.mockImplementation(() => late.promise);
    await open('Salario');

    expect(theSheet().getByText('Cargando categoría')).toBeOnTheScreen();
    await act(async () => late.resolvePromise(CATEGORIES));
    expect(await theSheet().findByText('Salario')).toBeOnTheScreen();
    expect(theSheet().queryByText('Cargando categoría')).toBeNull();
  });

  it('CA-RF44-F32 si la lista de categorías falla dice "Categoría actual" y se puede guardar sin tocarla ni enviar categoryId', async () => {
    api.categories.mockRejectedValue(new NetworkError());
    await open('Salario');

    expect(await theSheet().findByText('Categoría actual')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    await writeDescription('Sueldo');
    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { description: 'Sueldo' });
    expect(screen.queryByText(NO_CATEGORY)).toBeNull();
  });

  it('CA-RF44-F32 con la lista fallida, al tocar la categoría el selector hace su propia consulta y ofrece "Reintentar"', async () => {
    api.categories.mockRejectedValue(new NetworkError());
    await open('Salario');
    await theSheet().findByText('Categoría actual');

    await fireEvent.press(theSheet().getByText('Categoría actual'));

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
  });

  it('CA-RF44-F32 si su categoría no aparece en la lista dice "Categoría actual", sigue tocable y no pide elegir otra', async () => {
    await open('Salario', [income({ categoryId: 'c-desconocida' }), RENT, CLASSES]);

    expect(await theSheet().findByText('Categoría actual')).toBeOnTheScreen();
    await writeAmount('4000000');
    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { amount: 4000000 });
  });

  it('CA-RF44-F36 si la categoría se borró y el backend lo pasó a "Otros ingresos", la hoja muestra esa y no avisa nada', async () => {
    await open('Salario', [income({ categoryId: 'c-other-income' }), RENT, CLASSES]);

    expect(await theSheet().findByText('Otros ingresos')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF44-F36 si en una hoja ya abierta elige una categoría que alguien borró, la deja sin elegir y avisa', async () => {
    await open('Salario');
    await choose('Salario', 'Clases');
    api.update.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));

    await fireEvent.press(save());

    await expectInWindow(NO_CATEGORY_ANYMORE);
    expect(theSheet().getByText('Elegir categoría')).toBeOnTheScreen();
    await fireEvent.press(save());
    expect(await theSheet().findByText(NO_CATEGORY)).toBeOnTheScreen();
    expect(api.update).toHaveBeenCalledTimes(1);
  });
});

describe('Editar: enviar solo lo que cambió', () => {
  it('CA-RF44-F33 CA-RF44-F06 cambiar el monto genera primero, envía solo el monto, cierra y vuelve a pedir la lista', async () => {
    await open('Salario');
    await writeAmount('4000000');
    api.list.mockClear();

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update).toHaveBeenCalledWith('ri-salary', { amount: 4000000 });
    expect(api.create).not.toHaveBeenCalled();
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.generate).toHaveBeenCalledWith(expect.stringMatching(UUID));
    expect(order(api.generate)).toBeLessThan(order(api.update));
    await waitFor(() => expect(api.list).toHaveBeenCalled());
  });

  it('CA-RF44-F33 si cambia varios campos envía solo esos', async () => {
    await open('Salario');
    await writeDay('28');
    await choose('Transferencia', 'Efectivo');

    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { dayOfMonth: 28, paymentMethod: 'CASH' });
  });

  it('CA-RF44-F33 si cambia la categoría envía solo categoryId', async () => {
    await open('Salario');
    await theSheet().findByText('Salario');

    await choose('Salario', 'Otros ingresos');
    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { categoryId: 'c-other-income' });
  });

  it('CA-RF44-F33 si solo apaga "Activo" envía { active: false } y nada más', async () => {
    await open('Salario');

    await flip(() => sheetSwitch('Activo'));
    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false });
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });

  it('CA-RF44-F33 la descripción se compara y se envía sin espacios sobrantes', async () => {
    await open('Salario');
    await writeDescription('  Sueldo  ');

    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ri-salary', { description: 'Sueldo' });
  });

  describe('con un monto con decimales', () => {
    const withDecimals = [income({ amount: 3500000.55 }), RENT, CLASSES];

    it('CA-RF44-F33 si cambia otra cosa y no toca el monto, no lo envía', async () => {
      await open('Salario', withDecimals);

      await writeDescription('Sueldo');
      await fireEvent.press(save());

      await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
      expect(api.update).toHaveBeenCalledWith('ri-salary', { description: 'Sueldo' });
    });

    it('CA-RF44-F33 si lo toca, envía el nuevo', async () => {
      await open('Salario', withDecimals);

      await writeAmount('4000000');
      await fireEvent.press(save());

      await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
      expect(api.update).toHaveBeenCalledWith('ri-salary', { amount: 4000000 });
    });

    it('CA-RF44-F34 sin otros cambios, "Guardar" cierra sin llamar a nada', async () => {
      await open('Salario', withDecimals);
      await theSheet().findByText('Salario');

      await fireEvent.press(save());

      await waitFor(() => expect(modals()).toBe(0));
      expect(api.update).not.toHaveBeenCalled();
      expect(api.generate).not.toHaveBeenCalled();
    });
  });
});

describe('Editar: sin cambios', () => {
  it('CA-RF44-F34 "Guardar" cierra la hoja sin llamar a ningún adaptador, ni siquiera a la generación', async () => {
    await open('Salario');
    await theSheet().findByText('Salario');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    await settle();
    expect(api.update).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
    expect(api.remove).not.toHaveBeenCalled();
    expect(api.generate).not.toHaveBeenCalled();
  });

  it('CA-RF44-F34 una descripción que solo cambia en espacios cuenta como sin cambios', async () => {
    await open('Salario');
    await writeDescription(' Salario ');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.update).not.toHaveBeenCalled();
  });
});

describe('Editar: errores', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 500', withCode(500, 'INTERNAL_ERROR'), SAVE_FAILED],
    ['un 400', withCode(400, 'VALIDATION_ERROR'), SAVE_FAILED],
  ])(
    'CA-RF44-F31 ante %s la hoja sigue abierta con lo escrito',
    async (_case, failure, message) => {
      await open('Salario');
      await writeAmount('4000000');
      api.update.mockRejectedValueOnce(failure);

      await fireEvent.press(save());

      await expectInWindow(message);
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expectAmount(amountField(), '$ 4.000.000,00');
    },
  );

  it('CA-RF44-F31 si el ingreso ya no existe solo se puede volver, con la lista pedida de nuevo', async () => {
    await open('Salario');
    await writeAmount('4000000');
    api.update.mockRejectedValueOnce(withCode(404, 'RECURRING_INCOME_NOT_FOUND'));
    api.list.mockResolvedValue([RENT, CLASSES]);

    await fireEvent.press(save());

    await expectInWindow(GONE);
    await reloaded();
    expect(
      enabledActions(['Guardar ingreso recurrente', 'Eliminar ingreso recurrente']),
    ).toHaveLength(0);
    await fireEvent.press(sheetButton('Volver'));
    expect(modals()).toBe(0);
    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
  });

  it('CA-RF44-F07 si falla la generación previa no se envía el cambio, la hoja sigue abierta y el mismo botón reintenta', async () => {
    await open('Salario');
    await writeAmount('4000000');
    api.generate.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(save());

    await expectInWindow(NETWORK);
    expect(api.update).not.toHaveBeenCalled();
    expectAmount(amountField(), '$ 4.000.000,00');

    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { amount: 4000000 }));
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.generate.mock.calls[1][0]).toMatch(UUID);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
  });

  it('CA-RF44-F07 con otro fallo de la generación previa ve el texto de la app', async () => {
    await open('Salario');
    await writeAmount('4000000');
    api.generate.mockRejectedValueOnce(new ApiError(500, 'Internal server error'));

    await fireEvent.press(save());

    await expectInWindow(PREPARE_FAILED);
    expect(screen.queryByText('Internal server error')).toBeNull();
    expect(api.update).not.toHaveBeenCalled();
  });
});

describe('Editar: reactivar avisa si hoy es su día; editar no', () => {
  async function reactivate(day?: number) {
    await open('Clases particulares', [
      SALARY,
      RENT,
      day ? { ...CLASSES, dayOfMonth: day } : CLASSES,
    ]);
    await flip(() => sheetSwitch('Activo'));
  }

  it('CA-RF44-F35 activar "Activo" de un ingreso cuyo día es hoy avisa antes de enviar nada', async () => {
    await reactivate();

    await fireEvent.press(save());

    expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(TODAY_ON_REACTIVATE)).toBeOnTheScreen();
    expect(sheetButton(SAVE_ANYWAY)).toBeOnTheScreen();
    expect(api.generate).not.toHaveBeenCalled();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF44-F35 "Volver" deja la hoja con lo escrito y sin llamar a nada', async () => {
    await reactivate();
    await fireEvent.press(save());
    await screen.findByText(TODAY_TITLE);

    await fireEvent.press(sheetButton('Volver'));

    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
    expect(isOn(sheetSwitch('Activo'))).toBe(true);
    expect(api.update).not.toHaveBeenCalled();
    expect(api.generate).not.toHaveBeenCalled();
  });

  it('CA-RF44-F35 "Guardar igual" genera, envía { active: true } y vuelve a generar, y cierra', async () => {
    await reactivate();
    await fireEvent.press(save());
    await screen.findByText(TODAY_TITLE);

    await fireEvent.press(sheetButton(SAVE_ANYWAY));

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true });
    expect(order(api.generate, 0)).toBeLessThan(order(api.update));
    expect(order(api.update)).toBeLessThan(order(api.generate, 1));
    await waitFor(() => expect(modals()).toBe(0));
  });

  it('CA-RF44-F35 si esa generación de después falla no se ve ningún error', async () => {
    await reactivate();
    api.generate.mockResolvedValueOnce([]).mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(save());
    await screen.findByText(TODAY_TITLE);
    await dismissWindow();

    await fireEvent.press(sheetButton(SAVE_ANYWAY));

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    await settle();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
  });

  it('CA-RF44-F35 reactivar un ingreso cuyo día no es hoy no avisa, pero igual genera antes y después', async () => {
    await reactivate(20);

    await fireEvent.press(save());

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
    expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true });
  });

  it('CA-RF44-F35 la condición usa el día que va a quedar guardado: activar y pasarlo a hoy avisa', async () => {
    await reactivate(20);
    await writeDay('18');

    await fireEvent.press(save());

    expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF44-F35 editar nunca avisa: pasar "Arriendo de local" (activo) del día 5 al 18 se guarda sin diálogo', async () => {
    await open('Arriendo de local');
    await writeDay('18');

    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-rent', { dayOfMonth: 18 }));
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });

  it('CA-RF44-F35 cambiar solo el monto de un ingreso activo cuyo día es hoy no avisa', async () => {
    await open('Arriendo de local', [SALARY, { ...RENT, dayOfMonth: 18 }, CLASSES]);
    await writeAmount('900000');

    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-rent', { amount: 900000 }));
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });

  it('CA-RF44-F35 cambiar solo la descripción de un ingreso desactivado cuyo día es hoy no avisa', async () => {
    await open('Clases particulares');
    await writeDescription('Clases de inglés');

    await fireEvent.press(save());

    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith('ri-classes', { description: 'Clases de inglés' }),
    );
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
    expect(api.generate).toHaveBeenCalledTimes(1);
  });
});

describe('Editar y eliminar mientras la generación previa no responde', () => {
  it('CA-RF44-F21 CA-RF44-F07 dos toques en "Guardar" envían una sola generación y un solo cambio, con indicador y controles deshabilitados', async () => {
    const prior = pending<[]>();
    await open('Salario');
    await writeAmount('4000000');
    api.generate.mockReturnValueOnce(prior.promise);
    const button = save();

    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.update).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(sheetButton('Eliminar ingreso recurrente')).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await act(async () => prior.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F21 CA-RF44-F39 dos toques en "Eliminar" envían una sola generación y una sola eliminación, con los dos botones deshabilitados', async () => {
    const prior = pending<[]>();
    await open('Salario');
    await fireEvent.press(sheetButton('Eliminar ingreso recurrente'));
    await screen.findByText(DELETE_TITLE);
    api.generate.mockReturnValueOnce(prior.promise);
    const confirm = sheetButton('Eliminar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.remove).not.toHaveBeenCalled();
    expect(confirm).toBeDisabled();
    expect(sheetButton('Cancelar')).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await act(async () => prior.resolvePromise([]));
    await waitFor(() => expect(api.remove).toHaveBeenCalledTimes(1));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });
});

describe('Las claves de las generaciones de una reactivación', () => {
  it('CA-RF44-F35 CA-RF44-F06 las generaciones de "Guardar igual" y de reactivar con el interruptor llevan claves nuevas y todas distintas', async () => {
    await open('Clases particulares');
    await flip(() => sheetSwitch('Activo'));
    await fireEvent.press(save());
    await screen.findByText(TODAY_TITLE);
    await fireEvent.press(sheetButton(SAVE_ANYWAY));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(modals()).toBe(0));

    // Ahora por el interruptor de la lista (la lista sigue con "Clases particulares" desactivado)
    await flip(() => listSwitch('Clases particulares'));
    await screen.findByText(TODAY_TITLE);
    await fireEvent.press(sheetButton(SAVE_ANYWAY));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(4));

    const keys = api.generate.mock.calls.map((call: unknown[]) => call[0]);
    keys.forEach((key: unknown) => expect(key).toMatch(UUID));
    expect(new Set(keys).size).toBe(4);
  });

  it('CA-RF44-F35 reactivar y pasar el día de hoy a otro no avisa', async () => {
    await open('Clases particulares');
    await flip(() => sheetSwitch('Activo'));
    await writeDay('20');

    await fireEvent.press(save());

    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true, dayOfMonth: 20 }),
    );
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });

  it('CA-RF44-F35 reactivar un ingreso con día 31 el 28 de febrero de 2027 (el último día del mes) sí avisa', async () => {
    setToday(2027, 1, 28);
    await open('Clases particulares', [SALARY, RENT, { ...CLASSES, dayOfMonth: 31 }]);
    await flip(() => sheetSwitch('Activo'));

    await fireEvent.press(save());

    expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(api.update).not.toHaveBeenCalled();
  });
});

describe('Editar: volver sin guardar', () => {
  it('CA-RF44-F37 "Volver" descarta lo escrito sin llamar al backend ni pedir confirmación', async () => {
    await open('Salario');
    await writeDescription('Otro nombre');
    await writeAmount('1');

    await fireEvent.press(sheetButton('Volver'));

    expect(modals()).toBe(0);
    expect(api.update).not.toHaveBeenCalled();
    expect(api.generate).not.toHaveBeenCalled();

    await fireEvent.press(await screen.findByRole('button', { name: /^Salario, / }));
    await screen.findByText(SHEET_TITLE);
    expect(descriptionField()).toHaveDisplayValue('Salario');
    expectAmount(amountField(), '$ 3.500.000,00');
  });

  it('CA-RF44-F37 el gesto "atrás" también descarta lo escrito sin preguntar', async () => {
    await open('Salario');
    await writeDescription('Otro nombre');

    await gestureBack();

    expect(modals()).toBe(0);
    expect(api.update).not.toHaveBeenCalled();
  });
});

describe('Eliminar', () => {
  async function openDelete() {
    await open('Salario');
    await fireEvent.press(sheetButton('Eliminar ingreso recurrente'));
    await screen.findByText(DELETE_TITLE);
  }

  it('CA-RF44-F38 pide confirmación con su aviso y "Cancelar" no llama al backend', async () => {
    await openDelete();

    expect(theSheet().getByText(DELETE_TEXT)).toBeOnTheScreen();
    expect(sheetButton('Eliminar')).toBeOnTheScreen();
    await fireEvent.press(sheetButton('Cancelar'));

    expect(screen.queryByText(DELETE_TITLE)).toBeNull();
    expect(api.remove).not.toHaveBeenCalled();
    expect(api.generate).not.toHaveBeenCalled();
    expect(theSheet().getByText(SHEET_TITLE)).toBeOnTheScreen();
  });

  it('CA-RF44-F39 confirmar genera primero, elimina una sola vez, sin poder salir, y cierra todo', async () => {
    const response = pending<void>();
    await openDelete();
    api.remove.mockReturnValueOnce(response.promise);
    const confirm = sheetButton('Eliminar');
    const cancel = sheetButton('Cancelar');
    api.list.mockClear();

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    await waitFor(() => expect(api.remove).toHaveBeenCalledTimes(1));
    expect(api.remove).toHaveBeenCalledWith('ri-salary');
    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(order(api.generate)).toBeLessThan(order(api.remove));
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await gestureBack();
    expect(screen.getByText(DELETE_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(SHEET_TITLE)).toBeOnTheScreen();

    await act(async () => response.resolvePromise());
    await waitFor(() => expect(modals()).toBe(0));
    await waitFor(() => expect(api.list).toHaveBeenCalled());
  });

  it('CA-RF44-F39 una lista que llega tarde no pisa a la última tras eliminar', async () => {
    await openDelete();
    const slow = pending<RecurringIncome[]>();
    api.list.mockReturnValueOnce(slow.promise).mockResolvedValueOnce([RENT]);

    await fireEvent.press(sheetButton('Eliminar'));
    await waitFor(() => expect(modals()).toBe(0));
    // Primera petición tras eliminar (la lenta) y, al volver a la pantalla, la segunda
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await returnOnFocus();
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(3));
    await act(async () => slow.resolvePromise(INCOMES));

    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
    expect(screen.getByRole('button', { name: /^Arriendo de local, / })).toBeOnTheScreen();
  });

  it('CA-RF44-F40 si ya no existe se da por eliminado: se cierra sin aviso y la lista se actualiza', async () => {
    await openDelete();
    api.remove.mockRejectedValueOnce(withCode(404, 'RECURRING_INCOME_NOT_FOUND'));
    api.list.mockResolvedValue([RENT, CLASSES]);

    await fireEvent.press(sheetButton('Eliminar'));

    await waitFor(() => expect(modals()).toBe(0));
    await dismissWindow();
    expect(screen.queryByRole('alert')).toBeNull();
    await reloaded();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 500', new ApiError(500, 'x'), DELETE_FAILED],
    ['un 400', new ApiError(400, 'x'), DELETE_FAILED],
  ])(
    'CA-RF44-F40 ante %s la confirmación se cierra, avisa en la ventana y eliminar otra vez reintenta',
    async (_case, failure, message) => {
      await openDelete();
      api.remove.mockRejectedValueOnce(failure);

      await fireEvent.press(sheetButton('Eliminar'));

      await expectInWindow(message);
      expect(screen.queryByText(DELETE_TITLE)).toBeNull();
      await fireEvent.press(sheetButton('Eliminar ingreso recurrente'));
      await fireEvent.press(sheetButton('Eliminar'));
      await waitFor(() => expect(api.remove).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(modals()).toBe(0));
    },
  );

  it('CA-RF44-F40 si falla la generación previa no se elimina nada y el mismo botón reintenta', async () => {
    await openDelete();
    api.generate.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(sheetButton('Eliminar'));

    await expectInWindow(NETWORK);
    expect(api.remove).not.toHaveBeenCalled();
    expect(screen.queryByText(DELETE_TITLE)).toBeNull();

    await fireEvent.press(sheetButton('Eliminar ingreso recurrente'));
    await fireEvent.press(sheetButton('Eliminar'));

    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('ri-salary'));
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
  });
});
