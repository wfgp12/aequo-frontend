import { listCategories, renameCategory, type Category } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  openEdit,
  fieldName,
  write,
  row,
  PETS,
  show,
  resetAdapter,
  TECHNICAL,
  TEXT,
  viewIncome,
} from './helpers/categories';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, textOfScreen, VIEW_ALL } from './helpers/cards';

// Renombrar una categoría propia en la hoja "Editar categoría"
// (criteria/02-categorias-gestion.md, CA-RF11-F12 a F19).
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const listMock = jest.mocked(listCategories);
const renameMock = jest.mocked(renameCategory);

const sheetOpen = () => screen.queryByText('Editar categoría', VIEW_ALL) !== null;
const withoutSheet = () => waitFor(() => expect(sheetOpen()).toBe(false));
const save = () => fireEvent.press(button('Guardar'));

async function open() {
  const server = await show();
  await openEdit();
  return server;
}

beforeEach(() => {
  resetRouter();
  resetAdapter();
});

describe('Editar categoría: la hoja', () => {
  it('CA-RF11-F12 tocar una propia abre la hoja con su tipo fijo, su nombre, "Guardar" y "Eliminar categoría"', async () => {
    await open();

    expect(theSheet().getByText('Editar categoría')).toBeOnTheScreen();
    expect(theSheet().getByText('Egreso')).toBeOnTheScreen();
    expect(theSheet().queryByRole('button', { name: /^(Egreso|Ingreso)s?$/ })).toBeNull();
    expect(fieldName()).toHaveDisplayValue('Mascotas');
    expect(button('Guardar')).toBeOnTheScreen();
    expect(button('Eliminar categoría')).toBeOnTheScreen();
  });

  it('CA-RF11-F12 en una categoría de ingreso la hoja dice "Ingreso"', async () => {
    await show();
    await viewIncome();

    await openEdit('Freelance', 3);

    expect(theSheet().getByText('Ingreso')).toBeOnTheScreen();
    expect(fieldName()).toHaveDisplayValue('Freelance');
  });

  it('CA-RF11-F13 "Cerrar" descarta lo escrito sin confirmar ni enviar nada', async () => {
    await open();
    await write('Animales');

    await fireEvent.press(button('Cerrar'));

    await withoutSheet();
    expect(renameMock).not.toHaveBeenCalled();
    await openEdit();
    expect(fieldName()).toHaveDisplayValue('Mascotas');
  });
});

describe('Editar categoría: guardar', () => {
  it('CA-RF11-F14 envía el nombre recortado, cierra la hoja y la lista se vuelve a pedir', async () => {
    await open();
    await write('  Animales ');
    listMock.mockClear();

    await save();

    expect(renameMock).toHaveBeenCalledTimes(1);
    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'Animales' });
    await withoutSheet();
    expect(await screen.findByText('Animales')).toBeOnTheScreen();
    expect(row('Animales', 12)).toBeOnTheScreen();
    expect(screen.queryByText('Mascotas')).toBeNull();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF11-F14 cambiar solo las mayúsculas también se envía', async () => {
    await open();
    await write('mascotas');

    await save();

    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'mascotas' });
  });

  it.each(['Mascotas', '  Mascotas  '])(
    'CA-RF11-F15 sin cambios ("%s") cierra la hoja y no envía nada',
    async (name) => {
      await open();
      await write(name);

      await save();

      await withoutSheet();
      expect(renameMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['vacío', '', TEXT.empty],
    ['solo con espacios', '   ', TEXT.empty],
    ['de 41 caracteres', 'a'.repeat(41), TEXT.long],
  ])(
    'CA-RF11-F16 un nombre %s avisa, deja la hoja abierta y no se envía',
    async (_, name, notice) => {
      await open();
      await write(name);

      await save();

      expect(screen.getByRole('alert')).toHaveTextContent(notice);
      expect(sheetOpen()).toBe(true);
      expect(renameMock).not.toHaveBeenCalled();

      await write('Animales');
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('CA-RF11-F16 con 40 caracteres sí se envía', async () => {
    await open();
    await write('a'.repeat(40));

    await save();

    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'a'.repeat(40) });
  });

  it('CA-RF11-F17 mientras guarda muestra un indicador, bloquea los botones y un doble toque no repite', async () => {
    await open();
    const response = pending<Category>();
    renameMock.mockReturnValueOnce(response.promise);
    await write('Animales');
    const confirm = button('Guardar');
    const deleteMock = button('Eliminar categoría');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(renameMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Guardar')).toBeNull();
    expect(confirm).toBeDisabled();
    expect(deleteMock).toBeDisabled();
    expect(sheetOpen()).toBe(true);

    await act(async () => response.resolvePromise({ ...PETS, name: 'Animales' }));
    await withoutSheet();
    expect(renameMock).toHaveBeenCalledTimes(1);
  });
});

describe('Editar categoría: cuando guardar falla', () => {
  it.each([
    ['un 409', new ApiError(409, 'Ya existe una categoría con ese nombre'), TEXT.repeated],
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 400', new ApiError(400, 'nombre must be shorter'), TEXT.errorSave],
    ['un 403', new ApiError(403, 'Forbidden resource'), TEXT.errorSave],
    ['un 500', new ApiError(500, 'Internal server error'), TEXT.errorSave],
  ])(
    'CA-RF11-F18 con %s avisa, conserva lo escrito y permite reintentar',
    async (_, error, notice) => {
      await open();
      renameMock.mockRejectedValueOnce(error);
      await write('Animales');

      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(notice);
      expect(sheetOpen()).toBe(true);
      expect(fieldName()).toHaveDisplayValue('Animales');
      expect(button('Guardar')).toBeEnabled();
      expect(textOfScreen()).not.toMatch(TECHNICAL);

      await save();

      expect(renameMock).toHaveBeenCalledTimes(2);
      await withoutSheet();
    },
  );

  it('CA-RF11-F18 ante un 401 no muestra aviso propio', async () => {
    await open();
    renameMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await write('Animales');

    await save();
    await act(async () => {});

    expect(renameMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF11-F19 si ya no existe (404) lo dice en la hoja y la lista se vuelve a pedir sin ella', async () => {
    const server = await open();
    renameMock.mockImplementationOnce(async (id) => {
      server.removeMock(id);
      throw new ApiError(404, 'Categoría no encontrada');
    });
    await write('Animales');
    listMock.mockClear();

    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.isResourceGone);
    expect(sheetOpen()).toBe(true);
    expect(listMock).toHaveBeenCalledWith('EXPENSE');

    await fireEvent.press(button('Cerrar'));

    await withoutSheet();
    expect(screen.queryByText('Mascotas')).toBeNull();
    expect(screen.getByText('Gimnasio')).toBeOnTheScreen();
  });
});

// criteria/08-codigos-de-error.md
describe('Editar categoría: códigos de error', () => {
  async function fail(failure: Error) {
    renameMock.mockRejectedValueOnce(failure);
    await open();
    await write('Animales');
    await save();
    return screen.findByRole('alert');
  }

  it.each([
    ['CATEGORY_ALREADY_EXISTS', 409, TEXT.repeated],
    ['CATEGORY_NOT_FOUND', 404, TEXT.isResourceGone],
    ['CATEGORY_IS_DEFAULT', 403, TEXT.errorSave],
  ])(
    'CA-RNF04-20 al renombrar, %s muestra su texto, sin el message ni el action',
    async (code, status, text) => {
      const alert = await fail(
        withCode(status, code, 'mensaje del servidor', 'acción del servidor'),
      );

      expect(alert).toHaveTextContent(text);
      expect(textOfScreen()).not.toContain('del servidor');
      expect(fieldName()).toHaveDisplayValue('Animales');
    },
  );

  it('CA-RNF04-20 con CATEGORIA_NO_ENCONTRADA la lista se vuelve a pedir', async () => {
    await open();
    renameMock.mockRejectedValueOnce(withCode(404, 'CATEGORY_NOT_FOUND'));
    await write('Animales');
    listMock.mockClear();

    await save();
    await screen.findByRole('alert');

    expect(listMock).toHaveBeenCalledWith('EXPENSE');
  });

  it('CA-RNF04-15 una dirección que no existe no dice que la categoría ya no existe', async () => {
    const alert = await fail(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorSave);
    expect(fieldName()).toHaveDisplayValue('Animales');
    expect(button('Guardar')).toBeEnabled();
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor',
    async (_id, _code, failure) => {
      const alert = await fail(failure);

      expect(alert).toHaveTextContent(TEXT.errorSave);
      expect(textOfScreen()).not.toContain(failure.message);
    },
  );

  it('CA-RNF04-18 con un 404 sin texto propio muestra el message y el action y vuelve a pedir la lista', async () => {
    await open();
    renameMock.mockRejectedValueOnce(unknown(404));
    await write('Animales');
    listMock.mockClear();

    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
  });
});
