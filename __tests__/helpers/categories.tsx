import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  type Category,
  type TransactionType,
} from '@/lib/api/categories';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { button } from './cards';

// Ayudas de las pruebas de "Mis categorías" (criteria/02-categorias-gestion.md). No son pruebas: Jest solo corre
// los archivos *.test.ts(x). Cada archivo de prueba simula `expo-router` y `@/lib/api/categories`.

export const TEXT = {
  loading: 'Cargando tus categorías',
  noteGeneral: 'Las categorías generales son de Aequo y no se pueden editar.',
  withoutOwn: 'Todavía no tienes categorías propias.',
  errorLoad: 'No pudimos cargar tus categorías. Inténtalo de nuevo en unos minutos.',
  empty: 'Escribe un nombre para la categoría.',
  long: 'El nombre puede tener hasta 40 letras.',
  repeated: 'Ya existe una categoría con ese nombre. Prueba con otro.',
  errorSave: 'No pudimos guardar la categoría. Revisa el nombre e inténtalo de nuevo.',
  isResourceGone: 'Esta categoría ya no existe.',
  errorDelete: 'No pudimos eliminar la categoría. Inténtalo de nuevo en unos minutos.',
};

// Palabras que el usuario nunca debe leer (RNF-04)
export const TECHNICAL =
  /isDefault|idempoten|payload|ApiError|NetworkError|internal server|forbidden|\b(400|403|404|409|500)\b/i;

// Clave del backend de las generales (las personales llevan null)
const SYSTEM_KEYS: Record<string, NonNullable<Category['systemKey']>> = {
  Alimentación: 'FOOD',
  Transporte: 'TRANSPORT',
  Hogar: 'HOME',
  Salud: 'HEALTH',
  'Otros egresos': 'OTHER_EXPENSES',
  'Otros ingresos': 'OTHER_INCOME',
  Salario: 'SALARY',
};

const category = (
  id: string,
  name: string,
  type: TransactionType,
  isDefault: boolean,
  entries = 0,
  icon = (isDefault ? (SYSTEM_KEYS[name] ?? 'TAG') : 'TAG') as Category['icon'],
): Category => ({
  id,
  icon,
  name,
  type,
  isDefault,
  systemKey: isDefault ? (SYSTEM_KEYS[name] ?? null) : null,
  entries,
  usageCount: 0,
});

export const PETS = category('c-mascotas', 'Mascotas', 'EXPENSE', false, 12, 'PET');
export const GYM = category('c-gimnasio', 'Gimnasio', 'EXPENSE', false, 4);
export const FREELANCE = category('c-freelance', 'Freelance', 'INCOME', false, 3);

// Como el backend: primero las generales. El orden no es alfabético a propósito: la pantalla no reordena.
export const GENERAL_EXPENSE = [
  'Alimentación',
  'Transporte',
  'Hogar',
  'Salud',
  'Otros egresos',
].map((name, i) => category(`g-e${i}`, name, 'EXPENSE', true, i === 0 ? 7 : 0));
export const GENERAL_INCOME = ['Salario', 'Otros ingresos'].map((name, i) =>
  category(`g-i${i}`, name, 'INCOME', true),
);

export const ALL = [...GENERAL_EXPENSE, PETS, GYM, ...GENERAL_INCOME, FREELANCE];

/** Un backend de mentira con estado: lo que se crea, renombra o elimina se ve en la siguiente consulta. */
export function createServer(initials: Category[] = ALL) {
  let items = [...initials];
  const removeMock = (id: string) => {
    items = items.filter((c) => c.id !== id);
  };
  jest
    .mocked(listCategories)
    .mockImplementation(async (type) => items.filter((c) => !type || c.type === type));
  jest.mocked(createCategory).mockImplementation(async (data) => {
    const newItem = category('c-nueva', data.name, data.type, false, 0, data.icon);
    items = [...items, newItem];
    return newItem;
  });
  jest.mocked(renameCategory).mockImplementation(async (id, changes) => {
    items = items.map((c) => (c.id === id ? { ...c, ...changes } : c));
    return items.find((c) => c.id === id)!;
  });
  jest.mocked(deleteCategory).mockImplementation(async (id) => removeMock(id));
  return { removeMock };
}

export function resetAdapter() {
  [listCategories, createCategory, renameCategory, deleteCategory].forEach((f) =>
    jest.mocked(f).mockReset(),
  );
}

/** Muestra la pantalla sin esperar a que cargue. */
export async function mount() {
  // require diferido: mientras la pantalla no exista, falla cada prueba por su cuenta y no el archivo entero
  const Categories = require('@/app/categories').default;
  return render(<Categories />);
}

export const loaded = () => screen.findByText(TEXT.noteGeneral);

export async function show(initials?: Category[]) {
  const server = createServer(initials);
  await mount();
  await loaded();
  return server;
}

export const row = (name: string, entries: number) =>
  button(`${name}, ${entries} ${entries === 1 ? 'movimiento' : 'movimientos'}`);

export const fieldName = () => screen.getByLabelText('Nombre');

export async function viewIncome() {
  await fireEvent.press(button('Ingresos'));
  await screen.findByText('Salario');
}

/** Toca la fila de una categoría propia y espera la hoja "Editar categoría". */
export async function openEdit(name = 'Mascotas', entries = 12) {
  await fireEvent.press(row(name, entries));
  await screen.findByText('Editar categoría');
}

export const write = (name: string) => fireEvent.changeText(fieldName(), name);
