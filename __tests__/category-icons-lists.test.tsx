import Categories from '@/app/categories';
import NewTransaction from '@/app/new-transaction';
import { CategoryStep } from '@/components/register/category-step';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { listCategories, type Category } from '@/lib/api/categories';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { leaveClock, useClock, FOOD } from './helpers/card-purchase';
import { iconId, iconsOfRow } from './helpers/category-icons';
import { DESKTOP, MOBILE, PET, serve, setWidth, TRANSPORT } from './helpers/register-desktop';

// El icono en las listas de categorías (criteria/22-category-icons.md, #170).
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  usePathname: () => '/categories',
  Redirect: () => null,
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const listMock = jest.mocked(listCategories);
const HIDDEN = { includeHiddenElements: true };

// El icono no coincide a propósito con el nombre ni con `systemKey`: se dibuja la clave que llega
const withIcon = (category: Category, icon: unknown) => ({ ...category, icon }) as Category;
const CATEGORIES = [withIcon(FOOD, 'GIFT'), withIcon(TRANSPORT, 'PHONE'), withIcon(PET, 'TRAVEL')];
const EXPECTED = [
  ['Alimentación', 'GIFT'],
  ['Transporte', 'PHONE'],
  ['Mascotas', 'TRAVEL'],
];

const iconIn = (name: string | RegExp, key: string) =>
  within(screen.getByRole('button', { name })).getByTestId(iconId(key), HIDDEN);

function expectIconPerRow() {
  for (const [name, key] of EXPECTED) expect(iconIn(name, key)).toBeTruthy();
}

const step = () => render(<CategoryStep type="EXPENSE" onSelect={jest.fn()} onBack={jest.fn()} />);

beforeEach(() => {
  serve();
  listMock.mockResolvedValue(CATEGORIES);
  setWidth(MOBILE);
});

it('CA-RF10-F28 en el paso de categoría cada fila muestra el icono que manda el backend', async () => {
  await step();
  await screen.findByText('Alimentación');

  expectIconPerRow();
});

it('CA-RF10-F29 en el formulario de escritorio cada categoría muestra su icono', async () => {
  useClock();
  setWidth(DESKTOP);
  try {
    await render(<NewTransaction />);
    await screen.findByText('Alimentación');

    expectIconPerRow();
  } finally {
    leaveClock();
  }
});

it('CA-RF10-F30 al editar un movimiento la lista de categorías muestra sus iconos', async () => {
  await render(
    <EditTransactionSheet
      variant="panel"
      onClose={jest.fn()}
      onChanged={jest.fn()}
      item={{
        id: 't1',
        type: 'EXPENSE',
        amount: 45000,
        date: '2026-12-01',
        categoryId: FOOD.id,
        category: CATEGORIES[0],
        paymentMethod: 'DEBIT',
        description: 'Almuerzo',
        flowType: 'REGULAR',
        createdAt: '2026-12-01T15:00:00.000Z',
      }}
    />,
  );

  await fireEvent.press(screen.getByLabelText(/^Categoría/));
  await screen.findByText('Mascotas');

  expect(iconIn('Transporte', 'PHONE')).toBeTruthy();
  expect(iconIn('Mascotas', 'TRAVEL')).toBeTruthy();
});

it('CA-RF11-F22 en «Mis categorías» las propias y las generales muestran su icono', async () => {
  await render(<Categories />);
  await screen.findByText('Alimentación');

  expect(iconIn('Mascotas, 12 movimientos', 'TRAVEL')).toBeTruthy();
  expect(iconsOfRow('Alimentación')).toEqual([iconId('GIFT')]);
  expect(iconsOfRow('Transporte')).toEqual([iconId('PHONE')]);
  expect(screen.queryByRole('button', { name: /Alimentación/ })).toBeNull();
});

it.each([
  ['sin icon', undefined],
  ['con icon null', null],
  ['con una clave desconocida', 'ROCKET'],
  ['con una clave que parece propiedad de objeto', 'toString'],
])('CA-RF10-F31 una categoría %s muestra la etiqueta y se puede elegir', async (_, icon) => {
  listMock.mockResolvedValue([withIcon(FOOD, icon)]);
  const onSelect = jest.fn();
  await render(<CategoryStep type="EXPENSE" onSelect={onSelect} onBack={jest.fn()} />);
  await screen.findByText('Alimentación');

  expect(iconIn('Alimentación', 'TAG')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Alimentación' }));

  expect(onSelect).toHaveBeenCalledTimes(1);
});
