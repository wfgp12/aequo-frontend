import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import { authenticatedRequest } from '@/lib/api/authenticated';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { fetchWithGeneration, withoutGeneration } from './helpers/generation-fetch';

// Guard de sesión del frontend (paquete 1.2): con la sesión y el router reales, una ruta protegida
// que responde 401 o una sesión que vence deben devolver al usuario al login.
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

const user = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
const routes = { _layout: Layout, index: Home, login: Login, profile: Profile };
const fetchMock = jest.fn();

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

function sessionSaved(expiresAt: number) {
  mockStore.set('session', JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt }));
}

describe('Guard de sesión (integración)', () => {
  beforeEach(() => {
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    fetchWithGeneration(fetchMock, response(200, {}));
  });

  it('una llamada autenticada envía el JWT guardado de la sesión', async () => {
    sessionSaved(Date.now() + 60_000);
    fetchWithGeneration(fetchMock, response(200, { id: 'u1' }));
    await renderRouter(routes, { initialUrl: '/' });
    await screen.findByText('Hola, Ana Prueba');

    await act(async () => {
      await authenticatedRequest('/users/me');
    });

    expect(withoutGeneration(fetchMock)[0][1].headers.Authorization).toBe('Bearer jwt-guardado');
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
  });

  it('si el backend responde 401 a una ruta protegida, cierra la sesión y vuelve al login', async () => {
    sessionSaved(Date.now() + 60_000);
    // Solo la ruta protegida responde 401: la generación de ingresos recurrentes de la apertura sale bien
    fetchWithGeneration(
      fetchMock,
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );
    await renderRouter(routes, { initialUrl: '/' });
    await screen.findByText('Hola, Ana Prueba');

    await act(async () => {
      await authenticatedRequest('/users/me').catch(() => undefined);
    });

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText('Hola, Ana Prueba')).toBeNull();
    expect(mockStore.has('session')).toBe(false);
  });

  it('cuando la sesión vence con la app abierta, cierra la sesión sola y vuelve al login', async () => {
    // Vencimiento real y corto (sin temporizadores falsos, que se estorban con las esperas de Testing Library)
    sessionSaved(Date.now() + 2_500);
    await renderRouter(routes, { initialUrl: '/' });
    await screen.findByText('Hola, Ana Prueba');

    expect(
      await screen.findByText('Continuar con Google', {}, { timeout: 4_000 }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Hola, Ana Prueba')).toBeNull();
    expect(mockStore.has('session')).toBe(false);
  });
});
