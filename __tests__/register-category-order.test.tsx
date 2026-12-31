import NewTransaction from '@/app/new-transaction';
import { createCategory, listCategories, type Category } from '@/lib/api/categories';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { writeValue } from './helpers/card-purchase';
import { DESKTOP, MOBILE, setWidth } from './helpers/register-desktop';

// Categorías del registro por uso (criteria/15-metodo-y-orden.md, CA-RF06-141 a 145, issue #150).
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));

const category = (name: string, usageCount: number, isDefault = true) => ({
  id: `cat-${name}`,
  name,
  type: 'EXPENSE' as const,
  isDefault,
  systemKey: null,
  icon: 'TAG' as const,
  entries: usageCount,
  usageCount,
});
// Como las manda el backend: generales primero y por nombre no alfabético a propósito
const RECEIVED = [
  category('Alimentación', 2),
  category('Hogar', 0),
  category('Salud', 5),
  category('Transporte', 2),
  category('Mascotas', 9, false),
];
const BY_USE = ['Mascotas', 'Salud', 'Alimentación', 'Transporte', 'Hogar'];

const serveCategories = (list: Category[]) => jest.mocked(listCategories).mockResolvedValue(list);
/** Los nombres de las categorías ofrecidas, en el orden en que se ven. */
const shown = () =>
  screen
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel as string)
    .filter((label) => [...BY_USE, 'Aseo'].includes(label));

async function openStep() {
  setWidth(MOBILE);
  await render(<NewTransaction />);
  await writeValue('45000');
  await screen.findByRole('button', { name: 'Alimentación' });
}

beforeEach(() => {
  serveCategories(RECEIVED);
});
afterAll(() => setWidth(MOBILE));

it('CA-RF06-141 en móvil salen de mayor a menor uso, generales y propias mezcladas', async () => {
  await openStep();

  expect(shown()).toEqual(BY_USE);
});

it('CA-RF06-142 en empate conservan el orden recibido', async () => {
  serveCategories([
    category('Transporte', 0),
    category('Alimentación', 0),
    category('Salud', 1),
    category('Hogar', 0),
  ]);
  await openStep();

  expect(shown()).toEqual(['Salud', 'Transporte', 'Alimentación', 'Hogar']);
});

it('CA-RF06-143 en escritorio salen en el mismo orden', async () => {
  setWidth(DESKTOP);
  await render(<NewTransaction />);
  await screen.findByRole('button', { name: 'Alimentación' });

  expect(shown()).toEqual(BY_USE);
});

it('CA-RF06-144 el buscador conserva el orden por uso', async () => {
  await openStep();

  await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'al');

  expect(shown()).toEqual(['Salud', 'Alimentación']);
});

it('CA-RF06-145 la categoría creada desde el registro queda elegida', async () => {
  const created = category('Aseo', 0, false);
  jest.mocked(createCategory).mockImplementation(async () => {
    // Desde ahora el backend también la lista
    serveCategories([...RECEIVED, created]);
    return created;
  });
  await openStep();

  await fireEvent.press(screen.getByRole('button', { name: 'Agregar categoría' }));
  await fireEvent.changeText(await screen.findByLabelText('Nombre'), 'Aseo');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  await screen.findByText('¿Cómo pagaste?');
  await fireEvent.press(screen.getByRole('button', { name: 'Atrás' }));
  await screen.findByRole('button', { name: 'Aseo', selected: true });

  expect(shown()).toEqual([...BY_USE, 'Aseo']);
});
