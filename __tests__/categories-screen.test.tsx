import {
  createCategory,
  listCategories,
  renameCategory,
  type Category,
} from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  openEdit,
  fieldName,
  loaded,
  createServer,
  write,
  row,
  GENERAL_EXPENSE,
  GENERAL_INCOME,
  GYM,
  PETS,
  mount,
  show,
  resetAdapter,
  TECHNICAL,
  TEXT,
  viewIncome,
} from './helpers/categories';
import { resetRouter, router } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, textOfScreen } from './helpers/cards';
import { expectInWindow } from './helpers/feedback';

// Pantalla "Mis categorías": ver, cambiar de tipo, estados de carga y fallo, y crear
// (criteria/02-categorias-gestion.md, CA-RF11-F02 a F11 y F20).
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const listMock = jest.mocked(listCategories);
const createMock = jest.mocked(createCategory);

const has = (text: string) => screen.queryByText(text) !== null;
const hasNew = () => screen.queryByRole('button', { name: /^\+ Nueva categoría/ }) !== null;
const texts = (pattern: RegExp) =>
  screen.getAllByText(pattern).map((e) => [e.props.children].flat().join(''));

function withoutList() {
  expect(has('TUS CATEGORÍAS')).toBe(false);
  expect(has('GENERALES')).toBe(false);
  expect(hasNew()).toBe(false);
}

beforeEach(() => {
  resetRouter();
  resetAdapter();
});

describe('Mis categorías: encabezado y carga', () => {
  it('CA-RF11-F02 muestra el título "Mis categorías" y "Volver" regresa a la pantalla anterior', async () => {
    await show();

    expect(screen.getByText('Mis categorías')).toBeOnTheScreen();
    await fireEvent.press(button('Volver'));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF11-F03 mientras carga muestra el encabezado, el selector y el indicador, sin secciones ni avisos', async () => {
    listMock.mockReturnValue(pending<Category[]>().promise);

    await mount();

    expect(screen.getByText('Mis categorías')).toBeOnTheScreen();
    expect(button('Egresos')).toBeOnTheScreen();
    expect(button('Ingresos')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    withoutList();
    expect(has(TEXT.withoutOwn)).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Mis categorías: la lista', () => {
  it('CA-RF11-F04 abre en "Egresos" y consulta solo las de egreso', async () => {
    await show();

    expect(button('Egresos')).toBeSelected();
    expect(button('Ingresos')).not.toBeSelected();
    expect(listMock).toHaveBeenCalled();
    expect(listMock.mock.calls.every(([type]) => type === 'EXPENSE')).toBe(true);
    expect(has('Freelance')).toBe(false);
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();
  });

  it('CA-RF11-F04 separa propias y generales, en el orden del backend, con los conteos solo en las propias', async () => {
    await show();

    expect(
      texts(
        /^(TUS CATEGORÍAS|Mascotas|Gimnasio|\+ Nueva categoría de egreso|GENERALES|Alimentación|Transporte|Hogar|Salud|Otros egresos|Las categorías generales.*)$/,
      ),
    ).toEqual([
      'TUS CATEGORÍAS',
      'Mascotas',
      'Gimnasio',
      '+ Nueva categoría de egreso',
      'GENERALES',
      'Alimentación',
      'Transporte',
      'Hogar',
      'Salud',
      'Otros egresos',
      TEXT.noteGeneral,
    ]);
    expect(screen.getByText('12 movimientos')).toBeOnTheScreen();
    expect(screen.getByText('4 movimientos')).toBeOnTheScreen();
    // "Alimentación" tiene 7 movimientos, pero de las generales solo se muestra el nombre
    expect(screen.queryByText(/7 movimientos/)).toBeNull();
  });

  it('CA-RF11-F05 dice "1 movimiento" en singular y "0 movimientos" en cero', async () => {
    await show([
      ...GENERAL_EXPENSE,
      { ...PETS, entries: 1, usageCount: 0 },
      { ...GYM, entries: 0, usageCount: 0 },
    ]);

    expect(screen.getByText('1 movimiento')).toBeOnTheScreen();
    expect(screen.getByText('0 movimientos')).toBeOnTheScreen();
    expect(row('Mascotas', 1)).toBeOnTheScreen();
    expect(row('Gimnasio', 0)).toBeOnTheScreen();
  });

  it('CA-RF11-F06 "Ingresos" muestra el indicador (no los egresos) y luego las de ingreso; "Egresos" regresa', async () => {
    await show();
    const response = pending<Category[]>();
    listMock.mockReturnValueOnce(response.promise);

    await fireEvent.press(button('Ingresos'));

    expect(button('Ingresos')).toBeSelected();
    expect(button('Egresos')).not.toBeSelected();
    expect(listMock).toHaveBeenLastCalledWith('INCOME');
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(has('Mascotas')).toBe(false);
    expect(has('Alimentación')).toBe(false);

    await act(async () =>
      response.resolvePromise([...GENERAL_INCOME, { ...GYM, name: 'Becas', type: 'INCOME' }]),
    );
    expect(screen.getByText('TUS CATEGORÍAS')).toBeOnTheScreen();
    expect(screen.getByText('Becas')).toBeOnTheScreen();
    expect(screen.getByText('GENERALES')).toBeOnTheScreen();
    expect(screen.getByText('Otros ingresos')).toBeOnTheScreen();
    expect(button('+ Nueva categoría de ingreso')).toBeOnTheScreen();

    await fireEvent.press(button('Egresos'));

    expect(await screen.findByText('Mascotas')).toBeOnTheScreen();
    expect(has('Becas')).toBe(false);
    expect(button('Egresos')).toBeSelected();
  });

  it('CA-RF11-F07 sin categorías propias lo dice y deja el botón de nueva y las generales', async () => {
    await show([...GENERAL_EXPENSE, ...GENERAL_INCOME]);

    expect(
      texts(/^(TUS CATEGORÍAS|Todavía no tienes.*|\+ Nueva categoría de egreso|GENERALES)$/),
    ).toEqual(['TUS CATEGORÍAS', TEXT.withoutOwn, '+ Nueva categoría de egreso', 'GENERALES']);
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();

    await viewIncome();

    expect(screen.getByText(TEXT.withoutOwn)).toBeOnTheScreen();
  });

  it('CA-RF11-F08 las generales no son botones y tocarlas no abre nada', async () => {
    await show();

    for (const { name } of GENERAL_EXPENSE) {
      expect(screen.queryByRole('button', { name: new RegExp(name) })).toBeNull();
      await fireEvent.press(screen.getByText(name));
    }

    expect(has('Editar categoría')).toBe(false);
    expect(has('Eliminar categoría')).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('Mis categorías: cuando la consulta falla', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['con un 500', new ApiError(500, 'Internal server error'), TEXT.errorLoad],
  ])(
    'CA-RF11-F09 %s avisa, ofrece "Reintentar" y deja el selector y "Volver"',
    async (_, error, notice) => {
      createServer();
      listMock.mockRejectedValueOnce(error);

      await mount();

      expect(await screen.findByRole('alert')).toHaveTextContent(notice);
      withoutList();
      expect(button('Egresos')).toBeOnTheScreen();
      expect(button('Ingresos')).toBeOnTheScreen();
      expect(button('Volver')).toBeOnTheScreen();
      expect(textOfScreen()).not.toMatch(TECHNICAL);
      expect(button('Reintentar')).toBeOnTheScreen();
    },
  );

  it('CA-RF11-F09 "Reintentar" vuelve a cargar el mismo tipo y muestra la lista', async () => {
    createServer();
    await mount();
    await loaded();
    listMock.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(button('Ingresos'));
    await screen.findByRole('alert');
    const response = pending<Category[]>();
    listMock.mockReturnValueOnce(response.promise);

    await fireEvent.press(button('Reintentar'));

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(listMock).toHaveBeenLastCalledWith('INCOME');
    await act(async () => response.resolvePromise(GENERAL_INCOME));
    expect(screen.getByText('Salario')).toBeOnTheScreen();
  });

  it('CA-RF11-F09 ante un 401 no muestra aviso propio', async () => {
    listMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await mount();
    await act(async () => {});

    expect(listMock).toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    withoutList();
  });
});

describe('Mis categorías: crear', () => {
  it.each([
    ['Egresos', '+ Nueva categoría de egreso', 'Egreso'],
    ['Ingresos', '+ Nueva categoría de ingreso', 'Ingreso'],
  ])(
    'CA-RF11-F10 con "%s" el botón abre "Nueva categoría" con ese tipo',
    async (selector, newItem, type) => {
      await show();
      if (selector === 'Ingresos') await viewIncome();

      await fireEvent.press(button(newItem));

      expect(theSheet().getByText('Nueva categoría')).toBeOnTheScreen();
      expect(theSheet().getByText(type)).toBeOnTheScreen();
      expect(fieldName()).toHaveDisplayValue('');
    },
  );

  it('CA-RF11-F11 tras crear cierra la hoja, vuelve a pedir la lista sin parpadeo y muestra la nueva', async () => {
    await show();
    await fireEvent.press(button('+ Nueva categoría de egreso'));
    await write('Plantas');
    const response = pending<Category[]>();
    listMock.mockClear();
    listMock.mockReturnValueOnce(response.promise);

    await fireEvent.press(button('Guardar'));

    await waitFor(() => expect(has('Nueva categoría')).toBe(false));
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock.mock.calls[0][0]).toEqual({ name: 'Plantas', type: 'EXPENSE', icon: 'TAG' });
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
    // Mientras llega la nueva lista se sigue viendo la anterior
    expect(screen.getByText('Mascotas')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();

    const plants = { ...PETS, id: 'c-nueva', name: 'Plantas', entries: 0, usageCount: 0 };
    await act(async () => response.resolvePromise([...GENERAL_EXPENSE, PETS, plants]));

    expect(row('Plantas', 0)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Mis categorías: accesibilidad y lenguaje', () => {
  it('CA-RF11-F20 las propias son botones con nombre y conteo, y el selector anuncia cuál está elegido', async () => {
    await show();

    expect(button('Mascotas, 12 movimientos')).toBeOnTheScreen();
    expect(button('Gimnasio, 4 movimientos')).toBeOnTheScreen();
    expect(button('Egresos')).toBeSelected();
    expect(button('Ingresos')).not.toBeSelected();
    expect(textOfScreen()).not.toMatch(TECHNICAL);
  });

  it('CA-RF11-F20 en la hoja el campo se llama "Nombre" y el error es una alerta sin mensajes del backend', async () => {
    await show();
    await openEdit();
    jest.mocked(renameCategory).mockRejectedValueOnce(new ApiError(403, 'Forbidden resource'));
    await write('Animales');

    expect(fieldName()).toHaveDisplayValue('Animales');
    await fireEvent.press(button('Guardar'));

    await expectInWindow(TEXT.errorSave);
    expect(textOfScreen()).not.toMatch(TECHNICAL);
  });
});

it('CA-RF06-146 «Mis categorías» no ordena por uso', async () => {
  await show([
    { ...PETS, usageCount: 0 },
    { ...GYM, usageCount: 9 },
  ]);

  expect(textOfScreen().indexOf('Mascotas')).toBeLessThan(textOfScreen().indexOf('Gimnasio'));
});
