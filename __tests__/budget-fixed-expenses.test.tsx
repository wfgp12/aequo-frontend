import Budget from '@/app/budget';
import type { FixedObligation } from '@/lib/api/budgets';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CATEGORIES, category, ENERGY, obligation, OBLIGATIONS, RENT } from './helpers/budget-data';
import {
  amountField,
  api,
  closeSheets,
  indicators,
  inOrder,
  modals,
  press,
  pressInSheet,
  resetApi,
  sheetButton,
  tryToLeave,
  useDecemberClock,
  writeAmount,
  writes,
} from './helpers/budget';
import { gestureBack, NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import { expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Gastos fijos del mes: la lista y la hoja "Gasto fijo" (criteria/07-budgets.md, RF-40).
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

const ADD = '+ Agregar gasto fijo';
const HELP =
  'Los cargos fijos de tus tarjetas ya se cuentan en Tarjetas y los abonos se registran en Préstamos: no los agregues aquí.';
const NO_NAME = 'Escribe el nombre del gasto.';
const NO_CATEGORY = 'Elige una categoría.';
const NO_AMOUNT = 'Escribe un valor mayor que cero.';
const SAVE_FAILED = 'No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.';
const DELETE_FAILED = 'No pudimos quitar el gasto fijo. Inténtalo de nuevo en unos minutos.';
const GONE = 'Este gasto fijo ya no existe.';

const nameField = () => theSheet().getByPlaceholderText('Ej: Arriendo');
const writeName = (value: string) => fireEvent.changeText(nameField(), value);
const save = () => sheetButton('Guardar');

async function show() {
  await render(<Budget />);
  await screen.findByRole('button', { name: ADD });
}
async function openNew() {
  await show();
  await press(ADD);
  await screen.findByText('Gasto fijo');
}
async function openObligation(name: string) {
  await show();
  await press(new RegExp(`^${name}, `));
  await screen.findByText('Gasto fijo');
}
async function chooseCategory(current: string, name: string) {
  await pressInSheet(current);
  await fireEvent.press(await screen.findByRole('button', { name }));
}
async function filled(name = ' Internet ', value = '80000') {
  await openNew();
  await writeName(name);
  await chooseCategory('Elegir categoría', 'Servicios');
  await writeAmount(value);
}
async function openDelete() {
  await openObligation('Energía');
  await fireEvent.press(sheetButton('Quitar de este mes'));
  await screen.findByText('¿Quitar este gasto fijo?');
}
/** De esos botones de la hoja, los que están y no están deshabilitados. */
const enabledActions = (names: string[]) =>
  names.flatMap((name) => theSheet().queryAllByRole('button', { name, disabled: false }));
const reloaded = async () => {
  await waitFor(() => expect(api.obligations.mock.calls.length).toBeGreaterThanOrEqual(2));
  await waitFor(() => expect(api.summary.mock.calls.length).toBeGreaterThanOrEqual(2));
};

beforeEach(() => {
  useDecemberClock();
  resetApi();
  // "Arriendo" es de Hogar: la hoja la encuentra entre las categorías de egresos
  api.categories.mockResolvedValue([...CATEGORIES, category('c-home', 'Hogar', 'HOME')]);
});
afterEach(() => jest.useRealTimers());

describe('Gastos fijos: la lista', () => {
  it('CA-RF40-F01 cada gasto con su estado y su valor, en el orden del backend, como botón', async () => {
    await show();

    const list = [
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
    ];
    expect(inOrder(list)).toEqual(list);
    for (const name of [
      'Arriendo, Pagado, $ 900.000',
      'Energía, Estimado · pendiente, $ 120.000',
      'Agua, Estimado · pendiente, $ 60.000',
    ]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
  });

  it.each([
    ['otro valor', 950000, null, 'Arriendo, Pagado · estimado $ 900.000, $ 950.000'],
    ['con tarjeta por lo mismo', 900000, 'card-visa', 'Arriendo, Pagado con tarjeta, $ 900.000'],
    [
      'con tarjeta por otro valor',
      950000,
      'card-visa',
      'Arriendo, Pagado con tarjeta · estimado $ 900.000, $ 950.000',
    ],
    ['una diferencia que no llega al peso', 900000.4, null, 'Arriendo, Pagado, $ 900.000'],
    [
      'con tarjeta y menos de un peso',
      900000.4,
      'card-visa',
      'Arriendo, Pagado con tarjeta, $ 900.000',
    ],
  ])('CA-RF40-F02 un pago de %s', async (_case, amount, cardId, expected) => {
    api.obligations.mockResolvedValue([
      { ...RENT, payment: { amount, date: '2026-12-05', cardId } },
    ]);
    await show();

    expect(screen.getByRole('button', { name: expected })).toBeOnTheScreen();
  });

  it('CA-RF40-F02 sin datos del pago dice "Pagado" con el valor estimado', async () => {
    api.obligations.mockResolvedValue([{ ...RENT, payment: null }]);
    await show();

    expect(screen.getByRole('button', { name: 'Arriendo, Pagado, $ 900.000' })).toBeOnTheScreen();
  });
});

describe('Gastos fijos: la hoja', () => {
  it('CA-RF40-F03 para agregar tiene sus campos y la nota, sin pagar ni quitar', async () => {
    await openNew();

    expect(theSheet().getByText('Nombre')).toBeOnTheScreen();
    expect(nameField().props.maxLength).toBe(100);
    expect(theSheet().getByText('Categoría')).toBeOnTheScreen();
    expect(theSheet().getByText('Elegir categoría')).toBeOnTheScreen();
    expect(theSheet().getByText('Valor estimado mensual')).toBeOnTheScreen();
    expect(amountField()).toHaveDisplayValue('');
    expect(theSheet().getByText(HELP)).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(sheetButton('Volver')).toBeOnTheScreen();
    expect(theSheet().queryByText('Marcar como pagado')).toBeNull();
    expect(theSheet().queryByText('Quitar de este mes')).toBeNull();
  });

  it('CA-RF40-F04 el selector de categoría es el del registro y conserva lo escrito', async () => {
    await openNew();
    await writeName('Internet');
    await writeAmount('80000');

    await pressInSheet('Elegir categoría');

    expect(await screen.findByLabelText('Buscar categoría')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
    expect(api.categories).toHaveBeenCalledWith('EXPENSE');
    await press('Servicios');

    expect(screen.queryByLabelText('Buscar categoría')).toBeNull();
    expect(theSheet().getByText('Servicios')).toBeOnTheScreen();
    expect(nameField()).toHaveDisplayValue('Internet');
    expectAmount(amountField(), '$ 80.000,00');
  });

  it.each([
    ['nada', '', false, '', NO_NAME],
    ['un nombre de solo espacios', '   ', true, '80000', NO_NAME],
    ['solo el nombre', 'Internet', false, '', NO_CATEGORY],
    ['nombre y categoría', 'Internet', true, '', NO_AMOUNT],
    ['un valor en cero', 'Internet', true, '0', NO_AMOUNT],
  ])(
    'CA-RF40-F05 con %s avisa lo primero que falta y no llama al backend',
    async (_case, name, withCategory, value, message) => {
      await openNew();
      await writeName(name);
      if (withCategory) await chooseCategory('Elegir categoría', 'Servicios');
      await writeAmount(value);

      await fireEvent.press(save());

      expect(await theSheet().findByText(message)).toBeOnTheScreen();
      writes().forEach((write) => expect(write).not.toHaveBeenCalled());
    },
  );

  it('CA-RF40-F06 guarda en el mes que se ve, con clave, cierra y vuelve a pedir todo', async () => {
    await show();
    await press('Mes anterior');
    await fireEvent.press(await screen.findByRole('button', { name: ADD }));
    await writeName(' Internet ');
    await chooseCategory('Elegir categoría', 'Servicios');
    await writeAmount('80000');
    api.obligations.mockClear();
    api.summary.mockClear();

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.create).toHaveBeenCalledWith(
      { categoryId: 'c-serv', period: '2026-11', description: 'Internet', budgetedAmount: 80000 },
      expect.stringMatching(UUID),
    );
    await waitFor(() => expect(api.obligations).toHaveBeenCalledWith('2026-11'));
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2026-11'));
  });

  it('CA-RF40-F07 dos toques envían una sola solicitud, con indicador y sin poder salir', async () => {
    const response = pending<FixedObligation>();
    await filled();
    api.create.mockReturnValueOnce(response.promise);
    const button = save();

    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(api.create).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await tryToLeave();
    expect(screen.getByText('Gasto fijo')).toBeOnTheScreen();
    await act(async () => response.resolvePromise(ENERGY));
    await waitFor(() => expect(modals()).toBe(0));
  });

  it.each([
    // Con cambios, solo tras un rechazo claro la clave es otra (criteria/16, CA-RF06-148 y 153)
    ['sin cambiar nada', async () => {}, true, new NetworkError(), NETWORK],
    [
      'cambiando el nombre',
      async () => writeName('Internet hogar'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando el valor',
      async () => writeAmount('90000'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    [
      'cambiando solo la categoría',
      async () => chooseCategory('Servicios', 'Transporte'),
      false,
      withCode(400, 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
  ])(
    'CA-RF40-F07 al reintentar %s la clave es la que toca',
    async (_case, change, same, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);
      await fireEvent.press(save());
      await expectInWindow(message);

      await change();
      await fireEvent.press(save());

      await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
      expect(api.create.mock.calls[1][1]).toMatch(UUID);
      expect(api.create.mock.calls[1][1] === api.create.mock.calls[0][1]).toBe(same);
    },
  );

  it.each([
    ['un 500', withCode(500, 'INTERNAL_ERROR'), SAVE_FAILED],
    [
      'IDEMPOTENCY_IN_PROGRESS',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Tu gasto fijo todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    ],
  ])(
    'CA-RF40-F07 tras %s, reintentar sin cambiar nada envía la misma clave',
    async (_case, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);
      await fireEvent.press(save());
      await expectInWindow(message);

      await fireEvent.press(save());

      await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
      expect(api.create.mock.calls[1][1]).toBe(api.create.mock.calls[0][1]);
    },
  );

  it('CA-RF40-F07 si la clave ya se usó, el siguiente intento lleva otra', async () => {
    await filled();
    api.create.mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await fireEvent.press(save());
    await theSheet().findByText(
      'Puede que ya se haya guardado. Revisa tus gastos fijos antes de guardar.',
    );
    await dismissWindow();

    await fireEvent.press(save());

    await waitFor(() => expect(api.create).toHaveBeenCalledTimes(2));
    expect(api.create.mock.calls[1][1]).not.toBe(api.create.mock.calls[0][1]);
  });

  it('CA-RF40-F07 al cerrar tras un guardado fallido vuelve a pedir la lista y el resumen', async () => {
    await filled();
    api.create.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(save());
    await expectInWindow(NETWORK);
    api.obligations.mockClear();
    api.summary.mockClear();

    await closeSheets();

    await waitFor(() => expect(api.obligations).toHaveBeenCalledWith('2026-12'));
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2026-12'));
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      'IDEMPOTENCY_IN_PROGRESS',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Tu gasto fijo todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    ],
    [
      'CATEGORY_NOT_FOUND',
      withCode(404, 'CATEGORY_NOT_FOUND'),
      'Esta categoría ya no existe. Elige otra.',
    ],
    ['400', withCode(400, 'VALIDATION_ERROR'), SAVE_FAILED],
    [
      '422',
      withCode(422, 'IDEMPOTENCY_KEY_REUSED'),
      'Puede que ya se haya guardado. Revisa tus gastos fijos antes de guardar.',
    ],
    ['500', withCode(500, 'INTERNAL_ERROR'), SAVE_FAILED],
  ])(
    'CA-RF40-F08 ante %s la hoja sigue abierta con lo escrito',
    async (_case, failure, message) => {
      await filled();
      api.create.mockRejectedValueOnce(failure);

      await fireEvent.press(save());

      await expectInWindow(message);
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expect(nameField()).toHaveDisplayValue(' Internet ');
      expectAmount(amountField(), '$ 80.000,00');
    },
  );

  it('CA-RF40-F08 si el gasto ya no existe solo se puede volver, con la lista y el resumen pedidos de nuevo', async () => {
    await openObligation('Energía');
    await writeAmount('130000');
    api.update.mockRejectedValueOnce(withCode(404, 'OBLIGATION_NOT_FOUND'));
    api.obligations.mockResolvedValue(OBLIGATIONS.filter((o) => o.id !== ENERGY.id));

    await fireEvent.press(save());

    await expectInWindow(GONE);
    await reloaded();
    // Ya no se puede guardar, pagar ni quitar: solo volver
    expect(enabledActions(['Guardar', 'Marcar como pagado', 'Quitar de este mes'])).toHaveLength(0);
    await fireEvent.press(sheetButton('Volver'));
    expect(modals()).toBe(0);
    expect(screen.queryByRole('button', { name: /^Energía, / })).toBeNull();
  });

  it('CA-RF40-F09 editar trae los datos y envía solo lo que cambió', async () => {
    await openObligation('Energía');
    expect(nameField()).toHaveDisplayValue('Energía');
    expect(await theSheet().findByText('Servicios')).toBeOnTheScreen();
    expectAmount(amountField(), '$ 120.000,00');

    await writeAmount('130000');
    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.update).toHaveBeenCalledTimes(1);
    expect(api.update).toHaveBeenCalledWith('ob-energia', { budgetedAmount: 130000 });
    expect(api.create).not.toHaveBeenCalled();
    await reloaded();
  });

  it('CA-RF40-F09 sin cambios cierra sin llamar al backend', async () => {
    await openObligation('Energía');
    await theSheet().findByText('Servicios');

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF40-F09 si solo cambia la categoría envía solo la categoría', async () => {
    await openObligation('Energía');
    await theSheet().findByText('Servicios');

    await chooseCategory('Servicios', 'Transporte');
    await fireEvent.press(save());

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update).toHaveBeenCalledWith('ob-energia', { categoryId: 'c-transport' });
  });

  describe('con un valor con decimales (D15)', () => {
    beforeEach(() => {
      api.obligations.mockResolvedValue([obligation({ budgetedAmount: 120000.55 })]);
    });

    it('CA-RF40-F09 sin cambios cierra sin llamar al backend', async () => {
      await openObligation('Energía');
      await theSheet().findByText('Servicios');

      await fireEvent.press(save());

      await waitFor(() => expect(modals()).toBe(0));
      expect(api.update).not.toHaveBeenCalled();
    });

    it('CA-RF40-F09 si cambia solo el nombre no envía el valor que no tocó', async () => {
      await openObligation('Energía');
      await writeName('Luz');

      await fireEvent.press(save());

      await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
      expect(api.update).toHaveBeenCalledWith('ob-energia', { description: 'Luz' });
    });
  });

  it('CA-RF40-F09 un gasto ya pagado también se puede editar', async () => {
    await openObligation('Arriendo');
    await writeName('Arriendo apartamento');

    await fireEvent.press(save());

    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith('ob-arriendo', {
        description: 'Arriendo apartamento',
      }),
    );
  });

  it('CA-RF40-F10 quitar pide confirmación y "Cancelar" no llama al backend', async () => {
    await openDelete();

    expect(
      theSheet().getByText(
        'Se quitará "Energía" de diciembre 2026. No se borra ningún gasto ya registrado.',
      ),
    ).toBeOnTheScreen();
    expect(sheetButton('Eliminar')).toBeOnTheScreen();
    await fireEvent.press(sheetButton('Cancelar'));

    expect(screen.queryByText('¿Quitar este gasto fijo?')).toBeNull();
    expect(api.remove).not.toHaveBeenCalled();
  });

  it('CA-RF40-F10 en otro mes el diálogo dice ese mes', async () => {
    api.obligations.mockImplementation(async (month) => [obligation({ period: month })]);
    await show();
    await press('Mes anterior');
    await fireEvent.press(await screen.findByRole('button', { name: /^Energía, / }));
    await screen.findByText('Gasto fijo');

    await fireEvent.press(sheetButton('Quitar de este mes'));

    expect(
      await theSheet().findByText(
        'Se quitará "Energía" de noviembre 2026. No se borra ningún gasto ya registrado.',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RF40-F10 confirmar elimina una sola vez, sin poder salir, y cierra todo', async () => {
    const response = pending<void>();
    await openDelete();
    api.remove.mockReturnValueOnce(response.promise);
    const confirm = sheetButton('Eliminar');
    const cancel = sheetButton('Cancelar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(api.remove).toHaveBeenCalledTimes(1);
    expect(api.remove).toHaveBeenCalledWith('ob-energia');
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await gestureBack();
    expect(screen.getByText('¿Quitar este gasto fijo?')).toBeOnTheScreen();
    expect(screen.getByText('Gasto fijo')).toBeOnTheScreen();

    await act(async () => response.resolvePromise());
    await waitFor(() => expect(modals()).toBe(0));
    await reloaded();
  });

  it('CA-RF40-F11 si ya no existe se da por quitado, sin aviso', async () => {
    await openDelete();
    api.remove.mockRejectedValueOnce(withCode(404, 'OBLIGATION_NOT_FOUND'));

    await fireEvent.press(sheetButton('Eliminar'));

    await waitFor(() => expect(modals()).toBe(0));
    await dismissWindow();
    expect(screen.queryByRole('alert')).toBeNull();
    await reloaded();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['500', new ApiError(500, 'x'), DELETE_FAILED],
    ['400', new ApiError(400, 'x'), DELETE_FAILED],
  ])(
    'CA-RF40-F11 ante %s la confirmación se cierra y avisa en la ventana',
    async (_case, failure, message) => {
      await openDelete();
      api.remove.mockRejectedValueOnce(failure);

      await fireEvent.press(sheetButton('Eliminar'));

      await expectInWindow(message);
      expect(screen.queryByText('¿Quitar este gasto fijo?')).toBeNull();
    },
  );

  it('CA-RF40-F03 el nombre de un gasto nuevo no trae datos de otro', async () => {
    api.obligations.mockResolvedValue([obligation()]);
    await openNew();

    expect(nameField()).toHaveDisplayValue('');
  });
});

it('CA-RF06-146 el gasto fijo no ordena las categorías por uso', async () => {
  api.categories.mockResolvedValue([
    { ...category('c-a', 'Servicios', null), usageCount: 0 },
    { ...category('c-b', 'Vivienda', null), usageCount: 9 },
  ]);
  await openNew();
  await pressInSheet('Elegir categoría');
  await screen.findByRole('button', { name: 'Vivienda' });

  const shown = theSheet()
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel)
    .filter((label) => ['Servicios', 'Vivienda'].includes(label));
  expect(shown).toEqual(['Servicios', 'Vivienda']);
});
