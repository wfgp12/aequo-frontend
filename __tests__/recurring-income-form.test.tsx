import RecurringIncomes from '@/app/recurring-incomes';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import { incomeCategory, SALARY } from './helpers/recurring-data';
import {
  ADD_LABEL,
  BAD_DAY,
  IN_PROGRESS,
  NO_AMOUNT,
  NO_CATEGORY,
  NO_CATEGORY_ANYMORE,
  NO_DAY,
  NO_DESCRIPTION,
  NO_METHOD,
  SAVE_ANYWAY,
  SAVE_FAILED,
  SHEET_TITLE,
  TODAY_ON_CREATE,
  TODAY_TITLE,
} from './helpers/recurring-texts';
import {
  amountField,
  api,
  choose,
  closeSheets,
  dayField,
  descriptionField,
  fill,
  type Fill,
  indicators,
  modals,
  press,
  pressInSheet,
  resetApi,
  save,
  setToday,
  settle,
  sheetButton,
  tryToLeave,
  useDecember18,
  writeAmount,
  writeDay,
  writeDescription,
} from './helpers/recurring';
import { expectCap } from './helpers/amount';

// La hoja "Ingreso recurrente" para agregar uno (criteria/07-income-contributions.md, CA-RF44-F23 a F31).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

async function openNew() {
  await render(<RecurringIncomes />);
  await screen.findByRole('button', { name: ADD_LABEL });
  await press(ADD_LABEL);
  await screen.findByText(SHEET_TITLE);
}
async function filled(values: Fill = { day: '15' }) {
  await openNew();
  await fill(values);
}
const created = (day = 0) => api.create.mock.calls[day];

beforeEach(() => {
  useDecember18();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Agregar: la hoja', () => {
  it('CA-RF44-F23 muestra los campos vacíos, sus ayudas, la nota "Cómo funciona" y los botones', async () => {
    await openNew();

    const sheet = theSheet();
    for (const text of [
      'Descripción',
      'Monto',
      'Categoría',
      'Elegir categoría',
      'Método de pago',
      'Elegir método',
      'Día del mes en que llega',
      'Si el mes tiene menos días, se agrega el último día del mes.',
    ]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    expect(sheet.getByText(/Cómo funciona/)).toBeOnTheScreen();
    expect(
      sheet.getByText(
        /Este ingreso se agrega automáticamente cada mes, en la fecha indicada, hasta que lo desactives\./,
      ),
    ).toBeOnTheScreen();
    expect(descriptionField()).toHaveDisplayValue('');
    expect(amountField()).toHaveDisplayValue('');
    expect(dayField()).toHaveDisplayValue('');
    // Cada campo se anuncia con su nombre, además de su ayuda
    for (const name of ['Descripción', 'Monto', 'Día del mes en que llega']) {
      expect(sheet.getByLabelText(name)).toBeOnTheScreen();
    }
    expect(sheetButton('Guardar ingreso recurrente')).toBeOnTheScreen();
    expect(sheetButton('Volver')).toBeOnTheScreen();
  });

  it('CA-RF44-F23 no ofrece "Eliminar ingreso recurrente" ni el interruptor "Activo"', async () => {
    await openNew();

    expect(theSheet().queryByText('Eliminar ingreso recurrente')).toBeNull();
    expect(theSheet().queryByRole('switch')).toBeNull();
    expect(theSheet().queryByText('Activo')).toBeNull();
  });

  it('CA-RF44-F23 la hoja de un ingreso nuevo no trae datos de otro', async () => {
    await openNew();
    await writeDescription('Algo');
    await closeSheets();

    await press(ADD_LABEL);

    expect(await screen.findByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(descriptionField()).toHaveDisplayValue('');
  });
});

describe('Agregar: categoría y método de pago', () => {
  it('CA-RF44-F24 el selector de categorías es el del registro, solo de ingresos, y conserva lo escrito', async () => {
    await openNew();
    await writeDescription('Salario');
    await writeAmount('3500000');

    await pressInSheet('Elegir categoría');

    expect(await screen.findByLabelText('Buscar categoría')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
    expect(api.categories).toHaveBeenCalledWith('INCOME');
    expect(api.categories).not.toHaveBeenCalledWith('EXPENSE');
    await fireEvent.press(screen.getByRole('button', { name: 'Otros ingresos' }));

    expect(screen.queryByLabelText('Buscar categoría')).toBeNull();
    expect(theSheet().getByText('Otros ingresos')).toBeOnTheScreen();
    expect(descriptionField()).toHaveDisplayValue('Salario');
    expect(amountField()).toHaveDisplayValue('$ 3.500.000,00');
  });

  it('CA-RF44-F24 si crea una categoría desde ahí, vuelve a la hoja con ella elegida', async () => {
    api.createCategory.mockResolvedValue(incomeCategory('u-free', 'Freelance', null));
    await openNew();
    await writeDescription('Proyectos');
    await pressInSheet('Elegir categoría');
    await fireEvent.press(await screen.findByRole('button', { name: 'Agregar categoría' }));
    await screen.findByText('Nueva categoría');

    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Freelance');
    await fireEvent.press(screen.getByText('Guardar'));

    await waitFor(() => expect(api.createCategory).toHaveBeenCalledTimes(1));
    expect(api.createCategory).toHaveBeenCalledWith(
      { name: 'Freelance', type: 'INCOME', icon: 'TAG' },
      expect.stringMatching(UUID),
    );
    expect(await theSheet().findByText('Freelance')).toBeOnTheScreen();
    expect(theSheet().queryByText('Elegir categoría')).toBeNull();
    expect(descriptionField()).toHaveDisplayValue('Proyectos');
  });

  it('CA-RF44-F25 el método de pago ofrece efectivo, débito y transferencia, sin tarjeta de crédito', async () => {
    await openNew();
    await writeDescription('Salario');

    await pressInSheet('Elegir método');

    for (const name of ['Efectivo', 'Tarjeta débito', 'Transferencia']) {
      expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByRole('button', { name: /^Tarjeta (de )?crédito$/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tarjeta débito' }));

    expect(theSheet().getByText('Tarjeta débito')).toBeOnTheScreen();
    expect(theSheet().queryByText('Elegir método')).toBeNull();
    expect(descriptionField()).toHaveDisplayValue('Salario');
  });
});

describe('Agregar: lo que se puede escribir', () => {
  it.each([['3500000'], ['3.500.000,00'], ['abc350000000']])(
    'CA-RF44-F26 escribir "%s" en "Monto" deja "$ 3.500.000,00"',
    async (typed) => {
      await openNew();

      await writeAmount(typed);

      expect(amountField()).toHaveDisplayValue('$ 3.500.000,00');
    },
  );

  it('CA-RF44-F26 "Monto" tiene tope de 999.999.999.999', async () => {
    await openNew();

    await expectCap(amountField);
  });

  it.each([
    ['30', '30'],
    ['301', '30'],
    ['a3b', '3'],
    ['abc', ''],
  ])(
    'CA-RF44-F26 escribir "%s" en el día deja "%s": solo dígitos y dos como máximo',
    async (typed, shown) => {
      await openNew();

      await writeDay(typed);

      expect(dayField()).toHaveDisplayValue(shown);
    },
  );

  it('CA-RF44-F26 la descripción admite hasta 100 caracteres y muestra lo que se escribe', async () => {
    await openNew();

    expect(descriptionField().props.maxLength).toBe(100);
    await writeDescription('a'.repeat(100));

    expect(descriptionField()).toHaveDisplayValue('a'.repeat(100));
  });
});

describe('Agregar: validar antes de guardar', () => {
  it.each<[string, Fill, string]>([
    [
      'sin nada',
      { description: '', category: null, method: null, amount: '', day: '' },
      NO_DESCRIPTION,
    ],
    ['una descripción de solo espacios', { description: '   ' }, NO_DESCRIPTION],
    ['sin monto', { amount: '' }, NO_AMOUNT],
    ['un monto en cero', { amount: '0' }, NO_AMOUNT],
    ['sin categoría', { category: null }, NO_CATEGORY],
    ['sin método de pago', { method: null }, NO_METHOD],
    ['sin día', { day: '' }, NO_DAY],
    ['el día 0', { day: '0' }, BAD_DAY],
    ['el día 32', { day: '32' }, BAD_DAY],
    ['sin monto ni categoría (gana el monto)', { amount: '', category: null }, NO_AMOUNT],
    ['sin categoría ni método (gana la categoría)', { category: null, method: null }, NO_CATEGORY],
    ['sin método ni día (gana el método)', { method: null, day: '' }, NO_METHOD],
  ])(
    'CA-RF44-F27 con %s ve un solo aviso y no llama al backend',
    async (_case, values, message) => {
      await filled(values);

      await fireEvent.press(save());

      expect(await theSheet().findByText(message)).toBeOnTheScreen();
      expect(theSheet().queryAllByText(/^(Escribe|Elige|El día debe)/)).toHaveLength(1);
      expect(api.create).not.toHaveBeenCalled();
      expect(api.generate).not.toHaveBeenCalled();
    },
  );

  it('CA-RF44-F27 el aviso se anuncia como alerta y desaparece al corregir el campo', async () => {
    await filled({ description: '' });
    await fireEvent.press(save());
    expect(await theSheet().findByRole('alert')).toHaveTextContent(NO_DESCRIPTION);

    await writeDescription('Salario');

    expect(theSheet().queryByRole('alert')).toBeNull();
    expect(theSheet().queryByText(NO_DESCRIPTION)).toBeNull();
  });

  it.each([
    ['1', 1],
    ['31', 31],
  ])(
    'CA-RF44-F27 el día %s sí se envía (un extremo válido del contrato)',
    async (day, expected) => {
      await filled({ day });

      await fireEvent.press(save());

      await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
      expect(created()[0].dayOfMonth).toBe(expected);
    },
  );
});

describe('Agregar: guardar', () => {
  it('CA-RF44-F28 guarda con el cuerpo exacto, una clave y sin `active`, cierra y vuelve a pedir la lista', async () => {
    await filled({ description: ' Salario ', day: '15' });
    api.list.mockClear();

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.create).toHaveBeenCalledTimes(1);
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
    expect(Object.keys(created()[0]).sort()).toEqual([
      'amount',
      'categoryId',
      'dayOfMonth',
      'description',
      'paymentMethod',
    ]);
    await waitFor(() => expect(api.list).toHaveBeenCalled());
  });

  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
    ['Transferencia', 'TRANSFER'],
  ])('CA-RF44-F28 con "%s" envía paymentMethod %s', async (method, sent) => {
    await filled({ method, day: '15' });

    await fireEvent.press(save());

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(created()[0].paymentMethod).toBe(sent);
  });

  it('CA-RF44-F28 crear no genera nada antes de guardar; después genera una vez, con una clave nueva', async () => {
    await filled();
    expect(api.generate).not.toHaveBeenCalled();

    await fireEvent.press(save());

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(1));
    expect(api.generate).toHaveBeenCalledWith(expect.stringMatching(UUID));
    expect(api.create.mock.invocationCallOrder[0]).toBeLessThan(
      api.generate.mock.invocationCallOrder[0],
    );
  });

  it('CA-RF44-F28 la clave de la generación posterior es distinta de la del alta', async () => {
    await filled();

    await fireEvent.press(save());

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(1));
    expect(created()[1]).toMatch(UUID);
    expect(api.generate.mock.calls[0][0]).toMatch(UUID);
    expect(api.generate.mock.calls[0][0]).not.toBe(created()[1]);
  });

  it('CA-RF44-F28 dos altas seguidas llevan claves distintas, también en sus generaciones', async () => {
    await filled({ day: '15' });
    await fireEvent.press(save());
    await waitFor(() => expect(modals()).toBe(0));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(1));

    await press(ADD_LABEL);
    await screen.findByText(SHEET_TITLE);
    await fill({ description: 'Arriendo', day: '16' });
    await fireEvent.press(save());

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    const keys = [
      created(0)[1],
      created(1)[1],
      ...api.generate.mock.calls.map((call: unknown[]) => call[0]),
    ];
    expect(new Set(keys).size).toBe(4);
  });

  it('CA-RF44-F28 si falla el guardado no hay generación posterior', async () => {
    await filled();
    api.create.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(save());
    await theSheet().findByText(NETWORK);
    await settle();

    expect(api.generate).not.toHaveBeenCalled();
  });
});

describe('Agregar: avisar si hoy es su día', () => {
  async function ask(today: [number, number, number], day: string) {
    setToday(...today);
    await filled({ day });
    await fireEvent.press(save());
  }

  it('CA-RF44-F29 hoy es 18 de diciembre y el día es 18: avisa antes de enviar nada', async () => {
    await ask([2026, 11, 18], '18');

    expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(TODAY_ON_CREATE)).toBeOnTheScreen();
    expect(sheetButton('Volver')).toBeOnTheScreen();
    expect(sheetButton(SAVE_ANYWAY)).toBeOnTheScreen();
    expect(api.create).not.toHaveBeenCalled();
    expect(api.generate).not.toHaveBeenCalled();
  });

  it('CA-RF44-F29 "Volver" cierra el aviso y deja la hoja con lo escrito, sin llamar al backend', async () => {
    await ask([2026, 11, 18], '18');
    await screen.findByText(TODAY_TITLE);

    await fireEvent.press(sheetButton('Volver'));

    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
    expect(theSheet().getByText(SHEET_TITLE)).toBeOnTheScreen();
    expect(descriptionField()).toHaveDisplayValue('Salario');
    expect(dayField()).toHaveDisplayValue('18');
    expect(api.create).not.toHaveBeenCalled();
  });

  it('CA-RF44-F29 "Guardar igual" guarda como siempre', async () => {
    await ask([2026, 11, 18], '18');
    await screen.findByText(TODAY_TITLE);

    await fireEvent.press(sheetButton(SAVE_ANYWAY));

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(created()[0].dayOfMonth).toBe(18);
    expect(created()[1]).toMatch(UUID);
    await waitFor(() => expect(modals()).toBe(0));
  });

  it.each<[string, [number, number, number], string]>([
    ['en febrero de 2027 con día 31', [2027, 1, 28], '31'],
    ['en febrero de 2027 con día 30', [2027, 1, 28], '30'],
    ['en febrero de 2027 con día 29', [2027, 1, 28], '29'],
    ['en febrero de 2027 con día 28', [2027, 1, 28], '28'],
    ['el 29 de febrero de 2028 con día 31', [2028, 1, 29], '31'],
    ['el 29 de febrero de 2028 con día 30', [2028, 1, 29], '30'],
    ['el 29 de febrero de 2028 con día 29', [2028, 1, 29], '29'],
    ['el 30 de abril de 2027 con día 31', [2027, 3, 30], '31'],
  ])(
    'CA-RF44-F29 avisa %s: el último día del mes cuenta como su día',
    async (_case, today, day) => {
      await ask(today, day);

      expect(await screen.findByText(TODAY_TITLE)).toBeOnTheScreen();
      expect(api.create).not.toHaveBeenCalled();
    },
  );

  it.each<[string, [number, number, number], string]>([
    ['el 18 de diciembre con día 17 (ya pasó)', [2026, 11, 18], '17'],
    ['el 18 de diciembre con día 19', [2026, 11, 18], '19'],
    ['el 27 de febrero de 2027 con día 31', [2027, 1, 27], '31'],
    ['el 28 de febrero de 2027 con día 27', [2027, 1, 28], '27'],
    ['el 28 de febrero de 2028 con día 31 (ese mes tiene 29 días)', [2028, 1, 28], '31'],
    ['el 28 de febrero de 2028 con día 29', [2028, 1, 28], '29'],
  ])('CA-RF44-F29 no avisa %s', async (_case, today, day) => {
    await ask(today, day);

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(TODAY_TITLE)).toBeNull();
  });
});

describe('Agregar: guardando', () => {
  it('CA-RF44-F30 dos toques envían una sola solicitud, con indicador y sin poder salir', async () => {
    const response = pending<RecurringIncome>();
    await filled();
    api.create.mockReturnValueOnce(response.promise);
    const button = save();

    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(api.create).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await tryToLeave();
    expect(screen.getByText(SHEET_TITLE)).toBeOnTheScreen();
    await act(async () => response.resolvePromise(SALARY));
    await waitFor(() => expect(modals()).toBe(0));
  });

  it.each([
    // Con cambios, solo tras un rechazo claro la clave es otra (criteria/16, CA-RF06-148 y 153)
    ['sin cambiar nada', async () => {}, true, new NetworkError(), NETWORK],
    [
      'cambiando la descripción',
      async () => writeDescription('Sueldo'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando el monto',
      async () => writeAmount('4000000'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando la categoría',
      async () => choose('Salario', 'Clases'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando el método de pago',
      async () => choose('Transferencia', 'Efectivo'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando el día',
      async () => writeDay('16'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
  ])(
    'CA-RF44-F30 al reintentar %s la clave es la que toca',
    async (_case, change, same, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);
      await fireEvent.press(save());
      await theSheet().findByText(message);

      await change();
      await fireEvent.press(save());

      await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
      expect(created(1)[1]).toMatch(UUID);
      expect(created(1)[1] === created(0)[1]).toBe(same);
    },
  );

  it.each([
    ['un 500', withCode(500, 'INTERNAL_ERROR'), SAVE_FAILED],
    ['IDEMPOTENCY_IN_PROGRESS', withCode(409, 'IDEMPOTENCY_IN_PROGRESS'), IN_PROGRESS],
  ])(
    'CA-RF44-F30 tras %s, reintentar sin cambiar nada envía la misma clave',
    async (_case, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);
      await fireEvent.press(save());
      await theSheet().findByText(message);

      await fireEvent.press(save());

      await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
      expect(created(1)[1]).toBe(created(0)[1]);
    },
  );

  it('CA-RF44-F30 si la clave ya se usó, el siguiente intento lleva otra', async () => {
    await filled();
    api.create.mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await fireEvent.press(save());
    await theSheet().findByText(
      'Puede que ya se haya guardado. Revisa tus ingresos recurrentes antes de guardar.',
    );

    await fireEvent.press(save());

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    expect(created(1)[1]).not.toBe(created(0)[1]);
  });

  it('CA-RF44-F30 al cerrar la hoja tras un guardado fallido vuelve a pedir la lista', async () => {
    await filled();
    api.create.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(save());
    await theSheet().findByText(NETWORK);
    api.list.mockClear();

    await closeSheets();

    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(1));
  });
});

describe('Agregar: errores al guardar', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['IDEMPOTENCY_IN_PROGRESS', withCode(409, 'IDEMPOTENCY_IN_PROGRESS'), IN_PROGRESS],
    ['un 400 VALIDATION_ERROR', withCode(400, 'VALIDATION_ERROR'), SAVE_FAILED],
    [
      'un 422',
      withCode(422, 'IDEMPOTENCY_KEY_REUSED'),
      'Puede que ya se haya guardado. Revisa tus ingresos recurrentes antes de guardar.',
    ],
    ['un 500', withCode(500, 'INTERNAL_ERROR'), SAVE_FAILED],
  ])(
    'CA-RF44-F31 ante %s la hoja sigue abierta con lo escrito',
    async (_case, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);

      await fireEvent.press(save());

      expect(await theSheet().findByText(message)).toBeOnTheScreen();
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expect(descriptionField()).toHaveDisplayValue('Salario');
      expect(amountField()).toHaveDisplayValue('$ 3.500.000,00');
      expect(dayField()).toHaveDisplayValue('15');
    },
  );

  it('CA-RF44-F31 un VALIDATION_ERROR con varios textos nunca los muestra', async () => {
    await filled();
    api.create.mockRejectedValueOnce(
      withCode(
        400,
        'VALIDATION_ERROR',
        'amount must be a positive number, property foo should not exist',
      ),
    );

    await fireEvent.press(save());

    expect(await theSheet().findByText(SAVE_FAILED)).toBeOnTheScreen();
    expect(screen.queryByText(/must be a positive number|should not exist/)).toBeNull();
  });

  it('CA-RF44-F31 si la categoría ya no existe lo dice, la deja sin elegir y vuelve a pedir las categorías', async () => {
    await filled();
    const asked = api.categories.mock.calls.length;
    api.create.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));

    await fireEvent.press(save());

    expect(await theSheet().findByText(NO_CATEGORY_ANYMORE)).toBeOnTheScreen();
    expect(theSheet().getByText('Elegir categoría')).toBeOnTheScreen();
    await waitFor(() => expect(api.categories.mock.calls.length).toBeGreaterThan(asked));
    expect(descriptionField()).toHaveDisplayValue('Salario');
  });

  it('CA-RF44-F31 tras CATEGORY_NOT_FOUND reintentar no repite el error: pide elegir una categoría', async () => {
    await filled();
    api.create.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));
    await fireEvent.press(save());
    await theSheet().findByText(NO_CATEGORY_ANYMORE);

    await fireEvent.press(save());

    expect(await theSheet().findByText(NO_CATEGORY)).toBeOnTheScreen();
    expect(api.create).toHaveBeenCalledTimes(1);
    await choose('Elegir categoría', 'Clases');
    await fireEvent.press(save());
    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    expect(created(1)[0].categoryId).toBe('u-clases');
  });
});

it('CA-RF06-146 el ingreso recurrente no ordena las categorías por uso', async () => {
  api.categories.mockResolvedValue([
    { ...incomeCategory('c-salary', 'Salario', 'SALARY'), usageCount: 0 },
    { ...incomeCategory('u-clases', 'Clases', null), usageCount: 9 },
  ]);
  await openNew();
  await pressInSheet('Elegir categoría');
  await screen.findByRole('button', { name: 'Clases' });

  const shown = theSheet()
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel)
    .filter((label) => ['Salario', 'Clases'].includes(label));
  expect(shown).toEqual(['Salario', 'Clases']);
});
