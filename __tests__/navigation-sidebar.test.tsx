import { auth } from '@/lib/session/firebase';
import { fireEvent, screen } from 'expo-router/testing-library';
import {
  barTabs,
  DESKTOP,
  holdSignOut,
  MOBILE,
  mockBackend,
  openApp,
  pressTwice,
  resetApp,
  resizeTo,
  SIDEBAR_NAME,
  SIDEBAR_SECTIONS,
  store,
  user,
  route,
} from './helpers/navigation';

// Barra lateral de escritorio y corte móvil/escritorio (criteria/03-navegacion.md, CA-RNF05-24 a 33).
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

const SECTIONS: [string, string][] = [
  ['Inicio', '/'],
  ['Movimientos', '/transactions'],
  ['Reportes', '/reports'],
  ['Categorías', '/categories'],
  ['Meta de ahorro', '/savings-goal'],
  ['Tarjetas', '/cards'],
  ['Préstamos', '/loans'],
  ['Presupuesto', '/budget'],
  ['Ingresos recurrentes', '/recurring-incomes'],
  ['Seguridad social', '/contributions'],
];

const selectedLinks = () => screen.queryAllByRole('link', { selected: true });

describe('Barra lateral (escritorio)', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('CA-RNF05-24 muestra el logo y, como enlaces y en orden, las diez secciones', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Inicio' });

    const links = screen.getAllByRole('link', { name: SIDEBAR_NAME });
    expect(links).toHaveLength(SIDEBAR_SECTIONS.length);
    SIDEBAR_SECTIONS.forEach((name, i) => expect(links[i]).toHaveAccessibleName(name));

    // El logo es de la barra lateral y no del Inicio: sigue en pantalla en otra sección
    await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
    expect(route.path()).toBe('/transactions');
    expect(screen.getByText('Aequo')).toBeOnTheScreen();
  });

  it.each([
    [MOBILE, true],
    [767, true],
    [768, false],
    [DESKTOP, false],
  ])(
    'CA-RNF05-25 con %s px de ancho, la barra inferior está montada: %s (y la otra no)',
    async (width, bottomBar) => {
      await openApp('/', { width });
      await screen.findByText('Hola, Ana Prueba');

      expect(screen.queryAllByRole('tab', { name: 'Inicio' })).toHaveLength(bottomBar ? 1 : 0);
      expect(screen.queryAllByRole('link', { name: 'Inicio' })).toHaveLength(bottomBar ? 0 : 1);
      expect(barTabs()).toHaveLength(bottomBar ? 4 : 0);
      expect(screen.queryAllByRole('button', { name: 'Registrar movimiento' })).toHaveLength(
        bottomBar ? 1 : 0,
      );
      expect(screen.queryAllByRole('link', { name: 'Movimientos' })).toHaveLength(
        bottomBar ? 0 : 1,
      );
    },
  );

  it('CA-RNF05-26 al estrechar y volver a ensanchar la ventana cambia la barra sin salir de Reportes', async () => {
    await openApp('/reports', { width: DESKTOP });
    expect(await screen.findByRole('link', { name: 'Reportes', selected: true })).toBeOnTheScreen();

    await resizeTo(MOBILE);
    expect(await screen.findByRole('tab', { name: 'Reportes', selected: true })).toBeOnTheScreen();
    expect(screen.queryAllByRole('link', { name: 'Movimientos' })).toHaveLength(0);
    expect(route.path()).toBe('/reports');

    await resizeTo(DESKTOP);
    expect(await screen.findByRole('link', { name: 'Reportes', selected: true })).toBeOnTheScreen();
    expect(barTabs()).toHaveLength(0);
    expect(route.path()).toBe('/reports');
  });

  it.each(SECTIONS)(
    'CA-RNF05-27 la entrada «%s» lleva a %s y es la única seleccionada',
    async (name, path) => {
      // Se parte de otra sección para que el cambio se note
      await openApp(path === '/transactions' ? '/reports' : '/transactions', { width: DESKTOP });

      await fireEvent.press(await screen.findByRole('link', { name }));

      expect(route.path()).toBe(path);
      expect(screen.getByRole('link', { name, selected: true })).toBeOnTheScreen();
      expect(selectedLinks()).toHaveLength(1);
    },
  );

  it.each([
    ['/cards/c1', 'Tarjetas'],
    ['/cards/c1/charges', 'Tarjetas'],
    ['/cash-advance', 'Tarjetas'],
    ['/loans/d1', 'Préstamos'],
    ['/new-loan', 'Préstamos'],
    ['/budget-limits', 'Presupuesto'],
    ['/contributions', 'Seguridad social'],
  ])('CA-RNF05-28 en %s solo está seleccionada «%s»', async (url, name) => {
    await openApp(url, { width: DESKTOP });

    expect(await screen.findByRole('link', { name, selected: true })).toBeOnTheScreen();
    expect(selectedLinks()).toHaveLength(1);
  });

  it('CA-RNF05-28 en el Perfil la barra lateral no marca ninguna entrada', async () => {
    await openApp('/profile', { width: DESKTOP });

    expect(await screen.findByRole('link', { name: 'Inicio' })).toBeOnTheScreen();
    expect(selectedLinks()).toHaveLength(0);
  });

  it.each([
    ['Ingreso', 'INCOME'],
    ['Egreso', 'EXPENSE'],
  ])(
    'CA-RNF05-29 el botón de «%s» abre el registro con el tipo %s, sin hoja intermedia',
    async (word, type) => {
      await openApp('/', { width: DESKTOP });

      await fireEvent.press(await screen.findByRole('button', { name: new RegExp(word) }));

      expect(route.path()).toBe('/new-transaction');
      expect(route.params().type).toBe(type);
      expect(screen.queryByText('Registrar ingreso')).toBeNull();
      expect(screen.queryByText('Registrar egreso')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).toBeNull();
    },
  );

  it('CA-RNF05-29 dos toques seguidos en el botón de «Ingreso» abren un solo registro', async () => {
    await openApp('/', { width: DESKTOP });
    const income = await screen.findByRole('button', { name: /Ingreso/ });

    await pressTwice(income);
    expect(route.path()).toBe('/new-transaction');
    // CAMBIA con el paquete #125: en escritorio el formulario combinado se sale con «Cancelar» (CA-RNF05-147),
    // ya no con el «Cerrar» del flujo móvil. Una sola entrada: si el doble toque abrió dos, habría dos «Cancelar».
    expect(screen.getAllByRole('button', { name: 'Cancelar' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    expect(route.path()).toBe('/');
  });

  it('CA-RNF05-30 el pie de la barra muestra el usuario y «Ver perfil», que abre el Perfil', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByText('Hola, Ana Prueba');

    expect(screen.getByText('Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('Ver perfil')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RNF05-30 con un nombre largo se ve el nombre y «Ver perfil» abre el Perfil', async () => {
    const longName =
      'María de los Ángeles Fernanda Guadalupe Rodríguez de la Santísima Trinidad Pérez y Gómez de Montealegre';
    await openApp('/', { width: DESKTOP, as: { ...user, name: longName } });
    await screen.findByRole('link', { name: 'Inicio' });

    expect(screen.getByText(longName)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RNF05-30 sin nombre se ve el correo, sin «undefined», y «Ver perfil» abre el Perfil', async () => {
    await openApp('/', { width: DESKTOP, as: { ...user, name: '' } });
    await screen.findByRole('link', { name: 'Inicio' });

    expect(screen.getByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.queryByText(/undefined/)).toBeNull();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RNF05-31 «Cerrar sesión» borra la sesión y muestra el login sin barras', async () => {
    await openApp('/', { width: DESKTOP });

    await fireEvent.press(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(store.has('session')).toBe(false);
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByRole('link', { name: SIDEBAR_NAME })).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('CA-RNF05-31 dos toques seguidos en «Cerrar sesión» cierran la sesión una sola vez', async () => {
    // El cierre de Firebase queda pendiente: la barra sigue en pantalla y un segundo toque todavía encuentra el botón
    const finishSignOut = holdSignOut();
    await openApp('/', { width: DESKTOP });

    await pressTwice(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    await finishSignOut();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-32 las secciones son enlaces con su nombre, la actual está seleccionada y las acciones son botones', async () => {
    await openApp('/reports', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Reportes', selected: true });

    SECTIONS.forEach(([name]) => {
      expect(screen.getByRole('link', { name })).toBeOnTheScreen();
      if (name !== 'Reportes')
        expect(screen.getByRole('link', { name, selected: false })).toBeOnTheScreen();
    });
    expect(screen.getByRole('button', { name: /Ingreso/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Egreso/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();
  });

  it.each(['/new-transaction?type=EXPENSE', '/new-loan', '/cash-advance', '/budget-limits'])(
    'CA-RNF05-33 en escritorio, %s lleva la barra lateral',
    async (url) => {
      await openApp(url, { width: DESKTOP });

      expect(await screen.findByRole('link', { name: 'Inicio' })).toBeOnTheScreen();
      expect(screen.getByRole('link', { name: 'Movimientos' })).toBeOnTheScreen();
      expect(barTabs()).toHaveLength(0);
    },
  );
});
