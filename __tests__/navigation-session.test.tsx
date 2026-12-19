import { authenticatedRequest } from '@/lib/api/authenticated';
import { auth } from '@/lib/session/firebase';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import {
  control,
  DESKTOP,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  resetApp,
  store,
  user,
} from './helpers/navigation';

// Sesión y navegación (criteria/03-navegacion.md): las barras solo existen con la sesión activa.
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

/** Todo lo que sería una barra de navegación: pestañas, el «+», enlaces de la barra lateral y «Cerrar sesión». */
function expectNoNavigation() {
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Movimientos' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Inicio' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
}

describe('Navegación: sesión', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it.each([MOBILE, DESKTOP])(
    'CA-RNF05-01 sin sesión, con %s px de ancho, se ve el login y ninguna barra',
    async (width) => {
      await openApp('/', { width, signedIn: false });

      expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
      expectNoNavigation();
    },
  );

  it('CA-RNF05-02 mientras se lee la sesión guardada no se ve el login ni ninguna barra', async () => {
    control.hold = true;
    await openApp('/');

    expect(screen.queryByText('Continuar con Google')).toBeNull();
    expect(screen.queryByText('Hola, Ana Prueba')).toBeNull();
    expectNoNavigation();
  });

  it('CA-RNF05-03 con sesión activa en móvil, «/» muestra el Inicio con las pestañas de la barra inferior', async () => {
    await openApp('/', { width: MOBILE });

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Movimientos' })).toBeNull();
  });

  it('CA-RNF05-03 con sesión activa en escritorio, «/» muestra el Inicio con los enlaces de la barra lateral', async () => {
    await openApp('/', { width: DESKTOP });

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });

  it('CA-RNF05-42 si la sesión vence con la hoja «Más» abierta, se ve el login sin barras ni hoja', async () => {
    // Margen amplio: abrir la hoja no debe competir con el vencimiento. `renderRouter` usa temporizadores falsos y
    // la espera de Testing Library los adelanta, así que no se espera de verdad.
    await openApp('/', { validForMs: 10_000 });
    await openMoreSheet();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();

    expect(
      await screen.findByText('Continuar con Google', {}, { timeout: 12_000 }),
    ).toBeOnTheScreen();
    expectNoNavigation();
    expect(screen.queryByText('Planificación')).toBeNull();
  }, 30_000);

  it('CA-RNF05-42 si el backend responde 401 con la hoja «Más» abierta, se ve el login sin barras ni hoja', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      const unauthorized = /\/users\/me$/.test(String(url));
      const body = unauthorized
        ? { statusCode: 401, message: 'Sesión inválida o vencida', error: 'Unauthorized' }
        : { items: [] };
      return {
        ok: !unauthorized,
        status: unauthorized ? 401 : 201,
        statusText: 'x',
        json: async () => body,
      };
    });
    await openApp('/');
    await openMoreSheet();

    await act(async () => {
      await authenticatedRequest('/users/me').catch(() => undefined);
    });

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expectNoNavigation();
    expect(screen.queryByText('Planificación')).toBeNull();
  });

  it('CA-RNF05-43 tras cerrar la sesión con la hoja «Más» abierta y volver a entrar, la hoja no reaparece abierta', async () => {
    mockBackend(fetchMock, { login: user });
    jest.mocked(signInWithGoogle).mockResolvedValue('id-token-firebase');
    await openApp('/');
    await openMoreSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await fireEvent.press(await screen.findByText('Continuar con Google'));

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.queryByText('Planificación')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull();
    expect(store.has('session')).toBe(true);
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it.each([MOBILE, DESKTOP])(
    'CA-RNF05-45 una ruta que no existe, con %s px de ancho, se ve sin ninguna barra',
    async (width) => {
      await openApp('/no-existe', { width });

      expect(await screen.findByText('Esta pantalla no existe.')).toBeOnTheScreen();
      expect(screen.getByText('Volver al inicio')).toBeOnTheScreen();
      expectNoNavigation();
    },
  );
});
