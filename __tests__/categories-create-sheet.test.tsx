import { CategoryList } from '@/components/categories/category-list';
import { CategoryStep } from '@/components/register/category-step';
import { createCategory, listCategories, type Category } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  CODES_AND_JARGON,
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  unknownWithoutAction,
  MESSAGE_AND_ACTION,
  ONLY_MESSAGE,
} from './helpers/errors';
import { dismissWindow, expectInWindow } from './helpers/feedback';

// Crear una categoría desde el selector (criteria/02-categorias-crear.md): el botón "+ Agregar categoría" y la
// hoja "Nueva categoría" en ListaDeCategorias, con el backend simulado en el borde del adaptador.
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const listMock = jest.mocked(listCategories);
const createMock = jest.mocked(createCategory);

const CATEGORIES: Category[] = [
  {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
  {
    id: 'c2',
    name: 'Transporte',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
  {
    id: 'c3',
    name: 'Mascotas',
    type: 'EXPENSE',
    isDefault: false,
    systemKey: null,
    icon: 'TAG' as const,
    entries: 12,
    usageCount: 0,
  },
];
const plants: Category = {
  id: 'c20',
  name: 'Plantas',
  type: 'EXPENSE',
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

// Mismo formato que valida el backend para Idempotency-Key
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TEXT_VALIDATION_EMPTY = 'Escribe un nombre para la categoría.';
const TEXT_VALIDATION_LONG = 'El nombre puede tener hasta 40 letras.';
const TEXT_REPEATED = 'Ya existe una categoría con ese nombre. Prueba con otro.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXT_GENERAL = 'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.';

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolvePromise = r));
  return { promise, resolvePromise };
}

/** Todos los textos visibles, en el orden en que aparecen en pantalla. */
function textsInOrder(node: unknown = screen.toJSON(), cumulative: string[] = []): string[] {
  if (typeof node === 'string') cumulative.push(node);
  else if (Array.isArray(node)) node.forEach((n) => textsInOrder(n, cumulative));
  else if (node && typeof node === 'object' && 'children' in node) {
    textsInOrder((node as { children: unknown }).children, cumulative);
  }
  return cumulative;
}

const buttonAdd = () => screen.getByLabelText('Agregar categoría');
const fieldName = () => screen.getByLabelText('Nombre');
const save = () => screen.getByText('Guardar');
const sheetOpen = () => screen.queryByText('Nueva categoría') !== null;

async function openList(type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  const onSelect = jest.fn();
  await render(<CategoryList type={type} onSelect={onSelect} />);
  await screen.findByText('Alimentación');
  return onSelect;
}

async function openSheet(type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  const onSelect = await openList(type);
  await fireEvent.press(buttonAdd());
  await screen.findByText('Nueva categoría');
  return onSelect;
}

async function writeAndSave(name: string) {
  await fireEvent.changeText(fieldName(), name);
  await fireEvent.press(save());
}

const keysUsed = () => createMock.mock.calls.map(([, key]) => key);

describe('Crear categoría desde el selector (hoja "Nueva categoría")', () => {
  beforeEach(() => {
    listMock.mockReset().mockImplementation(async () => CATEGORIES.map((c) => ({ ...c })));
    createMock.mockReset().mockResolvedValue({ ...plants });
  });

  describe('dónde está la opción de crear', () => {
    it('CA-RF10-F01 el paso de categoría de un egreso termina con "+ Agregar categoría" y debajo sigue "Atrás"', async () => {
      await render(<CategoryStep type="EXPENSE" onSelect={jest.fn()} onBack={jest.fn()} />);
      await screen.findByText('Transporte');

      expect(screen.getByText('+ Agregar categoría')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
      const order = textsInOrder();
      expect(order.indexOf('Mascotas')).toBeLessThan(order.indexOf('+ Agregar categoría'));
      expect(order.indexOf('+ Agregar categoría')).toBeLessThan(order.indexOf('Atrás'));
    });

    it('CA-RF10-F02 el paso de categoría de un ingreso también termina con "+ Agregar categoría"', async () => {
      await render(<CategoryStep type="INCOME" onSelect={jest.fn()} onBack={jest.fn()} />);
      await screen.findByText('Transporte');

      expect(listMock).toHaveBeenCalledWith('INCOME');
      expect(screen.getByText('+ Agregar categoría')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
    });

    it('CA-RF10-F04 mientras la lista carga no se ofrece crear, y aparece al terminar de cargar', async () => {
      const load = pending<Category[]>();
      listMock.mockReturnValueOnce(load.promise);
      await render(<CategoryList type="EXPENSE" onSelect={jest.fn()} />);

      expect(screen.getByLabelText('Cargando categorías')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Agregar categoría')).toBeNull();

      await act(async () => load.resolvePromise([...CATEGORIES]));

      expect(await screen.findByLabelText('Agregar categoría')).toBeOnTheScreen();
    });

    it('CA-RF10-F04 si la carga falló no se ofrece crear, y aparece al reintentar con éxito', async () => {
      listMock.mockRejectedValueOnce(new NetworkError());
      await render(<CategoryList type="EXPENSE" onSelect={jest.fn()} />);

      expect(await screen.findByText('Reintentar')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Agregar categoría')).toBeNull();

      await fireEvent.press(screen.getByText('Reintentar'));

      expect(await screen.findByLabelText('Agregar categoría')).toBeOnTheScreen();
    });

    it('CA-RF10-F25 el botón sigue visible cuando el buscador filtra la lista', async () => {
      await openList();

      await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'alimen');

      expect(screen.queryByText('Transporte')).toBeNull();
      expect(screen.getByLabelText('Agregar categoría')).toBeOnTheScreen();
    });

    it('CA-RF10-F25 el botón sigue visible cuando el buscador no encuentra nada', async () => {
      await openList();

      await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'zzz');

      expect(screen.getByText('No encontramos categorías con ese nombre.')).toBeOnTheScreen();
      expect(screen.getByLabelText('Agregar categoría')).toBeOnTheScreen();
    });
  });

  describe('la hoja', () => {
    it('CA-RF10-F05 tocar el botón abre la hoja "Nueva categoría" con el tipo Egreso fijo, "Nombre" vacío y "Guardar"', async () => {
      await openList();

      await fireEvent.press(buttonAdd());

      expect(await screen.findByText('Nueva categoría')).toBeOnTheScreen();
      expect(screen.getByText('Egreso')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Egreso' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Ingreso' })).toBeNull();
      expect(fieldName()).toHaveDisplayValue('');
      expect(screen.getByRole('button', { name: 'Guardar' })).toBeOnTheScreen();
    });

    it('CA-RF10-F05 en un ingreso la hoja muestra el tipo Ingreso', async () => {
      await openSheet('INCOME');

      expect(screen.getByText('Ingreso')).toBeOnTheScreen();
      expect(screen.queryByText('Egreso')).toBeNull();
    });

    it('CA-RF10-F26 el campo "Nombre" arranca vacío aunque el usuario ya haya escrito en el buscador', async () => {
      await openList();
      await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'zzz');

      await fireEvent.press(buttonAdd());

      await screen.findByText('Nueva categoría');
      expect(fieldName()).toHaveDisplayValue('');
    });

    it('CA-RF10-F06 en el selector de un egreso crea la categoría con tipo EGRESO', async () => {
      await openSheet('EXPENSE');

      await writeAndSave('Plantas');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({
        name: 'Plantas',
        type: 'EXPENSE',
        icon: 'TAG',
      });
    });

    it('CA-RF10-F06 en el selector de un ingreso crea la categoría con tipo INGRESO', async () => {
      await openSheet('INCOME');

      await writeAndSave('Becas');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({ name: 'Becas', type: 'INCOME', icon: 'TAG' });
    });

    it('CA-RF10-F07 "Guardar" envía una sola solicitud con el nombre sin espacios sobrantes, el tipo y una clave UUID', async () => {
      await openSheet();

      await writeAndSave('  Plantas ');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock).toHaveBeenCalledWith(
        { name: 'Plantas', type: 'EXPENSE', icon: 'TAG' },
        expect.any(String),
      );
      expect(Object.keys(createMock.mock.calls[0][0]).sort()).toEqual(['icon', 'name', 'type']);
      expect(createMock.mock.calls[0][1]).toMatch(UUID);
    });

    it('CA-RF10-F08 la ✕ cierra la hoja sin enviar nada, aunque haya texto escrito, y sin pedir confirmación', async () => {
      const onSelect = await openSheet();
      await fireEvent.changeText(fieldName(), 'Plantas');

      await fireEvent.press(screen.getByLabelText('Cerrar'));

      await waitFor(() => expect(sheetOpen()).toBe(false));
      expect(createMock).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.queryByText('Cancelar')).toBeNull();
      expect(screen.getByText('Alimentación')).toBeOnTheScreen();
      expect(screen.getByLabelText('Agregar categoría')).toBeOnTheScreen();
    });

    it('CA-RF10-F08 la hoja no tiene botón "Cancelar": solo la ✕', async () => {
      await openSheet();

      expect(screen.queryByText('Cancelar')).toBeNull();
      expect(screen.getByLabelText('Cerrar')).toBeOnTheScreen();
    });
  });

  describe('validación del nombre antes de llamar al backend', () => {
    it.each([
      ['vacío', ''],
      ['solo con espacios', '    '],
    ])('CA-RF10-F09 un nombre %s no se envía y avisa', async (_case, name) => {
      await openSheet();

      await writeAndSave(name);

      expect(await screen.findByText(TEXT_VALIDATION_EMPTY)).toBeOnTheScreen();
      expect(sheetOpen()).toBe(true);
      expect(createMock).not.toHaveBeenCalled();
    });

    it('CA-RF10-F10 un nombre de 41 caracteres no se envía y avisa', async () => {
      await openSheet();

      await writeAndSave('a'.repeat(41));

      expect(await screen.findByText(TEXT_VALIDATION_LONG)).toBeOnTheScreen();
      expect(sheetOpen()).toBe(true);
      expect(createMock).not.toHaveBeenCalled();
    });

    it('CA-RF10-F10 los espacios de los extremos no cuentan: 40 caracteres con espacios se envían', async () => {
      await openSheet();

      await writeAndSave(`  ${'a'.repeat(40)}  `);

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({
        name: 'a'.repeat(40),
        type: 'EXPENSE',
        icon: 'TAG',
      });
      expect(screen.queryByText(TEXT_VALIDATION_LONG)).toBeNull();
    });

    it('CA-RF10-F10 un nombre de un solo carácter es válido', async () => {
      await openSheet();

      await writeAndSave('a');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({ name: 'a', type: 'EXPENSE', icon: 'TAG' });
    });

    it.each([
      ['vacío', '', TEXT_VALIDATION_EMPTY],
      ['demasiado largo', 'a'.repeat(41), TEXT_VALIDATION_LONG],
    ])(
      'CA-RF10-F11 el aviso de nombre %s desaparece al editar el campo',
      async (_case, name, notice) => {
        await openSheet();
        await writeAndSave(name);
        await screen.findByText(notice);

        await fireEvent.changeText(fieldName(), 'Plantas');

        expect(screen.queryByText(notice)).toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
      },
    );

    it('CA-RF10-F27 un nombre igual al de una categoría de la lista se envía igual: decide el backend', async () => {
      await openSheet();

      await writeAndSave('Alimentación');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({
        name: 'Alimentación',
        type: 'EXPENSE',
        icon: 'TAG',
      });
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  describe('guardando: carga y doble toque (RNF-02)', () => {
    it('CA-RF10-F12 mientras el backend no responde "Guardar" muestra un indicador, no se puede tocar de nuevo y la hoja sigue abierta', async () => {
      const response = pending<Category>();
      createMock.mockReturnValueOnce(response.promise);
      await openSheet();

      await writeAndSave('Plantas');

      expect(screen.queryByText('Guardar')).toBeNull();
      expect(sheetOpen()).toBe(true);
      expect(createMock).toHaveBeenCalledTimes(1);
      await act(async () => response.resolvePromise({ ...plants }));
    });

    it('CA-RF10-F13 dos toques seguidos en "Guardar" envían una sola solicitud con una sola clave', async () => {
      const response = pending<Category>();
      createMock.mockReturnValueOnce(response.promise);
      await openSheet();
      await fireEvent.changeText(fieldName(), 'Plantas');
      const button = save();

      await fireEvent.press(button);
      await fireEvent.press(button);

      expect(createMock).toHaveBeenCalledTimes(1);
      await act(async () => response.resolvePromise({ ...plants }));
      expect(createMock).toHaveBeenCalledTimes(1);
    });

    it('CA-RF10-F14 cada acción nueva lleva su propia clave, aunque los datos sean iguales', async () => {
      await openSheet();
      await writeAndSave('Plantas');
      await waitFor(() => expect(sheetOpen()).toBe(false));

      await fireEvent.press(buttonAdd());
      await screen.findByText('Nueva categoría');
      await writeAndSave('Plantas');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      const [first, second] = keysUsed();
      expect(first).toMatch(UUID);
      expect(second).toMatch(UUID);
      expect(second).not.toBe(first);
      expect(createMock.mock.calls[1][0]).toEqual(createMock.mock.calls[0][0]);
    });
  });

  describe('al crear con éxito', () => {
    it('CA-RF10-F15 se cierra la hoja, no hay avisos y la categoría nueva queda elegida', async () => {
      const onSelect = await openSheet();

      await writeAndSave('Plantas');

      await waitFor(() => expect(sheetOpen()).toBe(false));
      expect(screen.queryByRole('alert')).toBeNull();
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(plants);
    });

    it('CA-RF10-F15 la categoría nueva aparece en la lista con la etiqueta "Personal", sin volver a pedir la lista', async () => {
      await openSheet();
      expect(screen.getAllByText('Personal')).toHaveLength(1);

      await writeAndSave('Plantas');

      expect(await screen.findByLabelText('Plantas')).toBeOnTheScreen();
      expect(screen.getAllByText('Personal')).toHaveLength(2);
      expect(listMock).toHaveBeenCalledTimes(1);
    });

    it('CA-RF10-F15 se usa lo que devolvió el 201 aunque el backend lo normalice (por ejemplo, sin espacios)', async () => {
      createMock.mockResolvedValueOnce({ ...plants, name: 'Plantas del patio', id: 'c21' });
      const onSelect = await openSheet();

      await writeAndSave('  plantas del patio ');

      expect(await screen.findByLabelText('Plantas del patio')).toBeOnTheScreen();
      expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'c21' }));
    });
  });

  describe('errores al guardar', () => {
    it.each([
      ['el mensaje de nombre repetido', 'Ya existe una categoría con ese nombre'],
      ['otro mensaje del backend', 'La petición ya se está procesando: espera su resultado'],
    ])(
      'CA-RF10-F16 un 409 con %s avisa que el nombre está repetido y permite corregir',
      async (_case, message) => {
        createMock.mockRejectedValueOnce(new ApiError(409, message));
        const onSelect = await openSheet();

        await writeAndSave('Mascotas');

        await expectInWindow(TEXT_REPEATED);
        expect(screen.queryByText(message)).toBeNull();
        expect(sheetOpen()).toBe(true);
        expect(fieldName()).toHaveDisplayValue('Mascotas');
        expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
        expect(onSelect).not.toHaveBeenCalled();
      },
    );

    it('CA-RF10-F17 sin conexión avisa, conserva el nombre y reintenta con la misma clave hasta lograrlo', async () => {
      createMock.mockRejectedValueOnce(new NetworkError());
      const onSelect = await openSheet();

      await writeAndSave('Plantas');

      await expectInWindow(TEXT_NETWORK);
      expect(sheetOpen()).toBe(true);
      expect(fieldName()).toHaveDisplayValue('Plantas');

      await fireEvent.press(save());

      await waitFor(() => expect(sheetOpen()).toBe(false));
      expect(createMock).toHaveBeenCalledTimes(2);
      expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
      expect(createMock.mock.calls[1][0]).toEqual(createMock.mock.calls[0][0]);
      expect(screen.queryByText(TEXT_NETWORK)).toBeNull();
      expect(onSelect).toHaveBeenCalledWith(plants);
    });

    it.each([400, 422, 500])(
      'CA-RF10-F18 ante un %s muestra el mensaje general, sin textos del backend, y reintenta con la misma clave',
      async (status) => {
        createMock.mockRejectedValueOnce(
          new ApiError(status, 'nombre debe tener máximo 40 caracteres'),
        );
        await openSheet();

        await writeAndSave('Plantas');

        await expectInWindow(TEXT_GENERAL);
        expect(screen.queryByText(/máximo 40 caracteres/)).toBeNull();
        expect(sheetOpen()).toBe(true);
        expect(fieldName()).toHaveDisplayValue('Plantas');

        await fireEvent.press(save());

        await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
        expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
      },
    );

    it.each([
      ['falta de conexión', () => new NetworkError(), TEXT_NETWORK],
      ['un nombre repetido (409)', () => new ApiError(409, 'x'), TEXT_REPEATED],
      ['un error del servidor (500)', () => new ApiError(500, 'x'), TEXT_GENERAL],
    ])(
      'CA-RF10-F19 si el primer intento falló por %s y el usuario cambia el nombre, es una acción nueva con otra clave',
      async (_case, error, notice) => {
        createMock.mockRejectedValueOnce(error());
        await openSheet();
        await writeAndSave('Plantas');
        await expectInWindow(notice);

        await writeAndSave('Jardín');

        await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
        expect(createMock.mock.calls[1][0]).toEqual({
          name: 'Jardín',
          type: 'EXPENSE',
          icon: 'TAG',
        });
        expect(createMock.mock.calls[1][1]).toMatch(UUID);
        expect(createMock.mock.calls[1][1]).not.toBe(createMock.mock.calls[0][1]);
      },
    );

    it('CA-RF10-F20 ante un 401 la hoja no muestra un aviso de error propio', async () => {
      createMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
      await openSheet();

      await writeAndSave('Plantas');

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByText('Guardar')).not.toBeNull());
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  describe('accesibilidad y lenguaje (RNF-04, RNF-06)', () => {
    it('CA-RF10-F21 el campo se anuncia como "Nombre", los botones tienen su nombre y los avisos son alertas', async () => {
      await openList();
      expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
      await fireEvent.press(buttonAdd());
      await screen.findByText('Nueva categoría');

      expect(screen.getByLabelText('Nombre')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Guardar' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();

      await fireEvent.press(save());
      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_VALIDATION_EMPTY);
    });

    it.each([
      ['validación', null, ''],
      ['nombre repetido', new ApiError(409, 'Ya existe una categoría con ese nombre'), 'Plantas'],
      ['sin conexión', new NetworkError(), 'Plantas'],
      ['error del servidor', new ApiError(500, 'Internal server error'), 'Plantas'],
    ])(
      'CA-RF10-F22 el aviso de %s no usa términos técnicos ni contables',
      async (_case, error, name) => {
        if (error) createMock.mockRejectedValueOnce(error);
        await openSheet();

        await writeAndSave(name);

        // El error de un campo va debajo del campo; el de guardar, en la ventana de fallo
        const shown = error
          ? await screen.findByTestId('failure-window')
          : await screen.findByRole('alert');
        expect(shown).not.toHaveTextContent(
          /409|422|500|400|idempotenc|payload|INCOME|EXPENSE|ApiError|NetworkError|internal server/i,
        );
        expect(shown).toHaveTextContent(/categoría|nombre|internet|servidor/i);
      },
    );
  });

  // criteria/08-codigos-de-error.md
  describe('códigos de error', () => {
    async function fail(failure: Error) {
      createMock.mockRejectedValueOnce(failure);
      await openSheet();
      await writeAndSave('Plantas');
      await screen.findAllByRole('alert');
    }

    async function retry() {
      await dismissWindow();
      await fireEvent.press(save());
      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
    }

    it('CA-RNF04-07 si todavía se está guardando pide esperar, no dice que está repetida, y reintenta con la misma clave', async () => {
      await fail(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

      await expectInWindow(
        'Tu categoría todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
      );
      expect(fieldName()).toHaveDisplayValue('Plantas');
      await retry();
      expect(keysUsed()[1]).toBe(keysUsed()[0]);
    });

    it('CA-RNF04-08 si la clave ya se usó muestra el texto general y el siguiente intento lleva otra clave', async () => {
      await fail(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

      await expectInWindow(TEXT_GENERAL);
      expect(fieldName()).toHaveDisplayValue('Plantas');
      await retry();
      expect(keysUsed()[1]).toMatch(UUID);
      expect(keysUsed()[1]).not.toBe(keysUsed()[0]);
    });

    it('CA-RNF04-09 con CATEGORIA_DUPLICADA dice que el nombre está repetido', async () => {
      await fail(
        withCode(
          409,
          'CATEGORY_ALREADY_EXISTS',
          'x',
          'Usa otro nombre o la categoría que ya existe',
        ),
      );

      await expectInWindow(TEXT_REPEATED);
    });

    it.each(WITH_GENERAL_TEXT)(
      '%s con %s muestra el texto general, sin lo que manda el servidor, y reintenta con la misma clave',
      async (_id, _code, failure) => {
        await fail(failure);

        expect(screen.getByTestId('failure-window')).not.toHaveTextContent(CODES_AND_JARGON);
        await expectInWindow(TEXT_GENERAL);
        await retry();
        expect(keysUsed()[1]).toBe(keysUsed()[0]);
      },
    );

    it('CA-RNF04-18 con un 409 sin texto propio muestra el message y el action, no que está repetida', async () => {
      await fail(unknown());

      await expectInWindow(MESSAGE_AND_ACTION);
      expect(sheetOpen()).toBe(true);
      expect(fieldName()).toHaveDisplayValue('Plantas');
      await retry();
    });

    it('CA-RNF04-18 y CA-RNF04-19 sin action muestra solo el message, sin "undefined", "null" ni el code', async () => {
      await fail(unknownWithoutAction());

      await expectInWindow(ONLY_MESSAGE);
      expect(textsInOrder().join(' ')).not.toMatch(CODES_AND_JARGON);
    });

    it.each([
      ['IDEMPOTENCY_IN_PROGRESS', 409],
      ['IDEMPOTENCY_KEY_REUSED', 422],
      ['CATEGORY_ALREADY_EXISTS', 409],
      ['VALIDATION_ERROR', 400],
      ['INTERNAL_ERROR', 500],
    ])(
      'CA-RNF04-19 el aviso de %s es una alerta sin códigos ni términos técnicos',
      async (code, status) => {
        await fail(withCode(status, code));

        expect(screen.getByTestId('failure-window')).not.toHaveTextContent(CODES_AND_JARGON);
        expect(textsInOrder().join(' ')).not.toMatch(CODES_AND_JARGON);
      },
    );
  });
});
