import Transactions from '@/app/transactions';
import { LatestTransactions } from '@/components/home/latest-transactions';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { render, screen } from '@testing-library/react-native';
import { circleOf, iconId, iconsOfRow, strokeOf } from './helpers/category-icons';

// El icono en Movimientos y en los últimos movimientos del Inicio (criteria/22-category-icons.md, #170).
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
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
}));

const DARK_STROKE = '#090C11';
const WHITE = '#FFFFFF';
const GRAY_CIRCLE = 'bg-muted';

const category = (name: string, type: 'INCOME' | 'EXPENSE', icon: unknown) =>
  ({ id: `c-${name}`, name, type, isDefault: false, systemKey: null, icon }) as never;

function transaction(id: string, changes: Partial<ListedTransaction>): ListedTransaction {
  return {
    id,
    type: 'EXPENSE',
    amount: 45000,
    date: '2026-12-01',
    categoryId: 'c1',
    category: category('Alimentación', 'EXPENSE', 'FOOD'),
    paymentMethod: 'DEBIT',
    description: id,
    flowType: 'REGULAR',
    createdAt: '2026-12-01T15:00:00.000Z',
    ...changes,
  };
}

const income = transaction('Sueldo', {
  type: 'INCOME',
  category: category('Salario', 'INCOME', 'SALARY'),
});
const expense = transaction('Vacuna', { category: category('Mascotas', 'EXPENSE', 'PET') });
const cardPayment = transaction('Pago Visa', { flowType: 'CARD_PAYMENT', category: null });
const borrowed = transaction('Avance', {
  type: 'INCOME',
  flowType: 'BORROWED_MONEY',
  category: null,
});

const VIEWS = [
  [
    'Movimientos',
    async (items: ListedTransaction[]) => {
      jest.mocked(listTransactions).mockResolvedValue({ items, nextCursor: null });
      await render(<Transactions />);
      await screen.findByText(items[0].description);
    },
  ],
  [
    'Inicio',
    async (items: ListedTransaction[]) => {
      await render(
        <LatestTransactions
          source={{
            loading: false,
            failure: null,
            reload: jest.fn(),
            data: { items, nextCursor: null },
          }}
        />,
      );
    },
  ],
] as const;

beforeEach(() => {
  mockScheme = 'light';
});

describe.each(VIEWS)('%s', (_, show) => {
  it.each(['light', 'dark'] as const)(
    'CA-RF06-198 en tema %s el ingreso lleva su icono con trazo oscuro en el círculo amarillo',
    async (scheme) => {
      mockScheme = scheme;
      await show([income]);

      expect(iconsOfRow('Sueldo')).toEqual([iconId('SALARY')]);
      expect(circleOf(iconId('SALARY'))).toContain('bg-primary');
      expect(strokeOf(iconId('SALARY'))).toBe(DARK_STROKE);
    },
  );

  it.each([
    ['light', DARK_STROKE],
    ['dark', WHITE],
  ] as const)(
    'CA-RF06-199 en tema %s el egreso lleva su icono en el círculo gris con trazo %s',
    async (scheme, stroke) => {
      mockScheme = scheme;
      await show([expense]);

      expect(iconsOfRow('Vacuna')).toEqual([iconId('PET')]);
      expect(circleOf(iconId('PET'))).toContain(GRAY_CIRCLE);
      expect(strokeOf(iconId('PET'))).toBe(stroke);
    },
  );

  it('CA-RF06-200 el pago de tarjeta lleva el icono de tarjetas', async () => {
    await show([cardPayment]);

    expect(iconsOfRow('Pago Visa')).toEqual(['icon-cards']);
  });

  it('CA-RF06-201 el dinero recibido, sin categoría, lleva la etiqueta', async () => {
    await show([borrowed]);

    expect(iconsOfRow('Avance')).toEqual([iconId('TAG')]);
    expect(circleOf(iconId('TAG'))).toContain('bg-primary');
  });

  it.each([
    ['sin icon', undefined],
    ['con una clave desconocida', 'ROCKET'],
  ])(
    'CA-RF06-202 una categoría %s lleva la etiqueta y la fila se sigue leyendo',
    async (__, icon) => {
      await show([transaction('Taxi', { category: category('Transporte', 'EXPENSE', icon) })]);

      expect(iconsOfRow('Taxi')).toEqual([iconId('TAG')]);
      expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
    },
  );
});
