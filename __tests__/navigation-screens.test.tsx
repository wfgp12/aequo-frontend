import { fireEvent, screen } from 'expo-router/testing-library';
import {
  barTabs,
  DESKTOP,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  openPlusSheet,
  resetApp,
  route,
  waitForScreenTitle,
} from './helpers/navigation';

// Las pantallas dentro de la navegación (criteria/03-navegacion.md, CA-RNF05-34 a 41): el acceso a todas las rutas, que
// las pantallas sigan funcionando y la flecha de volver (D2). El Inicio mínimo (CA-RNF05-35 y la parte del Inicio de
// CA-RNF05-36) lo reemplazó el resumen de 3.3.5: ahora lo cubren CA-RF20-12, 13, 31, 55 y 57 en home-*.test.tsx.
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

const back = () => screen.queryByRole('button', { name: 'Volver' });

// Título de cada pantalla de sección (lo que se espera ver al abrirla)
const TITLES: [string, string][] = [
  ['/transactions', 'Movimientos'],
  ['/reports', 'Reportes'],
  ['/categories', 'Mis categorías'],
  ['/savings-goal', 'Meta de ahorro'],
  ['/cards', 'Mis tarjetas'],
  ['/loans', 'Mis préstamos'],
  ['/budget', 'Presupuesto'],
  ['/recurring-incomes', 'Ingresos recurrentes'],
  ['/contributions', 'Seguridad social'],
];

describe('Navegación: pantallas', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('CA-RNF05-34 sin conexión, en móvil la barra inferior y la hoja «Más» se ven y se navega igual', async () => {
    mockBackend(fetchMock, { down: true });
    await openApp('/', { width: MOBILE });

    await openMoreSheet();
    expect(screen.getByText('Mis tarjetas')).toBeOnTheScreen();
    expect(screen.getByText('Tus tarjetas y compras a cuotas')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Movim.' }));

    expect(route.path()).toBe('/transactions');
    expect(screen.getByRole('tab', { name: 'Movim.', selected: true })).toBeOnTheScreen();
  });

  it('CA-RNF05-34 sin conexión, en escritorio la barra lateral se ve y se navega igual', async () => {
    mockBackend(fetchMock, { down: true });
    await openApp('/', { width: DESKTOP });

    await fireEvent.press(await screen.findByRole('link', { name: 'Tarjetas' }));

    expect(route.path()).toBe('/cards');
    expect(screen.getByRole('link', { name: 'Tarjetas', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Presupuesto' })).toBeOnTheScreen();
  });

  it('CA-RNF05-37 en móvil la barra inferior lleva a Movimientos y a Reportes', async () => {
    await openApp('/', { width: MOBILE });

    await fireEvent.press(await screen.findByRole('tab', { name: 'Movim.' }));
    expect(route.path()).toBe('/transactions');
    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));
    expect(route.path()).toBe('/reports');
  });

  it('CA-RNF05-37 en móvil la hoja «Más» lleva a las demás pantallas y al Perfil', async () => {
    await openApp('/', { width: MOBILE });
    const reached: string[] = [];

    for (const title of [
      'Mis tarjetas',
      'Mis préstamos',
      'Presupuesto',
      'Meta de ahorro',
      'Mis categorías',
      'Ingresos recurrentes',
      'Seguridad social',
    ]) {
      await openMoreSheet();
      await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${title}`) }));
      reached.push(route.path());
    }
    await openMoreSheet();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));
    reached.push(route.path());

    expect(reached).toEqual([
      '/cards',
      '/loans',
      '/budget',
      '/savings-goal',
      '/categories',
      '/recurring-incomes',
      '/contributions',
      '/profile',
    ]);
  }, 30_000);

  it('CA-RNF05-37 en móvil la hoja de «+» lleva al registro de ingreso y al de egreso', async () => {
    await openApp('/', { width: MOBILE });
    const reached: string[] = [];

    for (const [name, type] of [
      ['Registrar ingreso', 'INCOME'],
      ['Registrar egreso', 'EXPENSE'],
    ]) {
      await openPlusSheet();
      await fireEvent.press(screen.getByRole('button', { name }));
      reached.push(`${route.path()}?type=${route.params().type}`);
      expect(route.params().type).toBe(type);
      await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    }

    expect(reached).toEqual(['/new-transaction?type=INCOME', '/new-transaction?type=EXPENSE']);
  });

  it('CA-RNF05-37 en escritorio se llega, solo con la barra lateral, a todas las pantallas de la lista provisional', async () => {
    await openApp('/', { width: DESKTOP });
    const reached: string[] = [];

    for (const name of [
      'Movimientos',
      'Reportes',
      'Tarjetas',
      'Préstamos',
      'Presupuesto',
      'Meta de ahorro',
      'Categorías',
      'Ingresos recurrentes',
      'Seguridad social',
    ]) {
      await fireEvent.press(await screen.findByRole('link', { name }));
      reached.push(route.path());
    }
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));
    reached.push(route.path());
    for (const word of ['Ingreso', 'Egreso']) {
      await fireEvent.press(screen.getByRole('button', { name: new RegExp(word) }));
      reached.push(route.path());
      // CAMBIA con el paquete #125: en escritorio el registro se cierra con «Cancelar» (CA-RNF05-147), no con «Cerrar».
      await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    }

    expect(reached).toEqual([
      '/transactions',
      '/reports',
      '/cards',
      '/loans',
      '/budget',
      '/savings-goal',
      '/categories',
      '/recurring-incomes',
      '/contributions',
      '/profile',
      '/new-transaction',
      '/new-transaction',
    ]);
  });

  it('CA-RNF05-38 la fila «Seguridad social» de la hoja «Más» abre Seguridad social', async () => {
    await openApp('/', { width: MOBILE });
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('link', { name: /^Seguridad social/ }));

    expect(route.path()).toBe('/contributions');
    expect(screen.getByRole('tab', { name: 'Más', selected: true })).toBeOnTheScreen();
  });

  it('CA-RNF05-38 la entrada «Seguridad social» de la barra lateral abre Seguridad social', async () => {
    await openApp('/', { width: DESKTOP });

    await fireEvent.press(await screen.findByRole('link', { name: 'Seguridad social' }));

    expect(route.path()).toBe('/contributions');
  });

  it('CA-RNF05-38 Ingresos recurrentes no lleva ningún enlace «Seguridad social» en su contenido', async () => {
    await openApp('/recurring-incomes', { width: MOBILE });
    await screen.findByRole('tab', { name: 'Más', selected: true });

    expect(screen.queryByText('Seguridad social')).toBeNull();
    expect(screen.queryByRole('link', { name: /Seguridad social/ })).toBeNull();
  });

  it.each(TITLES)(
    'CA-RNF05-39 en móvil, %s muestra su pantalla dentro de la navegación',
    async (url, title) => {
      await openApp(url, { width: MOBILE });

      await waitForScreenTitle(title, MOBILE);
      expect(route.path()).toBe(url);
      expect(barTabs()).toHaveLength(4);
    },
  );

  it.each(TITLES)(
    'CA-RNF05-39 en escritorio, %s muestra su pantalla dentro de la navegación',
    async (url, title) => {
      await openApp(url, { width: DESKTOP });

      await waitForScreenTitle(title, DESKTOP);
      expect(route.path()).toBe(url);
      expect(screen.getByRole('link', { name: 'Inicio' })).toBeOnTheScreen();
    },
  );

  it.each([
    ['/', 'Hola, Ana Prueba'],
    ['/transactions', 'Movimientos'],
    ['/reports', 'Reportes'],
  ])('CA-RNF05-40 en móvil, %s no lleva el botón «Volver»', async (url, title) => {
    await openApp(url, { width: MOBILE });

    // Se espera lo propio de la pantalla (no el nombre de la barra) antes de comprobar la ausencia
    if (url === '/') await screen.findByText(title);
    else await waitForScreenTitle(title, MOBILE);
    await screen.findByRole('tab', { name: 'Inicio' });
    expect(back()).toBeNull();
  });

  it.each([['/', 'Hola, Ana Prueba'], ...TITLES])(
    'CA-RNF05-40 en escritorio, %s no lleva el botón «Volver»',
    async (url, title) => {
      await openApp(url, { width: DESKTOP });

      if (url === '/') await screen.findByText(title);
      else await waitForScreenTitle(title, DESKTOP);
      await screen.findByRole('link', { name: 'Inicio' });
      expect(back()).toBeNull();
    },
  );

  it.each([
    '/cards',
    '/loans',
    '/budget',
    '/categories',
    '/savings-goal',
    '/recurring-incomes',
    '/contributions',
  ])('CA-RNF05-41 en móvil, %s lleva el botón «Volver»', async (url) => {
    await openApp(url, { width: MOBILE });

    expect(await screen.findByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  it.each([
    ['/profile', MOBILE],
    ['/profile', DESKTOP],
    ['/cards/c1', MOBILE],
    ['/cards/c1', DESKTOP],
    ['/cards/c1/charges', MOBILE],
    ['/cards/c1/charges', DESKTOP],
    ['/loans/d1', MOBILE],
    ['/loans/d1', DESKTOP],
    ['/budget-limits', MOBILE],
    ['/budget-limits', DESKTOP],
  ])('CA-RNF05-41 %s con %s px lleva el botón «Volver»', async (url, width) => {
    await openApp(url, { width });

    expect(await screen.findByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  it.each([
    ['/new-loan', MOBILE],
    ['/new-loan', DESKTOP],
    ['/cash-advance', MOBILE],
    ['/cash-advance', DESKTOP],
  ])('CA-RNF05-41 %s con %s px conserva el botón «Cerrar» de su flujo', async (url, width) => {
    await openApp(url, { width });

    expect(await screen.findByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
  });
});
