import { fireEvent, screen } from 'expo-router/testing-library';
import { DESKTOP, MOBILE, mockBackend, openApp, resetApp, route } from './helpers/navigation';

// La navegación en inglés (criteria/03-navegacion.md, CA-RNF05-47): con el dispositivo en inglés, las barras y las
// hojas salen del diccionario de textos en inglés y no quedan textos en español.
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

const SPANISH = [
  'Inicio',
  'Movim.',
  'Más',
  'Registrar movimiento',
  'Registrar ingreso',
  'Registrar egreso',
  'Cerrar sesión',
  'Cerrar',
  'Ver perfil',
  'Cuentas y deudas',
  'Planificación',
  'Mis tarjetas',
  'Mis préstamos',
  'Presupuesto',
  'Meta de ahorro',
  'Mis categorías',
  'Ingresos recurrentes',
  'Seguridad social',
  'Movimientos',
  'Reportes',
];

describe('Navegación en inglés', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('CA-RNF05-47 en móvil, la barra inferior, la hoja de «+» y la hoja «More» salen en inglés', async () => {
    await openApp('/', { width: MOBILE });
    await screen.findByRole('tab', { name: 'Home' });

    // Barra inferior
    ['Home', 'Activity', 'Reports', 'More'].forEach((name) =>
      expect(screen.getByRole('tab', { name })).toBeOnTheScreen(),
    );
    expect(screen.getByRole('button', { name: 'Register transaction' })).toBeOnTheScreen();

    // Hoja de «+»
    await fireEvent.press(screen.getByRole('button', { name: 'Register transaction' }));
    expect(await screen.findByRole('button', { name: 'Add income' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add expense' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    // Hoja «More»
    await fireEvent.press(screen.getByRole('tab', { name: 'More' }));
    await screen.findByText('Planning');
    expect(screen.getByText('View profile')).toBeOnTheScreen();
    expect(screen.getByText('Accounts and debts')).toBeOnTheScreen();
    [
      ['My cards', 'Your cards and installment purchases'],
      ['My loans', 'What you owe other people'],
      ['Budget', 'Fixed expenses and limits'],
      ['Savings goal', 'How much you want to save each month'],
      ['My categories', 'Create and edit your categories'],
      ['Recurring income', 'Salary and other automatic income'],
      ['Social security', 'Your health and pension contributions'],
    ].forEach(([title, subtitle]) => {
      expect(screen.getByRole('link', { name: new RegExp(`^${title}`) })).toBeOnTheScreen();
      expect(screen.getByText(subtitle)).toBeOnTheScreen();
    });
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();

    // Ningún texto de la navegación queda en español
    SPANISH.forEach((text) => expect(screen.queryByText(text)).toBeNull());
    SPANISH.forEach((name) => expect(screen.queryByRole('tab', { name })).toBeNull());
  });

  it('CA-RNF05-47 en escritorio, la barra lateral sale en inglés', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Home' });

    [
      'Home',
      'Transactions',
      'Reports',
      'Categories',
      'Savings goal',
      'Cards',
      'Loans',
      'Budget',
      'Recurring income',
      'Social security',
    ].forEach((name) => expect(screen.getByRole('link', { name })).toBeOnTheScreen());
    expect(screen.getByText('View profile')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Income/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Expense/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();

    // Ningún texto de la barra queda en español
    SPANISH.forEach((text) => expect(screen.queryByText(text)).toBeNull());
    SPANISH.forEach((name) => expect(screen.queryByRole('link', { name })).toBeNull());
  });

  // Venía de idioma-acceso.test.tsx: cuando el Inicio tenía los botones de registrar, «Add income» y «Add expense»
  // abrían el registro con su tipo. Ahora están en la hoja del «+».
  it.each([
    ['Add income', 'INCOME'],
    ['Add expense', 'EXPENSE'],
  ])('CA-RF47-26 "%s" abre el registro con %s', async (name, type) => {
    await openApp('/', { width: MOBILE });
    await fireEvent.press(await screen.findByRole('button', { name: 'Register transaction' }));

    await fireEvent.press(await screen.findByRole('button', { name }));

    expect(route.path()).toBe('/new-transaction');
    expect(route.params().type).toBe(type);
  });

  it('CA-RF47-04 la navegación no ofrece ninguna opción para cambiar el idioma', async () => {
    await openApp('/', { width: MOBILE });
    await fireEvent.press(await screen.findByRole('tab', { name: 'More' }));
    await screen.findByText('Planning');

    expect(screen.queryByText(/idioma|language|english|español|spanish/i)).toBeNull();
    expect(screen.queryByLabelText(/idioma|language|english|español|spanish/i)).toBeNull();
  });
});
