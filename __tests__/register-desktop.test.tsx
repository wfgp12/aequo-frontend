import { listCategories, createCategory } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createPurchase } from '@/lib/api/cards';
import { createTransaction, MAX_DESCRIPTION } from '@/lib/api/transactions';
import { longDate, shortDate } from '@/lib/utils/dates';
import NewTransaction from '@/app/new-transaction';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { leaveClock, useClock, FOOD } from './helpers/card-purchase';
import { button, NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import {
  activate,
  amountField,
  chip,
  DESKTOP,
  fillIn,
  flat,
  hasChip,
  indicators,
  inOrder,
  inSummary,
  MOBILE,
  modals,
  noteField,
  PET,
  save,
  serve,
  setWidth,
  showForm,
  tapTwice,
  writeAmount,
} from './helpers/register-desktop';
import { expectCap, expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Registro de movimientos en escritorio: un formulario combinado con todo a la vista
// (criteria/02-registro-escritorio.md, CA-RNF05-135 a 147, 159, 162, 164, 165, 168 y 170, issue #125). El backend se simula en el borde de
// los adaptadores, como en card-purchase-save.test.tsx; el ancho de la ventana se cambia con `Dimensions` y hoy es
// el 19 de noviembre de 2026 (reloj simulado). No se prueban medidas ni colores: solo lo que se ve y el orden.
const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const mockRedirect = jest.fn();
let mockParams: { type?: string } = { type: 'EXPENSE' };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const create = jest.mocked(createTransaction);
const categories = jest.mocked(listCategories);
const buy = jest.mocked(createPurchase);
const TODAY = '2026-11-19';
const SAVE_FAILED = 'No pudimos guardar tu movimiento. Revisa los datos e inténtalo de nuevo.';
const IN_PROGRESS =
  'Tu movimiento todavía se está guardando. Espera unos segundos e inténtalo de nuevo.';
const CATEGORY_GONE = 'Esa categoría ya no existe. Elige otra.';
const keyOf = (n = 0) => create.mock.calls[n][1];

async function failOnce(error: unknown) {
  create.mockRejectedValueOnce(error);
  await fillIn();
  await fireEvent.press(save());
  await screen.findAllByRole('alert');
  await dismissWindow();
}

beforeEach(() => {
  setWidth(DESKTOP);
  useClock();
  mockParams = { type: 'EXPENSE' };
  Object.values(mockRouter).forEach((f) => f.mockClear());
  mockRouter.canGoBack.mockReturnValue(true);
  mockRedirect.mockClear();
  serve();
  jest.mocked(createCategory).mockReset();
});
afterEach(() => leaveClock());
afterAll(() => setWidth(MOBILE));

describe('Registro en escritorio: la pantalla', () => {
  it('CA-RNF05-135 se ve un solo formulario con todo en su orden, sin pasos y sin ventana modal', async () => {
    await showForm();
    await screen.findByText('Registrar movimiento');

    const expected = [
      'Registrar movimiento',
      'Valor',
      // criteria/23, CA-RF05-R02: el campo se titula según el tipo
      'Tipo de egreso',
      'Alimentación',
      'Método de pago',
      'Efectivo',
      'Fecha',
      'Hoy',
      /^Nota/,
      'Resumen',
      'Guardar',
      'Cancelar',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getAllByText('Registrar movimiento')).toHaveLength(1);
    expect(amountField()).toHaveDisplayValue('');
    expect(screen.getByText('Fecha seleccionada')).toBeOnTheScreen();
    expect(screen.getByText(longDate(TODAY))).toBeOnTheScreen();
    expect(noteField()).toHaveDisplayValue('');
    for (const step of ['Siguiente', 'Atrás']) expect(hasChip(step)).toBe(false);
    expect(screen.queryByText(/^\d de 5$/)).toBeNull();
    expect(modals()).toBe(0);
    expect(categories).toHaveBeenCalledWith('EXPENSE');
  });

  it('CA-RNF05-136 las fichas «+ Ingreso» y «− Egreso» muestran el tipo actual y la otra abre el otro tipo', async () => {
    await showForm();

    expect(chip('− Egreso', true)).toBeOnTheScreen();
    expect(chip('+ Ingreso', false)).toBeOnTheScreen();

    await fireEvent.press(chip('+ Ingreso'));

    expect(mockRouter.replace).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/new-transaction',
      params: { type: 'INCOME' },
    });
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('CA-RNF05-136 tocar la ficha del tipo actual no navega', async () => {
    await showForm();

    await fireEvent.press(chip('− Egreso'));

    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('CA-RNF05-136 un ingreso trae «+ Ingreso» elegida, sus categorías y sus métodos, sin tarjeta de crédito', async () => {
    mockParams = { type: 'INCOME' };
    await showForm('Salario');

    expect(chip('+ Ingreso', true)).toBeOnTheScreen();
    expect(chip('− Egreso', false)).toBeOnTheScreen();
    expect(categories).toHaveBeenCalledWith('INCOME');
    for (const method of ['Efectivo', 'Tarjeta débito', 'Transferencia'])
      expect(chip(method)).toBeOnTheScreen();
    expect(hasChip('Tarjeta crédito')).toBe(false);
    expect(hasChip('Alimentación')).toBe(false);
  });

  it.each([['otro'], [undefined]])(
    'CA-RNF05-136 con un tipo inválido (%s) vuelve al inicio sin mostrar el formulario',
    async (type) => {
      mockParams = { type };
      await render(<NewTransaction />);

      expect(mockRedirect).toHaveBeenCalledWith('/');
      expect(screen.queryByText('Registrar movimiento')).toBeNull();
    },
  );
});

describe('Registro en escritorio: los campos', () => {
  it('CA-RNF05-137 el valor muestra los miles con punto, solo deja dígitos, sin ceros a la izquierda y con tope de 999.999.999.999', async () => {
    await render(<NewTransaction />);
    await screen.findByText('Registrar movimiento');

    await writeAmount('45000');
    expectAmount(amountField(), '$ 45.000,00');
    await writeAmount('12a.3b00');
    expectAmount(amountField(), '$ 123,00');
    await writeAmount('000450');
    expectAmount(amountField(), '$ 450,00');
    await expectCap(amountField);
  });

  it('CA-RNF05-138 las categorías del backend para el tipo, generales y personales, son fichas y una sola queda elegida', async () => {
    await showForm();

    for (const name of ['Alimentación', 'Transporte', 'Mascotas'])
      expect(chip(name)).toBeOnTheScreen();
    expect(screen.getByText('Personal')).toBeOnTheScreen();
    expect(chip('Alimentación', false)).toBeOnTheScreen();

    await fireEvent.press(chip('Alimentación'));
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    await fireEvent.press(chip('Mascotas'));

    expect(chip('Mascotas', true)).toBeOnTheScreen();
    expect(chip('Alimentación', false)).toBeOnTheScreen();
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-138 mientras cargan las categorías se ve el indicador y luego las fichas', async () => {
    const load = pending<(typeof FOOD)[]>();
    categories.mockReset().mockReturnValueOnce(load.promise);
    await render(<NewTransaction />);

    expect(screen.getByLabelText('Cargando categorías')).toBeOnTheScreen();
    await act(async () => load.resolvePromise([FOOD]));

    expect(await screen.findByRole('button', { name: 'Alimentación' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cargando categorías')).toBeNull();
  });

  it('CA-RNF05-138 si fallan las categorías avisa con «Reintentar», que vuelve a pedirlas', async () => {
    categories.mockReset().mockRejectedValueOnce(new NetworkError()).mockResolvedValueOnce([FOOD]);
    await render(<NewTransaction />);

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK);
    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByRole('button', { name: 'Alimentación' })).toBeOnTheScreen();
    expect(categories).toHaveBeenCalledTimes(2);
  });

  it('CA-RNF05-138 «+ Agregar categoría» abre la hoja de siempre y la categoría nueva queda elegida', async () => {
    jest.mocked(createCategory).mockResolvedValue({ ...PET, id: 'cat-20', name: 'Becas' });
    await showForm();
    await writeAmount('45000');

    await fireEvent.press(screen.getByLabelText('Agregar categoría'));
    expect(await screen.findByText('Nueva categoría')).toBeOnTheScreen();
    await fireEvent.changeText(theSheet().getByLabelText('Nombre'), 'Becas');
    await fireEvent.press(theSheet().getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(screen.queryByText('Nueva categoría')).toBeNull());
    expect(chip('Becas', true)).toBeOnTheScreen();
    expectAmount(amountField(), '$ 45.000,00');
    expect(createCategory).toHaveBeenCalledWith(
      { name: 'Becas', type: 'EXPENSE', icon: 'TAG' },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RNF05-139 los métodos de un egreso son cuatro fichas y una sola queda elegida', async () => {
    await showForm();

    for (const method of ['Efectivo', 'Tarjeta débito', 'Tarjeta crédito', 'Transferencia'])
      expect(chip(method, false)).toBeOnTheScreen();

    await fireEvent.press(chip('Efectivo'));
    await fireEvent.press(chip('Transferencia'));

    expect(chip('Transferencia', true)).toBeOnTheScreen();
    expect(chip('Efectivo', false)).toBeOnTheScreen();
  });

  it('CA-RNF05-140 la fecha trae «Hoy» elegida, y «Ayer» y «Otra fecha» la cambian', async () => {
    await showForm();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    await fillIn();

    await fireEvent.press(chip('Ayer'));
    expect(chip('Ayer', true)).toBeOnTheScreen();
    expect(screen.getByText(longDate('2026-11-18'))).toBeOnTheScreen();
    await fireEvent.press(chip('Otra fecha'));
    await fireEvent.press(await screen.findByLabelText(longDate('2026-11-05')));
    expect(screen.getByText(longDate('2026-11-05'))).toBeOnTheScreen();
    await fireEvent.press(save());

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).toMatchObject({ date: '2026-11-05' });
  });

  it('CA-RNF05-141 la nota es opcional, se corta en el máximo de hoy y se envía sin espacios sobrantes', async () => {
    await showForm();
    await fillIn();

    await fireEvent.changeText(noteField(), 'x'.repeat(MAX_DESCRIPTION + 20));
    expect(noteField().props.value).toHaveLength(MAX_DESCRIPTION);
    await fireEvent.changeText(noteField(), '  Almuerzo  ');
    await fireEvent.press(save());

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).toMatchObject({ description: 'Almuerzo' });
  });

  it('CA-RNF05-141 sin nota no se envía descripción', async () => {
    await showForm();
    await fillIn();

    await fireEvent.press(save());

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).not.toHaveProperty('description');
  });

  it('CA-RNF05-142 el resumen muestra valor, categoría, método y fecha, y se actualiza al cambiarlos', async () => {
    await showForm();
    await fillIn('45000', 'Alimentación', 'Tarjeta débito');

    const rows = [
      'Valor',
      '$ 45.000',
      'Categoría',
      'Alimentación',
      'Método',
      'Tarjeta débito',
      'Fecha',
      'Hoy',
    ];
    expect(inSummary(rows)).toEqual(rows);

    await writeAmount('50000');
    await fireEvent.press(chip('Mascotas'));
    await fireEvent.press(chip('Efectivo'));
    await fireEvent.press(chip('Ayer'));

    const changed = [
      'Valor',
      '$ 50.000',
      'Categoría',
      'Mascotas',
      'Método',
      'Efectivo',
      'Fecha',
      'Ayer',
    ];
    expect(inSummary(changed)).toEqual(changed);
  });
});

describe('Registro en escritorio: guardar un movimiento', () => {
  it('CA-RNF05-143 «Guardar» solo se habilita con valor mayor que cero, categoría y método', async () => {
    await showForm();
    expect(save()).toBeDisabled();

    await writeAmount('45000');
    await fireEvent.press(chip('Alimentación'));
    expect(save()).toBeDisabled();

    await fireEvent.press(chip('Efectivo'));
    expect(save()).toBeEnabled();

    await writeAmount('0');
    expect(save()).toBeDisabled();
    await writeAmount('');
    expect(save()).toBeDisabled();
    await fireEvent.press(save());
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    [
      'sin categoría',
      async () => {
        await writeAmount('45000');
        await fireEvent.press(chip('Efectivo'));
      },
    ],
    [
      'sin método',
      async () => {
        await writeAmount('45000');
        await fireEvent.press(chip('Alimentación'));
      },
    ],
    [
      'sin valor',
      async () => {
        await fireEvent.press(chip('Alimentación'));
        await fireEvent.press(chip('Efectivo'));
      },
    ],
  ])('CA-RNF05-143 %s no se puede guardar ni se envía nada', async (_case, fill) => {
    await showForm();

    await fill();
    await fireEvent.press(save());

    expect(save()).toBeDisabled();
    expect(create).not.toHaveBeenCalled();
    expect(buy).not.toHaveBeenCalled();
  });

  it('CA-RNF05-144 un egreso se envía con el cuerpo de hoy y una clave UUID, y se ve la confirmación', async () => {
    await showForm();
    await fillIn('45000', 'Alimentación', 'Tarjeta débito');

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      {
        type: 'EXPENSE',
        amount: 45000,
        date: TODAY,
        categoryId: 'cat-1',
        paymentMethod: 'DEBIT',
      },
      expect.stringMatching(UUID),
    );
    expect(typeof create.mock.calls[0][0].amount).toBe('number');
    expect(create.mock.calls[0][0]).not.toHaveProperty('description');
    expect(buy).not.toHaveBeenCalled();
    expect(
      screen.getByText('Registramos tu egreso de $ 45.000 en Alimentación.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Resumen')).toBeNull();
  });

  it('CA-RNF05-144 un ingreso se envía como ingreso y la confirmación lo dice', async () => {
    mockParams = { type: 'INCOME' };
    await showForm('Salario');

    await fillIn('3400000', 'Salario', 'Transferencia');
    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create.mock.calls[0][0]).toEqual({
      type: 'INCOME',
      amount: 3400000,
      date: TODAY,
      categoryId: 'cat-9',
      paymentMethod: 'TRANSFER',
    });
    expect(screen.getByText('Registramos tu ingreso de $ 3.400.000 en Salario.')).toBeOnTheScreen();
  });

  it('CA-RNF05-144 el valor más grande que cabe se envía en pesos enteros', async () => {
    await showForm();

    await fillIn('999999999999');
    await fireEvent.press(save());

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0].amount).toBe(999999999999);
  });

  it('CA-RNF05-144 «Listo» cierra: vuelve atrás si hay historial y, si no, al inicio', async () => {
    await showForm();
    await fillIn();
    await fireEvent.press(save());
    await fireEvent.press(await screen.findByRole('button', { name: 'Listo' }));

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();

    mockRouter.canGoBack.mockReturnValue(false);
    await screen.unmount();
    await showForm();
    await fillIn();
    await fireEvent.press(save());
    await fireEvent.press(await screen.findByRole('button', { name: 'Listo' }));

    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('CA-RNF05-145 mientras guarda «Guardar» queda deshabilitado con un indicador y dos toques envían una sola solicitud', async () => {
    const response = pending<never>();
    create.mockReturnValueOnce(response.promise);
    await showForm();
    await fillIn();
    const saveButton = save();

    await tapTwice(saveButton);

    expect(create).toHaveBeenCalledTimes(1);
    expect(saveButton).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    expect(screen.getByText('Resumen')).toBeOnTheScreen();
    await act(async () => response.resolvePromise({} as never));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
  });
});

describe('Registro en escritorio: si guardar falla', () => {
  it.each([
    ['un error del servidor', new ApiError(500, 'Internal server error'), SAVE_FAILED],
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 409 en proceso', withCode(409, 'IDEMPOTENCY_IN_PROGRESS'), IN_PROGRESS],
  ])(
    'CA-RNF05-146 con %s avisa sobre los botones y deja el formulario como estaba',
    async (_case, error, message) => {
      await showForm();
      await failOnce(error);

      await expectInWindow(message);
      expect(flat().indexOf(message)).toBeLessThan(flat().lastIndexOf('Guardar'));
      expectAmount(amountField(), '$ 45.000,00');
      expect(chip('Alimentación', true)).toBeOnTheScreen();
      expect(chip('Tarjeta débito', true)).toBeOnTheScreen();
      expect(save()).toBeEnabled();
      expect(screen.queryByText('¡Listo!')).toBeNull();
    },
  );

  it('CA-RNF05-146 si la categoría ya no existe avisa sin pedir volver atrás, borra la elección y no deja guardar', async () => {
    await showForm();

    await failOnce(withCode(404, 'CATEGORY_NOT_FOUND'));

    await expectInWindow(CATEGORY_GONE);
    expect(flat()).not.toMatch(/Vuelve atrás/);
    expect(screen.queryByRole('button', { name: 'Alimentación', selected: true })).toBeNull();
    expect(chip('Tarjeta débito', true)).toBeOnTheScreen();
    expectAmount(amountField(), '$ 45.000,00');
    expect(save()).toBeDisabled();
    await fireEvent.press(chip('Transporte'));
    expect(save()).toBeEnabled();
  });

  it('CA-RNF05-146 el aviso no muestra códigos ni jerga técnica', async () => {
    await showForm();

    await failOnce(withCode(500, 'INTERNAL_ERROR', 'Internal server error'));

    await expectInWindow(SAVE_FAILED);
    expect(flat()).not.toMatch(/INTERNAL_ERROR|Internal server error|\b500\b/);
  });

  it('CA-RNF05-146 reintentar sin cambiar nada usa la misma clave y los mismos datos', async () => {
    await showForm();
    await failOnce(new ApiError(500, 'x'));
    await dismissWindow();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(2);
    expect(keyOf(1)).toBe(keyOf(0));
    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
  });

  it.each([
    ['el valor', async () => writeAmount('50000')],
    ['la categoría', async () => fireEvent.press(chip('Mascotas'))],
    ['el método', async () => fireEvent.press(chip('Efectivo'))],
    ['la nota', async () => fireEvent.changeText(noteField(), 'otra')],
    ['la fecha', async () => fireEvent.press(chip('Ayer'))],
  ])(
    'CA-RNF05-146 si tras un rechazo claro cambia %s, la nueva solicitud lleva otra clave',
    async (_what, change) => {
      await showForm();
      await failOnce(new ApiError(400, 'x', 'VALIDATION_ERROR'));
      await dismissWindow();

      await change();
      await fireEvent.press(save());

      expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
      expect(keyOf(1)).toMatch(UUID);
      expect(keyOf(1)).not.toBe(keyOf(0));
    },
  );

  it('CA-RNF05-146 con una clave que el backend ya usó para otra cosa, el siguiente intento lleva otra', async () => {
    await showForm();
    await failOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await dismissWindow();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});

describe('Registro en escritorio: cancelar', () => {
  it('CA-RNF05-147 sin datos «Cancelar» vuelve atrás si hay historial, sin pedir confirmación ni guardar nada', async () => {
    await showForm();

    await fireEvent.press(button('Cancelar'));

    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-147 sin historial «Cancelar» lleva al inicio', async () => {
    mockRouter.canGoBack.mockReturnValue(false);
    await showForm();

    await fireEvent.press(button('Cancelar'));

    expect(mockRouter.replace).toHaveBeenCalledWith('/');
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('Registro en escritorio: bloqueo mientras guarda, categorías, resumen y nota', () => {
  it('CA-RNF05-162 mientras guarda no se puede cambiar nada y la confirmación coincide con lo enviado', async () => {
    const response = pending<never>();
    create.mockReturnValueOnce(response.promise);
    await showForm();
    await fillIn('45000', 'Alimentación', 'Tarjeta débito');
    await fireEvent.press(save());

    await writeAmount('50000');
    await fireEvent.press(chip('Mascotas'));
    await fireEvent.press(chip('Efectivo'));
    await fireEvent.press(chip('Ayer'));
    await fireEvent.changeText(noteField(), 'otra cosa');

    expectAmount(amountField(), '$ 45.000,00');
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    expect(chip('Tarjeta débito', true)).toBeOnTheScreen();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    expect(noteField()).toHaveDisplayValue('');
    expect(save()).toBeDisabled();
    expect(button('Cancelar')).toBeDisabled();
    await act(async () => response.resolvePromise({} as never));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(
      screen.getByText('Registramos tu egreso de $ 45.000 en Alimentación.'),
    ).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toEqual({
      type: 'EXPENSE',
      amount: 45000,
      date: TODAY,
      categoryId: 'cat-1',
      paymentMethod: 'DEBIT',
    });
  });

  it('CA-RNF05-171 mientras guarda, activar un control por su propia acción no cambia nada y no navega', async () => {
    const response = pending<never>();
    create.mockReturnValueOnce(response.promise);
    await showForm();
    await fillIn('45000', 'Alimentación', 'Tarjeta débito');
    await fireEvent.press(save());

    for (const name of ['Mascotas', 'Efectivo', 'Ayer', 'Otra fecha', '+ Ingreso'])
      await activate(chip(name), 'onPress');
    await activate(noteField(), 'onChangeText', 'otra cosa');
    await activate(amountField(), 'onChangeText', '50000');

    expectAmount(amountField(), '$ 45.000,00');
    expect(noteField()).toHaveDisplayValue('');
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    expect(chip('Tarjeta débito', true)).toBeOnTheScreen();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    expect(chip('− Egreso', true)).toBeOnTheScreen();
    expect(screen.queryByLabelText(longDate('2026-11-05'))).toBeNull();
    const rows = ['Valor', '$ 45.000', 'Categoría', 'Alimentación', 'Método', 'Tarjeta débito'];
    expect(inSummary(rows)).toEqual(rows);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({} as never));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
  });

  it('CA-RNF05-173 la confirmación dice lo que se envió aunque se intente cambiar el valor y la categoría mientras guarda', async () => {
    const response = pending<never>();
    create.mockReturnValueOnce(response.promise);
    await showForm();
    await fillIn('45000', 'Alimentación', 'Tarjeta débito');
    await fireEvent.press(save());

    await activate(amountField(), 'onChangeText', '50000');
    await activate(chip('Mascotas'), 'onPress');
    await act(async () => response.resolvePromise({} as never));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toEqual({
      type: 'EXPENSE',
      amount: 45000,
      date: TODAY,
      categoryId: 'cat-1',
      paymentMethod: 'DEBIT',
    });
    expect(
      screen.getByText('Registramos tu egreso de $ 45.000 en Alimentación.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/50\.000|Mascotas/)).toBeNull();
  });

  it('CA-RNF05-175 «Guardar» se anuncia ocupado mientras guarda y deja de estarlo cuando termina', async () => {
    const response = pending<never>();
    create.mockReturnValueOnce(response.promise);
    await showForm();
    await fillIn();
    expect(save()).not.toBeBusy();

    await fireEvent.press(save());
    expect(save()).toBeBusy();

    await act(async () => response.rejectPromise(new ApiError(500, 'x')));
    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    await dismissWindow();
    expect(save()).not.toBeBusy();
    expect(save()).toBeEnabled();
  });

  it('CA-RNF05-164 si fallan las categorías «Guardar» queda deshabilitado aunque lo demás esté lleno', async () => {
    categories.mockReset().mockRejectedValue(new ApiError(500, 'x'));
    await render(<NewTransaction />);
    await screen.findByRole('alert');

    await writeAmount('45000');
    await fireEvent.press(chip('Efectivo'));

    expect(save()).toBeDisabled();
    expect(create).not.toHaveBeenCalled();
  });

  it('CA-RNF05-164 si el tipo no tiene categorías ve el aviso de lista vacía y «+ Agregar categoría», sin pantalla en blanco', async () => {
    categories.mockReset().mockResolvedValue([]);
    await render(<NewTransaction />);

    expect(await screen.findByText('No encontramos categorías con ese nombre.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Agregar categoría')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cargando categorías')).toBeNull();
    expect(screen.getByText('Registrar movimiento')).toBeOnTheScreen();
    expect(save()).toBeDisabled();
  });

  it('CA-RNF05-165 antes de llenar el resumen muestra sus filas con «—» y la fecha de hoy', async () => {
    await showForm();

    const rows = ['Valor', '—', 'Categoría', '—', 'Método', '—', 'Fecha', 'Hoy'];
    expect(inSummary(rows)).toEqual(rows);

    await writeAmount('45000');
    const withValue = ['Valor', '$ 45.000', 'Categoría', '—', 'Método', '—'];
    expect(inSummary(withValue)).toEqual(withValue);
  });

  it('CA-RNF05-165 el resumen muestra siempre la fecha corta: «Hoy», «Ayer» o la fecha elegida', async () => {
    await showForm();
    await fillIn();

    await fireEvent.press(chip('Otra fecha'));
    await fireEvent.press(await screen.findByLabelText(longDate('2026-11-05')));

    const rows = ['Fecha', shortDate('2026-11-05')];
    expect(inSummary(rows)).toEqual(rows);
    expect(shortDate('2026-11-05')).not.toBe(longDate('2026-11-05'));
  });

  it('CA-RNF05-168 una nota de solo espacios no se envía como descripción en un movimiento', async () => {
    await showForm();
    await fillIn();

    await fireEvent.changeText(noteField(), '    ');
    await fireEvent.press(save());

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0][0]).not.toHaveProperty('description');
  });
});

describe('Registro en escritorio: el borde entre móvil y escritorio', () => {
  it.each([
    [767, false],
    [768, true],
  ])('CA-RNF05-170 con %i px se ve el formulario combinado: %s', async (width, combined) => {
    setWidth(width);
    await render(<NewTransaction />);

    if (combined) {
      expect(await screen.findByText('Registrar movimiento')).toBeOnTheScreen();
      expect(screen.queryByText('1 de 5')).toBeNull();
    } else {
      expect(await screen.findByText('1 de 5')).toBeOnTheScreen();
      expect(screen.queryByText('Registrar movimiento')).toBeNull();
    }
  });
});

describe('Registro en móvil: no cambia', () => {
  it('CA-RNF05-159 en móvil sigue el flujo guiado: un paso a la vez, sin el formulario combinado', async () => {
    setWidth(MOBILE);
    await render(<NewTransaction />);

    expect(await screen.findByText('1 de 5')).toBeOnTheScreen();
    expect(screen.getByText('Nuevo egreso')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeOnTheScreen();
    expect(screen.queryByText('Registrar movimiento')).toBeNull();
    expect(screen.queryByText('Resumen')).toBeNull();
    expect(hasChip('+ Ingreso')).toBe(false);
  });
});
