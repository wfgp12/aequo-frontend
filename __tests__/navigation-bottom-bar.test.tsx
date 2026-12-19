import { fireEvent, screen } from 'expo-router/testing-library';
import {
  mockBackend,
  openApp,
  openPlusSheet,
  pressTwice,
  resetApp,
  route,
} from './helpers/navigation';

// Barra inferior de móvil y botón «+» (criteria/03-navegacion.md, CA-RNF05-04 a 13 y 46).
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

const TAB_NAMES = ['Inicio', 'Movim.', 'Reportes', 'Más'];

/** Las pestañas que están seleccionadas, por su nombre. */
const selectedTabs = () => screen.queryAllByRole('tab', { selected: true });

describe('Barra inferior (móvil)', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('CA-RNF05-04 la barra tiene Inicio, Movim., «Registrar movimiento», Reportes y Más, en ese orden', async () => {
    await openApp('/');
    await screen.findByRole('tab', { name: 'Inicio' });

    const controls = screen.getAllByRole(/^(tab|button)$/, {
      name: /^(Inicio|Movim\.|Registrar movimiento|Reportes|Más)$/,
    });
    expect(controls).toHaveLength(5);
    ['Inicio', 'Movim.', 'Registrar movimiento', 'Reportes', 'Más'].forEach((name, i) => {
      expect(controls[i]).toHaveAccessibleName(name);
    });
  });

  it.each([
    ['/', 'Inicio'],
    ['/transactions', 'Movim.'],
    ['/reports', 'Reportes'],
  ])('CA-RNF05-05 en %s solo la pestaña «%s» está seleccionada', async (url, name) => {
    await openApp(url);

    expect(await screen.findByRole('tab', { name, selected: true })).toBeOnTheScreen();
    expect(selectedTabs()).toHaveLength(1);
  });

  it('CA-RNF05-06 tocar Movim., Reportes e Inicio lleva a su sección y deja la pestaña seleccionada', async () => {
    await openApp('/');

    await fireEvent.press(await screen.findByRole('tab', { name: 'Movim.' }));
    expect(route.path()).toBe('/transactions');
    expect(screen.getByRole('tab', { name: 'Movim.', selected: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));
    expect(route.path()).toBe('/reports');
    expect(screen.getByRole('tab', { name: 'Reportes', selected: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));
    expect(route.path()).toBe('/');
    expect(screen.getByRole('tab', { name: 'Inicio', selected: true })).toBeOnTheScreen();
  });

  it.each([
    '/cards',
    '/cards/c1',
    '/cards/c1/charges',
    '/loans',
    '/loans/d1',
    '/budget',
    '/savings-goal',
    '/categories',
    '/recurring-incomes',
    '/contributions',
    '/profile',
  ])('CA-RNF05-07 en %s se ven las cuatro pestañas y solo «Más» está seleccionada', async (url) => {
    await openApp(url);

    expect(await screen.findByRole('tab', { name: 'Más', selected: true })).toBeOnTheScreen();
    TAB_NAMES.forEach((name) => expect(screen.getByRole('tab', { name })).toBeOnTheScreen());
    expect(selectedTabs()).toHaveLength(1);
  });

  it('CA-RNF05-08 las pestañas se encuentran por su nombre exacto y el «+» es un botón, no una pestaña', async () => {
    await openApp('/');
    await screen.findByRole('tab', { name: 'Inicio' });

    expect(screen.getAllByRole('tab')).toHaveLength(4);
    TAB_NAMES.forEach((name) => expect(screen.getByRole('tab', { name })).toBeOnTheScreen());
    expect(screen.getByRole('button', { name: 'Registrar movimiento' })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Registrar movimiento' })).toBeNull();
  });

  it('CA-RNF05-09 «+» abre una hoja con «Registrar ingreso», «Registrar egreso» y «Cerrar», sin abrir el registro', async () => {
    await openApp('/');
    await screen.findByRole('tab', { name: 'Inicio' });
    expect(screen.queryByRole('button', { name: 'Registrar ingreso' })).toBeNull();

    await openPlusSheet();

    expect(screen.getByRole('button', { name: 'Registrar ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar egreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    expect(route.path()).toBe('/');
  });

  it.each([
    ['Registrar ingreso', 'INCOME'],
    ['Registrar egreso', 'EXPENSE'],
  ])(
    'CA-RNF05-10 «%s» abre el registro con el tipo %s y la hoja ya no está abierta',
    async (name, type) => {
      await openApp('/');
      await openPlusSheet();

      await fireEvent.press(screen.getByRole('button', { name }));

      expect(route.path()).toBe('/new-transaction');
      expect(route.params().type).toBe(type);
      // El único «Cerrar» es el del registro: si la hoja siguiera abierta habría dos
      expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'Registrar ingreso' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    },
  );

  it('CA-RNF05-11 «Cerrar» cierra la hoja de «+» sin abrir ningún registro', async () => {
    await openApp('/');
    await openPlusSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByRole('button', { name: 'Registrar ingreso' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    expect(route.path()).toBe('/');
  });

  it('CA-RNF05-12 dos toques seguidos en «+» dejan una sola hoja', async () => {
    await openApp('/');
    const plus = await screen.findByRole('button', { name: 'Registrar movimiento' });

    await pressTwice(plus);

    expect(await screen.findAllByRole('button', { name: 'Registrar ingreso' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Cerrar' })).toHaveLength(1);
  });

  it('CA-RNF05-12 dos toques seguidos en «Registrar ingreso» abren un solo registro', async () => {
    await openApp('/');
    await openPlusSheet();

    await pressTwice(screen.getByRole('button', { name: 'Registrar ingreso' }));
    expect(route.path()).toBe('/new-transaction');
    // Una sola entrada del registro: si el doble toque abrió dos, habría dos «Cerrar»
    expect(screen.getAllByRole('button', { name: 'Cerrar' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    // Al cerrarla se vuelve al Inicio y no queda otro registro debajo
    expect(route.path()).toBe('/');
  });

  it.each(['/new-transaction?type=EXPENSE', '/new-loan', '/cash-advance', '/budget-limits'])(
    'CA-RNF05-13 en móvil, %s no lleva la barra inferior',
    async (url) => {
      await openApp(url);

      // El formulario ya se ve (sin barra, el único camino de salida es su propio botón)
      expect(await screen.findByRole('button', { name: /^(Cerrar|Volver)$/ })).toBeOnTheScreen();
      expect(screen.queryAllByRole('tab')).toHaveLength(0);
      expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).toBeNull();
    },
  );

  it('CA-RNF05-46 tras registrar desde la hoja de «+» y volver con «Cerrar» del registro, la hoja queda cerrada', async () => {
    await openApp('/');
    await openPlusSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar egreso' }));
    expect(route.path()).toBe('/new-transaction');

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(route.path()).toBe('/');
    expect(screen.queryByRole('button', { name: 'Registrar ingreso' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).toBeNull();
  });
});
