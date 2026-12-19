import { auth } from '@/lib/session/firebase';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import {
  barTabs,
  holdSignOut,
  mockBackend,
  openApp,
  openMoreSheet,
  pressTwice,
  resetApp,
  route,
  store,
  textsInOrder,
  user,
} from './helpers/navigation';

// Hoja «Más» de móvil (criteria/03-navegacion.md, CA-RNF05-14 a 23).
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

const ROWS = [
  ['Mis tarjetas', 'Tus tarjetas y compras a cuotas', '/cards'],
  ['Mis préstamos', 'Lo que debes a otras personas', '/loans'],
  ['Presupuesto', 'Gastos fijos y límites', '/budget'],
  ['Meta de ahorro', 'Cuánto quieres ahorrar al mes', '/savings-goal'],
  ['Mis categorías', 'Crea y edita tus categorías', '/categories'],
  ['Ingresos recurrentes', 'Salario y otros ingresos automáticos', '/recurring-incomes'],
  ['Seguridad social', 'Tus aportes a salud y pensión', '/contributions'],
] as const;

/** El nombre accesible de una fila empieza por su título y puede seguir con el subtítulo. */
const row = (title: string) => screen.getByRole('link', { name: new RegExp(`^${title}`) });

describe('Hoja «Más»', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('CA-RNF05-14 empieza cerrada y se abre al tocar la pestaña «Más»', async () => {
    await openApp('/');
    await screen.findByRole('tab', { name: 'Más' });

    expect(screen.queryByText('Mis tarjetas')).toBeNull();
    expect(screen.queryByText('Cerrar sesión')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Más' }));

    expect(await screen.findByText('Mis tarjetas')).toBeOnTheScreen();
    expect(screen.getByText('Cerrar sesión')).toBeOnTheScreen();
  });

  it('CA-RNF05-15 el encabezado muestra el nombre del usuario y «Ver perfil»', async () => {
    await openApp('/');
    await openMoreSheet();

    expect(screen.getByText('Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('Ver perfil')).toBeOnTheScreen();
  });

  it('CA-RNF05-16 tocar el encabezado abre el Perfil y cierra la hoja', async () => {
    await openApp('/');
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
    expect(screen.queryByText('Planificación')).toBeNull();
    expect(screen.queryByText('Mis tarjetas')).toBeNull();
  });

  it('CA-RNF05-17 muestra los grupos, las filas y sus subtítulos fijos, y «Cerrar sesión» al final', async () => {
    await openApp('/');
    await openMoreSheet();

    expect(screen.getByText('Cuentas y deudas')).toBeOnTheScreen();
    expect(screen.getByText('Planificación')).toBeOnTheScreen();
    ROWS.forEach(([title, subtitle]) => {
      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(screen.getByText(subtitle)).toBeOnTheScreen();
    });

    // El orden: el encabezado, cada grupo antes de sus filas, y «Cerrar sesión» después de todo lo demás
    const texts = textsInOrder();
    const at = (text: string) => texts.indexOf(text);
    const sequence = [
      'Ana Prueba',
      'Ver perfil',
      'Cuentas y deudas',
      'Mis tarjetas',
      'Mis préstamos',
      'Planificación',
      'Presupuesto',
      'Meta de ahorro',
      'Mis categorías',
      'Ingresos recurrentes',
      'Seguridad social',
      'Cerrar sesión',
    ];
    sequence.forEach((text) => expect(at(text)).toBeGreaterThanOrEqual(0));
    expect(sequence.map(at)).toEqual([...sequence.map(at)].sort((a, b) => a - b));
    ROWS.forEach(([title, subtitle]) => expect(at(subtitle)).toBeGreaterThan(at(title)));
    expect(at('Cerrar sesión')).toBeGreaterThan(at('Tus aportes a salud y pensión'));

    const rows = screen.getAllByRole('link', {
      name: /^(Ver perfil|Ana Prueba|Mis tarjetas|Mis préstamos|Presupuesto|Meta de ahorro|Mis categorías|Ingresos recurrentes|Seguridad social)/,
    });
    expect(rows).toHaveLength(8);
    // Los montos del Figma no se muestran en este paquete
    expect(screen.queryByText(/\$/)).toBeNull();
  });

  it.each(ROWS)(
    'CA-RNF05-18 la fila «%s» abre su pantalla y cierra la hoja',
    async (title, _subtitle, path) => {
      await openApp('/');
      await openMoreSheet();

      await fireEvent.press(row(title));

      expect(route.path()).toBe(path);
      expect(screen.queryByText('Planificación')).toBeNull();
      expect(screen.queryByText('Cuentas y deudas')).toBeNull();
    },
  );

  it('CA-RNF05-19 «Cerrar» cierra la hoja y el usuario sigue en la misma pantalla', async () => {
    await openApp('/');
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByText('Planificación')).toBeNull();
    expect(screen.queryByText('Cerrar sesión')).toBeNull();
    expect(route.path()).toBe('/');
    expect(screen.getByRole('tab', { name: 'Inicio', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Más', selected: false })).toBeOnTheScreen();
  });

  it('CA-RNF05-19 «Cerrar» en una pantalla de «Más» deja «Más» seleccionada', async () => {
    await openApp('/cards');
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    expect(screen.queryByText('Planificación')).toBeNull();
    expect(route.path()).toBe('/cards');
    expect(screen.getByRole('tab', { name: 'Más', selected: true })).toBeOnTheScreen();
  });

  it('CA-RNF05-20 el encabezado y las siete filas son enlaces; «Cerrar sesión» y «Cerrar» son botones', async () => {
    await openApp('/');
    await openMoreSheet();

    expect(screen.getByRole('link', { name: /Ver perfil/ })).toBeOnTheScreen();
    ROWS.forEach(([title]) => expect(row(title)).toBeOnTheScreen());
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
  });

  it('CA-RNF05-21 «Cerrar sesión» borra la sesión, muestra el login y quita barras y hoja', async () => {
    await openApp('/');
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(store.has('session')).toBe(false);
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(barTabs()).toHaveLength(0);
    expect(screen.queryByText('Planificación')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
  });

  it('CA-RNF05-22 dos toques seguidos en «Cerrar sesión» cierran la sesión una sola vez', async () => {
    // El cierre de Firebase queda pendiente: la hoja sigue en pantalla y un segundo toque todavía encuentra el botón
    const finishSignOut = holdSignOut();
    await openApp('/');
    await openMoreSheet();

    await pressTwice(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    await finishSignOut();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-23 con un nombre largo se ve el nombre y el encabezado abre el Perfil', async () => {
    const longName =
      'María de los Ángeles Fernanda Guadalupe Rodríguez de la Santísima Trinidad Pérez y Gómez de Montealegre';
    await openApp('/', { as: { ...user, name: longName } });
    await openMoreSheet();

    expect(screen.getByText(longName)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RNF05-23 sin nombre se ve el correo, sin «undefined», y «Ver perfil» abre el Perfil', async () => {
    await openApp('/', { as: { ...user, name: '' } });
    await openMoreSheet();

    expect(screen.getByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.queryByText(/undefined/)).toBeNull();
    expect(screen.getByText('Ver perfil')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RNF05-44 Mis tarjetas → detalle de una tarjeta → «Volver» vuelve a Mis tarjetas', async () => {
    await openApp('/');
    await openMoreSheet();
    await fireEvent.press(row('Mis tarjetas'));
    expect(route.path()).toBe('/cards');

    // Se llega al detalle con el router real (la lista de tarjetas está en error y no tiene filas que tocar)
    await act(async () => router.push('/cards/c1'));
    expect(route.path()).toBe('/cards/c1');

    // Las pantallas de debajo de la pila siguen montadas: la flecha del detalle es la última que aparece
    await screen.findAllByRole('button', { name: 'Volver' });
    await fireEvent.press(screen.getAllByRole('button', { name: 'Volver' }).at(-1)!);

    expect(route.path()).toBe('/cards');
    expect(screen.getByRole('tab', { name: 'Más', selected: true })).toBeOnTheScreen();
    expect(screen.queryByText('Planificación')).toBeNull();
  });
});
