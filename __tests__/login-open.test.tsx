import { renderRouter, screen } from 'expo-router/testing-library';
import { fetchWithGeneration } from './helpers/generation-fetch';

// Apertura de la app (issue #93): con el layout, el router y las rutas reales de `app/`, la pantalla que se abre no
// depende del modo desarrollo. Se prueba con __DEV__ en verdadero y en falso.
const mockStore = new Map<string, string>();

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
jest.mock('@/lib/session/session-storage', () => ({
  sessionStorage: {
    get: async () => mockStore.get('session') ?? null,
    set: async (v: string) => void mockStore.set('session', v),
    remove: async () => void mockStore.delete('session'),
  },
}));

const user = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
const fetchMock = jest.fn();
// renderRouter('app') lee las rutas reales de la carpeta `app/` (relativa a la raíz del proyecto), sin lista a mano
const original = (globalThis as { __DEV__?: boolean }).__DEV__;

describe.each([true, false])('Apertura de la app con __DEV__ = %s', (dev) => {
  beforeEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    fetchWithGeneration(fetchMock, {
      ok: true,
      status: 200,
      statusText: 'x',
      json: async () => ({}),
    });
  });
  afterAll(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = original;
  });

  it('CA-RF01-01 sin sesión, al abrir «/» se ve el login y no las gráficas de prueba', async () => {
    await renderRouter('app', { initialUrl: '/' });

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText('Gráficas de prueba')).toBeNull();
  });

  it('CA-RF01-02 con sesión activa, al abrir «/» se ve el Inicio y no el login', async () => {
    mockStore.set(
      'session',
      JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
    );
    await renderRouter('app', { initialUrl: '/' });

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByText('Gráficas de prueba')).toBeNull();
    expect(screen.queryByText('Continuar con Google')).toBeNull();
  });

  it('CA-RF01-03 la ruta /dev-charts ya no existe: cae en la pantalla de ruta inexistente', async () => {
    await renderRouter('app', { initialUrl: '/dev-charts' });

    expect(await screen.findByText('Esta pantalla no existe.')).toBeOnTheScreen();
    expect(screen.getByText('Volver al inicio')).toBeOnTheScreen();
    expect(screen.queryByText('Gráficas de prueba')).toBeNull();
  });
});
