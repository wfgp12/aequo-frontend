import { CategoryList } from '@/components/categories/category-list';
import { EditCategorySheet } from '@/components/categories/edit-category-sheet';
import { NewCategorySheet } from '@/components/categories/new-category-sheet';
import {
  createCategory,
  listCategories,
  renameCategory,
  type Category,
} from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { button, NETWORK, pending } from './helpers/cards';
import { openEdit, PETS, resetAdapter, row, show, write } from './helpers/categories';
import { ICON_KEYS, iconId, strokeOf } from './helpers/category-icons';
import { classesOf, drawn } from './helpers/jsx-spy';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Elegir el icono de una categoría propia (criteria/22-category-icons.md, #170).
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);
let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const createMock = jest.mocked(createCategory);
const renameMock = jest.mocked(renameCategory);
const HIDDEN = { includeHiddenElements: true };

const NAMES = {
  TAG: 'etiqueta',
  FOOD: 'comida',
  TRANSPORT: 'transporte',
  HOME: 'hogar',
  HEALTH: 'salud',
  SALARY: 'dinero',
  OTHER_EXPENSES: 'puntos',
  OTHER_INCOME: 'signo más',
  PET: 'mascotas',
  GIFT: 'regalo',
  EDUCATION: 'estudio',
  TRAVEL: 'viajes',
  CLOTHING: 'ropa',
  PHONE: 'teléfono',
  LEISURE: 'ocio',
};
type Key = keyof typeof NAMES;

/** La opción del selector. Se busca sin distinguir mayúsculas en el nombre. */
const option = (key: Key) =>
  screen.getByRole('button', { name: new RegExp(`^${NAMES[key]}$`, 'i') });

const selected = () =>
  ICON_KEYS.filter((key) => option(key).props.accessibilityState?.selected === true);

const choose = (key: Key) => fireEvent.press(option(key));

/** Las clases de la opción y de lo que lleva dentro, como se dibujaron por última vez. */
function classesInside(key: Key) {
  const label = option(key).props.accessibilityLabel;
  const all = (props: any): string[] => [
    ...classesOf(props),
    ...[props?.children]
      .flat(Infinity)
      .flatMap((child: any) => (child?.props ? all(child.props) : [])),
  ];
  return all(drawn.filter((p) => p.accessibilityLabel === label && p.onPress).at(-1));
}

const newSheet = () =>
  render(<NewCategorySheet type="EXPENSE" onClose={jest.fn()} onCreated={jest.fn()} />);

const editSheet = (icon: unknown = 'PET') =>
  render(
    <EditCategorySheet
      category={{ ...PETS, icon } as Category}
      onClose={jest.fn()}
      onChanged={jest.fn()}
    />,
  );

const save = () => fireEvent.press(button('Guardar'));
const sent = () => createMock.mock.calls.map(([data]) => data);
const keys = () => createMock.mock.calls.map(([, key]) => key);

beforeEach(() => {
  mockScheme = 'light';
  drawn.length = 0;
  resetAdapter();
  createMock.mockResolvedValue({ ...PETS, id: 'c-nueva' });
  renameMock.mockResolvedValue(PETS);
});

describe('Nueva categoría: el selector de iconos', () => {
  it('CA-RF10-F32 muestra las 15 opciones con su dibujo y solo la etiqueta elegida', async () => {
    await newSheet();

    for (const key of ICON_KEYS) {
      expect(within(option(key)).getByTestId(iconId(key), HIDDEN)).toBeTruthy();
    }
    expect(selected()).toEqual(['TAG']);
  });

  it.each(['light', 'dark'] as const)(
    'CA-RF10-F33 en tema %s la elegida va en amarillo, con borde y dibujo oscuros, y se anuncia',
    async (scheme) => {
      mockScheme = scheme;
      await newSheet();

      await choose('TRAVEL');

      expect(selected()).toEqual(['TRAVEL']);
      expect(option('TRAVEL')).toBeSelected();
      expect(option('TRAVEL').props['aria-pressed']).toBe(true);
      expect(classesInside('TRAVEL')).toContain('bg-primary');
      // Bordes oscuros del tema que no cambian con el modo
      expect(classesInside('TRAVEL').join(' ')).toMatch(
        /border-(primary-foreground|secondary)(\s|$)/,
      );
      expect(classesInside('TAG')).not.toContain('bg-primary');
      expect(strokeOf(iconId('TRAVEL'))).toBe('#090C11');
    },
  );

  it('CA-RF10-F34 sin tocar el selector se envía icon TAG', async () => {
    await newSheet();
    await write('Plantas');

    await save();

    expect(sent()).toEqual([{ name: 'Plantas', type: 'EXPENSE', icon: 'TAG' }]);
  });

  it('CA-RF10-F34 se envía el icono elegido', async () => {
    await newSheet();
    await write('Plantas');
    await choose('LEISURE');

    await save();

    expect(sent()).toEqual([{ name: 'Plantas', type: 'EXPENSE', icon: 'LEISURE' }]);
  });

  it('CA-RF10-F35 tras un fallo conserva el icono y la clave; si cambia el icono, clave nueva', async () => {
    createMock.mockRejectedValueOnce(new NetworkError()).mockRejectedValueOnce(new NetworkError());
    await newSheet();
    await write('Plantas');
    await choose('TRAVEL');

    await save();
    await expectInWindow(NETWORK);
    expect(selected()).toEqual(['TRAVEL']);
    await save();
    await screen.findAllByRole('alert');
    await dismissWindow();
    await choose('HOME');
    await save();

    expect(sent().map((data) => (data as { icon?: string }).icon)).toEqual([
      'TRAVEL',
      'TRAVEL',
      'HOME',
    ]);
    expect(keys()[1]).toBe(keys()[0]);
    expect(keys()[2]).not.toBe(keys()[0]);
  });

  it('CA-RF10-F36 mientras guarda no cambia la opción elegida', async () => {
    const response = pending<Category>();
    createMock.mockReturnValueOnce(response.promise);
    await newSheet();
    await write('Plantas');
    await choose('TRAVEL');
    await save();

    await choose('HOME');

    expect(selected()).toEqual(['TRAVEL']);
    await act(async () => response.resolvePromise(PETS));
  });

  it('CA-RF10-F37 la categoría creada desde el selector aparece con su icono', async () => {
    jest.mocked(listCategories).mockResolvedValue([]);
    createMock.mockImplementation(async (data) => ({ ...PETS, ...data, id: 'c-nueva' }));
    await render(<CategoryList type="EXPENSE" onSelect={jest.fn()} />);
    await fireEvent.press(await screen.findByLabelText('Agregar categoría'));
    await write('Plantas');
    await choose('GIFT');

    await save();

    const created = await screen.findByRole('button', { name: 'Plantas' });
    expect(within(created).getByTestId(iconId('GIFT'), HIDDEN)).toBeTruthy();
  });
});

describe('Editar categoría: el selector de iconos', () => {
  it('CA-RF11-F23 muestra elegido el icono actual', async () => {
    await editSheet('PET');

    expect(selected()).toEqual(['PET']);
  });

  it.each([
    ['sin icon', undefined],
    ['con una clave desconocida', 'ROCKET'],
  ])('CA-RF11-F23 una categoría %s muestra la etiqueta', async (_, icon) => {
    await editSheet(icon ?? null);

    expect(selected()).toEqual(['TAG']);

    await write('Animales');
    await save();

    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'Animales' });
  });

  it('CA-RF11-F24 al cambiar solo el icono envía solo icon', async () => {
    await editSheet();
    await choose('HOME');

    await save();

    expect(renameMock).toHaveBeenCalledTimes(1);
    expect(renameMock).toHaveBeenCalledWith(PETS.id, { icon: 'HOME' });
  });

  it('CA-RF11-F24 al cambiar nombre e icono envía los dos', async () => {
    await editSheet();
    await write('Animales');
    await choose('HOME');

    await save();

    expect(renameMock).toHaveBeenCalledWith(PETS.id, { name: 'Animales', icon: 'HOME' });
  });

  it('CA-RF11-F24 si vuelve a dejar el icono actual no envía nada', async () => {
    await editSheet();
    await choose('HOME');
    await choose('PET');

    await save();

    expect(renameMock).not.toHaveBeenCalled();
  });

  it('CA-RF11-F25 en «Mis categorías» la fila muestra el icono nuevo', async () => {
    await show();
    await openEdit();
    await choose('TRAVEL');

    await save();

    await waitFor(() =>
      expect(within(row('Mascotas', 12)).getByTestId(iconId('TRAVEL'), HIDDEN)).toBeTruthy(),
    );
  });

  it('CA-RF11-F26 si falla, sigue abierta con el aviso y el icono elegido, y permite reintentar', async () => {
    renameMock.mockRejectedValueOnce(new NetworkError());
    await editSheet();
    await choose('TRAVEL');

    await save();

    await expectInWindow(NETWORK);
    expect(selected()).toEqual(['TRAVEL']);
    await save();
    expect(renameMock).toHaveBeenCalledTimes(2);
    expect(renameMock).toHaveBeenLastCalledWith(PETS.id, { icon: 'TRAVEL' });
  });
});

describe('Accesibilidad del selector', () => {
  it('CA-RNF06-23 cada opción tiene su nombre y un área de al menos 44 × 44', async () => {
    await newSheet();

    /** 44 px son 11 de Tailwind. */
    const reaches = (classes: string[], axis: 'h' | 'w') =>
      classes.some((name) => {
        const step = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-(\\d+)$`));
        const pixels = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-\\[(\\d+)px\\]$`));
        return Number(step?.[1] ?? 0) >= 11 || Number(pixels?.[1] ?? 0) >= 44;
      });
    for (const key of ICON_KEYS) {
      const label = option(key).props.accessibilityLabel;
      const classes = classesOf(
        drawn.filter((p) => p.accessibilityLabel === label && p.onPress).at(-1),
      );
      expect({ key, height: reaches(classes, 'h'), width: reaches(classes, 'w') }).toEqual({
        key,
        height: true,
        width: true,
      });
    }
  });
});
