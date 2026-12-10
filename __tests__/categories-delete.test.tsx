import { deleteCategory, listCategories, renameCategory } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  openEdit,
  fieldName,
  write,
  GENERAL_EXPENSE,
  GENERAL_INCOME,
  FREELANCE,
  PETS,
  show,
  resetAdapter,
  TECHNICAL,
  TEXT,
  viewIncome,
} from './helpers/categories';
import { withCode, unknown, httpError, MESSAGE_AND_ACTION, routeNotFound } from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import { button, pending, NETWORK, textOfScreen, VIEW_ALL } from './helpers/cards';

// Eliminar una categoría propia con confirmación (criterios/02-categorias-gestion.md, CA-RF12-F01 a F08).
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const listMock = jest.mocked(listCategories);
const deleteMock = jest.mocked(deleteCategory);

const TITLE = '¿Eliminar "Mascotas"?';
const DETAIL = 'Sus 12 movimientos no se borran: pasarán a la categoría "Otros egresos".';

const dialogOpen = () => screen.queryByText(TITLE, VIEW_ALL) !== null;
const sheetOpen = () => screen.queryByText('Editar categoría', VIEW_ALL) !== null;
const hasPets = () => screen.queryAllByText('Mascotas', VIEW_ALL).length > 0;
const closed = () =>
  waitFor(() => {
    expect(dialogOpen()).toBe(false);
    expect(sheetOpen()).toBe(false);
  });

async function openDialog() {
  const server = await show();
  await openEdit();
  await fireEvent.press(button('Eliminar categoría'));
  await screen.findByText(TITLE);
  return server;
}

beforeEach(() => {
  resetRouter();
  resetAdapter();
});

describe('Eliminar categoría: confirmación', () => {
  it('CA-RF12-F01 pide confirmar, explica qué pasa con los movimientos y todavía no elimina', async () => {
    await openDialog();

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText(DETAIL)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF12-F01 el título usa el nombre guardado, no el que está sin guardar', async () => {
    await show();
    await openEdit();
    await write('Animales');

    await fireEvent.press(button('Eliminar categoría'));

    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
    expect(jest.mocked(renameCategory)).not.toHaveBeenCalled();
  });

  it('CA-RF12-F02 en un ingreso el respaldo es "Otros ingresos"', async () => {
    await show();
    await viewIncome();
    await openEdit('Freelance', 3);

    await fireEvent.press(button('Eliminar categoría'));

    expect(await screen.findByText('¿Eliminar "Freelance"?')).toBeOnTheScreen();
    expect(
      screen.getByText('Sus 3 movimientos no se borran: pasarán a la categoría "Otros ingresos".'),
    ).toBeOnTheScreen();
  });

  it.each([
    ['egreso', 1, 'Su movimiento no se borra: pasará a la categoría "Otros egresos".'],
    [
      'egreso',
      0,
      'Lo que hayas anotado con esta categoría no se borra: pasará a la categoría "Otros egresos".',
    ],
    ['ingreso', 1, 'Su movimiento no se borra: pasará a la categoría "Otros ingresos".'],
    [
      'ingreso',
      0,
      'Lo que hayas anotado con esta categoría no se borra: pasará a la categoría "Otros ingresos".',
    ],
  ])('CA-RF12-F03 en un %s con %s movimientos el texto se ajusta', async (type, entries, text) => {
    const own = { ...(type === 'egreso' ? PETS : FREELANCE), entries };
    await show([...GENERAL_EXPENSE, ...GENERAL_INCOME, own]);
    if (type === 'ingreso') await viewIncome();
    await openEdit(own.name, entries);

    await fireEvent.press(button('Eliminar categoría'));

    expect(await screen.findByText(text)).toBeOnTheScreen();
  });

  it('CA-RF12-F04 "Cancelar" cierra el diálogo sin eliminar y la hoja sigue como estaba', async () => {
    await show();
    await openEdit();
    await write('Animales');
    await fireEvent.press(button('Eliminar categoría'));
    await screen.findByText(TITLE);

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(sheetOpen()).toBe(true);
    expect(fieldName()).toHaveDisplayValue('Animales');
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe('Eliminar categoría: confirmar', () => {
  it('CA-RF12-F05 elimina, cierra diálogo y hoja y la lista se vuelve a pedir sin la categoría', async () => {
    await openDialog();
    listMock.mockClear();

    await fireEvent.press(button('Eliminar'));

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith(PETS.id);
    await closed();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
    await waitFor(() => expect(hasPets()).toBe(false));
    expect(screen.getByText('Gimnasio')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF12-F06 mientras elimina muestra un indicador, bloquea los botones y un doble toque no repite', async () => {
    await openDialog();
    const response = pending<void>();
    deleteMock.mockReturnValueOnce(response.promise);
    const confirm = button('Eliminar');
    const cancel = button('Cancelar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Eliminar')).toBeNull();
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    await act(async () => response.resolvePromise());
    await closed();
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF12-F07 si ya estaba eliminada (404) cierra todo, vuelve a pedir la lista y no avisa', async () => {
    const server = await openDialog();
    deleteMock.mockImplementationOnce(async (id) => {
      server.removeMock(id);
      throw new ApiError(404, 'Categoría no encontrada');
    });
    listMock.mockClear();

    await fireEvent.press(button('Eliminar'));

    await closed();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
    await waitFor(() => expect(hasPets()).toBe(false));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 403', new ApiError(403, 'Forbidden resource'), TEXT.errorDelete],
    ['un 500', new ApiError(500, 'Internal server error'), TEXT.errorDelete],
  ])(
    'CA-RF12-F08 con %s la categoría sigue, avisa y permite reintentar',
    async (_, error, notice) => {
      await openDialog();
      deleteMock.mockRejectedValueOnce(error);

      await fireEvent.press(button('Eliminar'));

      expect(await screen.findByRole('alert')).toHaveTextContent(notice);
      expect(dialogOpen()).toBe(true);
      expect(button('Eliminar')).toBeEnabled();
      expect(button('Cancelar')).toBeEnabled();
      expect(hasPets()).toBe(true);
      expect(textOfScreen()).not.toMatch(TECHNICAL);

      await fireEvent.press(button('Eliminar'));

      expect(deleteMock).toHaveBeenCalledTimes(2);
      await closed();
      await waitFor(() => expect(hasPets()).toBe(false));
    },
  );

  it('CA-RF12-F08 ante un 401 no muestra aviso propio', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await fireEvent.press(button('Eliminar'));
    await act(async () => {});

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

// criterios/08-codigos-de-error.md
describe('Eliminar categoría: códigos de error', () => {
  async function fail(failure: Error) {
    await openDialog();
    deleteMock.mockRejectedValueOnce(failure);
    await fireEvent.press(button('Eliminar'));
  }
  const staysThere = () => {
    expect(dialogOpen()).toBe(true);
    expect(hasPets()).toBe(true);
  };

  it('CA-RNF04-21 con CATEGORIA_NO_ENCONTRADA se da por eliminada, sin aviso', async () => {
    const server = await openDialog();
    deleteMock.mockImplementationOnce(async (id) => {
      server.removeMock(id);
      throw withCode(404, 'CATEGORY_NOT_FOUND');
    });

    await fireEvent.press(button('Eliminar'));

    await closed();
    await waitFor(() => expect(hasPets()).toBe(false));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RNF04-21 con CATEGORIA_PREDETERMINADA muestra el texto general de eliminar y la categoría sigue', async () => {
    await fail(withCode(403, 'CATEGORY_IS_DEFAULT', 'mensaje del servidor'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    expect(textOfScreen()).not.toContain('del servidor');
    staysThere();
  });

  it('CA-RNF04-15 una dirección que no existe no se da por eliminada', async () => {
    await fail(routeNotFound());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    staysThere();
  });

  it('CA-RNF04-17 con ERROR_HTTP muestra el texto general y la categoría sigue', async () => {
    await fail(httpError());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    staysThere();
  });

  it('CA-RNF04-18 con un 409 sin texto propio muestra el message y el action y la categoría sigue', async () => {
    await fail(unknown());

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE_AND_ACTION);
    staysThere();
    expect(button('Eliminar')).toBeEnabled();
  });

  it('CA-RNF04-18 con un 404 sin texto propio se da por eliminada, como hoy', async () => {
    await fail(unknown(404));

    await closed();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
