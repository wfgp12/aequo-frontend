import { fireEvent, screen } from 'expo-router/testing-library';
import { MOBILE, resetApp, textsInOrder } from './helpers/navigation';
import { SPANISH_MARKS } from './helpers/english';
import {
  gate,
  homeBackend,
  openHome,
  serverError,
  transactionsBody,
  tx,
  useSeptember,
} from './helpers/home';

// El Inicio en inglés (criteria/03-inicio.md, CA-RF20-58 y D9): con el dispositivo en inglés, todos los textos salen del
// diccionario en inglés y no queda ninguno en español.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

const fetchMock = jest.fn();

// Palabras en español sin tilde, que SPANISH_MARKS no detecta
const SPANISH_WORDS =
  /Reintentar|Cargando|No pudimos|Hola|Ingresos|Egresos|Balance del|Ahorro|Tarjetas|Préstamos|Mes anterior|Rango|movimientos/;

const spanishLeft = () => {
  const text = textsInOrder().join(' | ');
  return SPANISH_MARKS.test(text) || SPANISH_WORDS.test(text);
};

const food = {
  id: 'c1',
  name: 'Food',
  type: 'EXPENSE' as const,
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
};

describe('Inicio en inglés', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock, {
      transactions: transactionsBody([
        tx('t1', { description: 'Groceries', amount: 45000, date: '2026-09-17', category: food }),
      ]),
    });
  });

  it('CA-RF20-58 el modo Mes sale en inglés', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('Hi, Ana Prueba')).toBeOnTheScreen();
    await screen.findByText('Groceries');
    [
      "This month's balance",
      'Income',
      'Expenses',
      'Debt you owe',
      "This month's savings",
      'See detailed reports →',
      'Latest transactions',
      'See all',
      'September 2026',
      'Month',
      'Range',
    ].forEach((text) => expect(screen.getByText(text)).toBeOnTheScreen());
    // CAMBIA con #134: «Cards» y «Loans» salen dos veces, la fila de la cifra de la deuda y el acceso (antes, una)
    ['Cards', 'Loans'].forEach((text) => expect(screen.getAllByText(text)).toHaveLength(2));
    expect(screen.getByText(/^\+ ?Income$/)).toBeOnTheScreen();
    expect(screen.getByText(/^[−-] ?Expense$/)).toBeOnTheScreen();
    expect(screen.getByText('August: $ 1.116.071')).toBeOnTheScreen();
    expect(screen.getByText('37% of income')).toBeOnTheScreen();
    expect(screen.getByText('83% of your $ 1.500.000 goal')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeOnTheScreen();
    expect(spanishLeft()).toBe(false);
  });

  it('CA-RF20-58 el modo Rango sale en inglés', async () => {
    await openHome(MOBILE);
    await screen.findByText('Groceries');
    await fireEvent.press(screen.getByRole('tab', { name: 'Range' }));

    expect(await screen.findByText('Balance for the period')).toBeOnTheScreen();
    ['3 months', '6 months', '12 months', 'July – September 2026'].forEach((text) =>
      expect(screen.getByText(text)).toBeOnTheScreen(),
    );
    expect(spanishLeft()).toBe(false);
  });

  it('CA-RF20-58 el vacío total sale en inglés', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody([]) });
    await openHome(MOBILE);

    expect(await screen.findByText('You have no transactions yet')).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Add your first income or expense and you'll see your balance, your savings and how your month is going here.",
      ),
    ).toBeOnTheScreen();
    expect(spanishLeft()).toBe(false);
  });

  it('CA-RF20-58 el esqueleto de la primera carga sale en inglés (D18)', async () => {
    homeBackend(fetchMock, { transactions: () => gate(transactionsBody()).promise });
    await openHome(MOBILE);

    expect(await screen.findByText('Hi, Ana Prueba')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Loading your summary')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cargando tu resumen')).toBeNull();
    expect(spanishLeft()).toBe(false);
  });

  it('CA-RF20-58 los avisos de carga y de error salen en inglés', async () => {
    homeBackend(fetchMock, {
      period: serverError(),
      indicators: serverError(),
      savings: serverError(),
      transactions: serverError(),
    });
    await openHome(MOBILE);

    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    await screen.findByText("This month's balance");
    expect(screen.getAllByRole('alert')).toHaveLength(5);
    expect(screen.queryByText(/Fallo interno|INTERNAL_ERROR/)).toBeNull();
    expect(spanishLeft()).toBe(false);
  });
});
