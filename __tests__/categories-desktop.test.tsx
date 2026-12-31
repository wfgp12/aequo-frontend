import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import {
  createServer,
  fieldName,
  mount,
  loaded,
  PETS,
  resetAdapter,
  row,
  show,
  TEXT,
  viewIncome,
  write,
} from './helpers/categories';
import { button, NETWORK } from './helpers/cards';
import { resetRouter } from './helpers/router-mock';

// Escritorio de «Mis categorías»: lista + panel lateral (criteria/04-categorias-escritorio.md, CA-RNF05-70 a 82, issue
// #110). Como en las pruebas de las hojas (categories-edit, categories-delete, categories-create-sheet), con el backend
// simulado en el borde del adaptador; el ancho de la ventana se cambia con `Dimensions`. No se prueban medidas ni colores.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const listMock = jest.mocked(listCategories);
const renameMock = jest.mocked(renameCategory);
const deleteMock = jest.mocked(deleteCategory);
const createMock = jest.mocked(createCategory);

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

/** Hay una ventana modal en pantalla (una hoja o la confirmación de eliminar). */
type Rendered = { type: string; children?: (Rendered | string)[] | null };
const hasModal = () => {
  const visit = (node: Rendered | string | null | undefined): boolean =>
    typeof node === 'object' && node !== null
      ? node.type === 'Modal' || (node.children ?? []).some(visit)
      : false;
  const tree = screen.toJSON() as Rendered | Rendered[] | null;
  return [tree].flat().some(visit);
};

const DASHED = '+ Nueva categoría de egreso';
const DASHED_INCOME = '+ Nueva categoría de ingreso';
const headerButton = () => button('Nueva categoría');
const panelEdit = () => screen.queryByText('Editar categoría');
const panelNew = () => screen.queryByText('Nueva categoría');

async function openEditPanel(name = 'Mascotas', entries = 12) {
  await fireEvent.press(row(name, entries));
  await screen.findByText('Editar categoría');
  // En escritorio el panel no es una ventana modal (D6)
  expect(hasModal()).toBe(false);
}

async function openNewPanel() {
  await fireEvent.press(headerButton());
  await screen.findByText('Nueva categoría');
  expect(hasModal()).toBe(false);
}

beforeEach(() => {
  setWidth(DESKTOP);
  resetRouter();
  resetAdapter();
});
afterAll(() => setWidth(MOBILE));

describe('Categorías en escritorio: sin panel', () => {
  it('CA-RNF05-70 se ve la cabecera completa y las listas, sin panel, sin ventana modal y sin botón punteado', async () => {
    await show();

    expect(screen.getByText('Mis categorías')).toBeOnTheScreen();
    expect(button('Egresos')).toBeOnTheScreen();
    expect(button('Ingresos')).toBeOnTheScreen();
    expect(headerButton()).toBeOnTheScreen();
    expect(screen.getByText('+ Nueva categoría')).toBeOnTheScreen();
    expect(screen.getByText('TUS CATEGORÍAS')).toBeOnTheScreen();
    expect(screen.getByText('GENERALES')).toBeOnTheScreen();
    expect(row('Mascotas', 12)).toBeOnTheScreen();
    expect(row('Gimnasio', 4)).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.noteGeneral)).toBeOnTheScreen();
    expect(panelEdit()).toBeNull();
    expect(panelNew()).toBeNull();
    expect(hasModal()).toBe(false);
    expect(screen.queryByRole('button', { name: DASHED })).toBeNull();
  });
});

describe('Categorías en escritorio: panel «Editar categoría»', () => {
  it('CA-RNF05-71 tocar una categoría propia abre el panel con su nombre y sus botones, sin ventana modal', async () => {
    await show();

    await openEditPanel();

    expect(screen.getByText('Egreso')).toBeOnTheScreen();
    expect(fieldName()).toHaveDisplayValue('Mascotas');
    expect(button('Guardar')).toBeOnTheScreen();
    expect(button('Eliminar categoría')).toBeOnTheScreen();
    expect(button('Cerrar')).toBeOnTheScreen();
    // La lista sigue a la vista
    expect(row('Gimnasio', 4)).toBeOnTheScreen();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-72 «Cerrar» oculta el panel sin renombrar ni eliminar nada', async () => {
    await show();
    await openEditPanel();
    await write('Animales');

    await fireEvent.press(button('Cerrar'));

    await waitFor(() => expect(panelEdit()).toBeNull());
    expect(renameMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(row('Mascotas', 12)).toBeOnTheScreen();
    await openEditPanel();
    expect(fieldName()).toHaveDisplayValue('Mascotas');
  });

  it('CA-RNF05-73 renombrar envía el nombre nuevo, cierra el panel y la lista se vuelve a pedir', async () => {
    await show();
    await openEditPanel();
    await write('Animales');
    listMock.mockClear();

    await fireEvent.press(button('Guardar'));

    await waitFor(() => expect(renameMock).toHaveBeenCalledTimes(1));
    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'Animales' });
    await waitFor(() => expect(panelEdit()).toBeNull());
    expect(
      await screen.findByRole('button', { name: 'Animales, 12 movimientos' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Mascotas/ })).toBeNull();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
  });

  it('CA-RNF05-74 si no hay conexión al guardar, el panel sigue abierto con el aviso y lo escrito', async () => {
    await show();
    await openEditPanel();
    renameMock.mockRejectedValueOnce(new NetworkError());
    await write('Animales');

    await fireEvent.press(button('Guardar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK);
    expect(panelEdit()).toBeOnTheScreen();
    expect(fieldName()).toHaveDisplayValue('Animales');
  });

  it('CA-RNF05-74 si la categoría ya no existe, avisa, deja el panel abierto y la lista se vuelve a pedir', async () => {
    const server = await show();
    await openEditPanel();
    renameMock.mockImplementationOnce(async (id) => {
      server.removeMock(id);
      throw new ApiError(404, 'Categoría no encontrada');
    });
    await write('Animales');
    listMock.mockClear();

    await fireEvent.press(button('Guardar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.isResourceGone);
    expect(panelEdit()).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Mascotas, \d+ movimientos?$/ })).toBeNull(),
    );
    expect(row('Gimnasio', 4)).toBeOnTheScreen();
  });

  it('CA-RNF05-75 eliminar pide confirmación; cancelar no elimina; confirmar cierra el panel y recarga', async () => {
    await show();
    await openEditPanel();

    await fireEvent.press(button('Eliminar categoría'));

    expect(await screen.findByText('¿Eliminar "Mascotas"?')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(screen.queryByText('¿Eliminar "Mascotas"?')).toBeNull());
    expect(panelEdit()).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();

    await fireEvent.press(button('Eliminar categoría'));
    await screen.findByText('¿Eliminar "Mascotas"?');
    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(deleteMock).toHaveBeenCalledWith(PETS.id);
    await waitFor(() => expect(panelEdit()).toBeNull());
    expect(screen.queryByText('¿Eliminar "Mascotas"?')).toBeNull();
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Mascotas/ })).toBeNull());
    expect(row('Gimnasio', 4)).toBeOnTheScreen();
  });
});

describe('Categorías en escritorio: panel «Nueva categoría»', () => {
  it('CA-RNF05-76 «Nueva categoría» de la cabecera abre el panel con el tipo del selector, sin ventana modal', async () => {
    await show();

    await openNewPanel();

    expect(screen.getByText('Egreso')).toBeOnTheScreen();
    expect(fieldName()).toHaveDisplayValue('');
    expect(button('Guardar')).toBeOnTheScreen();
    expect(button('Cerrar')).toBeOnTheScreen();
    expect(row('Mascotas', 12)).toBeOnTheScreen();
    expect(hasModal()).toBe(false);

    await fireEvent.press(button('Cerrar'));

    await waitFor(() => expect(panelNew()).toBeNull());
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RNF05-76 con «Ingresos» seleccionado el panel muestra el tipo «Ingreso»', async () => {
    await show();
    await viewIncome();

    await openNewPanel();

    expect(screen.getByText('Ingreso')).toBeOnTheScreen();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-77 crear envía la categoría, cierra el panel y la lista se vuelve a pedir', async () => {
    await show();
    await openNewPanel();
    await write('Plantas');
    listMock.mockClear();

    await fireEvent.press(button('Guardar'));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({ name: 'Plantas', type: 'EXPENSE', icon: 'TAG' });
    await waitFor(() => expect(panelNew()).toBeNull());
    expect(await screen.findByRole('button', { name: 'Plantas, 0 movimientos' })).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledWith('EXPENSE');
  });
});

describe('Categorías en escritorio: un solo panel, generales y estados', () => {
  it('CA-RNF05-78 abrir un panel cierra el otro', async () => {
    await show();
    await openEditPanel();

    await fireEvent.press(headerButton());

    expect(await screen.findByText('Nueva categoría')).toBeOnTheScreen();
    expect(panelEdit()).toBeNull();

    await fireEvent.press(row('Gimnasio', 4));

    expect(await screen.findByText('Editar categoría')).toBeOnTheScreen();
    expect(panelNew()).toBeNull();
    expect(fieldName()).toHaveDisplayValue('Gimnasio');
  });

  it('CA-RNF05-79 una categoría general no abre ningún panel ni ventana', async () => {
    await show();

    await fireEvent.press(screen.getByText('Alimentación'));

    expect(panelEdit()).toBeNull();
    expect(panelNew()).toBeNull();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-80 en «Ingresos» sigue la cabecera con su botón y no hay botón punteado', async () => {
    await show();

    await viewIncome();

    expect(screen.getByText('Freelance')).toBeOnTheScreen();
    expect(screen.getByText('Mis categorías')).toBeOnTheScreen();
    expect(button('Egresos')).toBeOnTheScreen();
    expect(headerButton()).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: DASHED_INCOME })).toBeNull();
    expect(screen.queryByRole('button', { name: DASHED })).toBeNull();
  });

  it('CA-RNF05-81 mientras carga se ve el indicador y ningún panel', async () => {
    listMock.mockReturnValue(new Promise(() => undefined));
    await mount();

    expect(await screen.findByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(panelEdit()).toBeNull();
    expect(panelNew()).toBeNull();
  });

  it('CA-RNF05-81 si la consulta falla se ve el aviso y «Reintentar» muestra la lista', async () => {
    createServer();
    listMock.mockRejectedValueOnce(new ApiError(500, 'Error'));
    await mount();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    await fireEvent.press(button('Reintentar'));

    expect(await loaded()).toBeOnTheScreen();
    expect(row('Mascotas', 12)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(panelEdit()).toBeNull();
  });
});

describe('Categorías en móvil: no cambia', () => {
  it('CA-RNF05-82 siguen el botón punteado y las hojas modales, y no hay botón de cabecera', async () => {
    setWidth(MOBILE);
    await show();

    expect(screen.getByRole('button', { name: DASHED })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Nueva categoría' })).toBeNull();

    await fireEvent.press(row('Mascotas', 12));

    expect(await screen.findByText('Editar categoría')).toBeOnTheScreen();
    expect(hasModal()).toBe(true);
    await fireEvent.press(button('Cerrar'));
    await waitFor(() => expect(panelEdit()).toBeNull());

    await fireEvent.press(screen.getByRole('button', { name: DASHED }));

    expect(await screen.findByText('Nueva categoría')).toBeOnTheScreen();
    expect(hasModal()).toBe(true);
  });
});
