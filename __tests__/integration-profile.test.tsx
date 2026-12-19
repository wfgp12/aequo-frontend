import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { goToProfile, MOBILE, setWidth } from './helpers/navigation';
import { fetchWithGeneration, withoutGeneration } from './helpers/generation-fetch';

// Perfil y cierre de sesión (paquete 1.3.3) con el router, la sesión y el Adapter reales.
// Se simulan solo los bordes del sistema: Firebase/Google, el backend (fetch) y el almacenamiento.
const mockStore = new Map<string, string>();

jest.mock('@/global.css', () => ({}));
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

const userOfTheSession = {
  id: 'u1',
  name: 'Nombre de la sesión',
  email: 'a@c.com',
  photoUrl: null,
};
const userOfBackend = {
  id: 'u1',
  name: 'Ana Prueba',
  email: 'ana@correo.com',
  photoUrl: null,
};
const routes = { _layout: Layout, index: Home, login: Login, profile: Profile };
const fetchMock = jest.fn();

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

async function openProfile() {
  mockStore.set(
    'session',
    JSON.stringify({
      accessToken: 'jwt-guardado',
      user: userOfTheSession,
      expiresAt: Date.now() + 60_000,
    }),
  );
  await renderRouter(routes, { initialUrl: '/' });
  await goToProfile();
}

describe('Perfil y cierre de sesión (integración)', () => {
  beforeEach(() => {
    setWidth(MOBILE);
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('desde la vista principal abre el perfil con los datos que entrega el backend', async () => {
    fetchWithGeneration(fetchMock, response(200, userOfBackend));
    await openProfile();

    expect(await screen.findByText('Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.queryByText('Nombre de la sesión')).toBeNull();

    // La primera llamada de la pantalla (la app pide antes la generación de ingresos recurrentes, CA-RF44-F01)
    const [url, init] = withoutGeneration(fetchMock)[0];
    expect(url).toMatch(/\/users\/me$/);
    expect(init.headers.Authorization).toBe('Bearer jwt-guardado');
  });

  it('cerrar sesión desde el perfil vuelve al login y borra la sesión guardada', async () => {
    fetchWithGeneration(fetchMock, response(200, userOfBackend));
    await openProfile();

    await fireEvent.press(await screen.findByText('Cerrar sesión'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText('Ana Prueba')).toBeNull();
    expect(mockStore.has('session')).toBe(false);
  });

  it('si el backend responde 401 (por ejemplo, cuenta eliminada) cierra la sesión y vuelve al login', async () => {
    fetchWithGeneration(
      fetchMock,
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );
    await openProfile();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });

  it('si el backend falla (500) avisa y permite reintentar sin cerrar la sesión', async () => {
    fetchWithGeneration(
      fetchMock,
      response(500, { message: 'error' }),
      response(200, userOfBackend),
    );
    await openProfile();

    expect(await screen.findByText(/No pudimos cargar tu perfil/)).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(true);

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(await screen.findByText('Ana Prueba')).toBeOnTheScreen();
  });
});
