import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import {
  DESKTOP,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  resetApp,
  route,
} from './helpers/navigation';

// Tocar la vista en la que ya estás no vuelve a navegar a ella (criteria/12-ajustes-iphone.md, CA-RF49-07 a CA-RF49-10,
// issue #138). Se prueba con la app real: si la vista se abriera de nuevo, volvería a pedir sus datos al backend, así
// que se cuentan esas consultas antes y después del toque. Solo se simulan Firebase/Google, el almacenamiento y `fetch`.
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

/** Cuántas consultas de la vista (por su ruta de datos) ha hecho la app hasta ahora. */
const requests = (query: RegExp) =>
  fetchMock.mock.calls.filter(([url]) => query.test(new URL(String(url)).pathname)).length;
const settle = async () => {
  await act(async () => {});
  await act(async () => {});
};

beforeEach(() => {
  resetApp();
  jest.clearAllMocks();
  mockBackend(fetchMock);
});

// [nombre de la pestaña, ruta, consulta propia de esa vista]
const VIEWS = [
  ['Inicio', '/', /^\/transactions$/],
  ['Movim.', '/transactions', /^\/transactions$/],
  ['Reportes', '/reports', /^\/reports\/period$/],
] as const;

describe('Tocar la vista actual en la barra inferior', () => {
  it.each(VIEWS)(
    'CA-RF49-07 la pestaña «%s» estando en %s no vuelve a abrir la vista ni a pedir sus datos',
    async (tab, path, query) => {
      await openApp(path, { width: MOBILE });
      await waitFor(() => expect(requests(query)).toBeGreaterThan(0));
      await settle();
      const before = requests(query);

      await fireEvent.press(screen.getByRole('tab', { name: tab }));
      await settle();

      expect(route.path()).toBe(path);
      expect(requests(query)).toBe(before);
    },
  );

  it('CA-RF49-10 tocar la pestaña de otra vista sí navega a ella', async () => {
    await openApp('/', { width: MOBILE });
    await screen.findByRole('tab', { name: 'Inicio', selected: true });

    await fireEvent.press(screen.getByRole('tab', { name: 'Movim.' }));

    await waitFor(() => expect(route.path()).toBe('/transactions'));
    expect(screen.getByRole('tab', { name: 'Movim.', selected: true })).toBeOnTheScreen();
  });
});

describe('Tocar la vista actual en la barra lateral', () => {
  it.each([
    ['Inicio', '/', /^\/transactions$/],
    ['Movimientos', '/transactions', /^\/transactions$/],
    ['Reportes', '/reports', /^\/reports\/period$/],
    ['Tarjetas', '/cards', /^\/cards$/],
  ] as const)(
    'CA-RF49-08 el enlace «%s» estando en %s no vuelve a abrir la vista ni a pedir sus datos',
    async (link, path, query) => {
      await openApp(path, { width: DESKTOP });
      await waitFor(() => expect(requests(query)).toBeGreaterThan(0));
      await settle();
      const before = requests(query);

      await fireEvent.press(screen.getByRole('link', { name: link }));
      await settle();

      expect(route.path()).toBe(path);
      expect(requests(query)).toBe(before);
    },
  );

  it('CA-RF49-10 tocar el enlace de otra sección sí navega a ella', async () => {
    await openApp('/', { width: DESKTOP });

    await fireEvent.press(await screen.findByRole('link', { name: 'Movimientos' }));

    await waitFor(() => expect(route.path()).toBe('/transactions'));
    expect(screen.getByRole('link', { name: 'Movimientos', selected: true })).toBeOnTheScreen();
  });
});

describe('Tocar la vista actual en la hoja «Más»', () => {
  it.each([
    ['Mis tarjetas', '/cards', /^\/cards$/],
    ['Presupuesto', '/budget', /^\/budget/],
  ] as const)(
    'CA-RF49-09 la fila «%s» estando en %s cierra la hoja y no vuelve a abrir la vista',
    async (title, path, query) => {
      await openApp(path, { width: MOBILE });
      await waitFor(() => expect(requests(query)).toBeGreaterThan(0));
      await settle();
      const before = requests(query);
      await openMoreSheet();

      await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${title}`) }));
      await settle();

      expect(screen.queryByText('Planificación')).toBeNull();
      expect(route.path()).toBe(path);
      expect(requests(query)).toBe(before);
    },
  );

  it('CA-RF49-10 tocar la fila de otra vista cierra la hoja y navega a ella', async () => {
    await openApp('/cards', { width: MOBILE });
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('link', { name: /^Mis préstamos/ }));

    await waitFor(() => expect(route.path()).toBe('/loans'));
    expect(screen.queryByText('Planificación')).toBeNull();
  });
});
