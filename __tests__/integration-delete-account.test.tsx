import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { goToProfile, MOBILE, setWidth } from './helpers/navigation';
import { homeQueryReply } from './helpers/generation-fetch';
import { expectInWindow } from './helpers/feedback';

// Eliminación de cuenta (paquete 1.3.4) con el router, la sesión y el Adapter reales.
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

const user = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
const routes = { _layout: Layout, index: Home, login: Login, profile: Profile };
const fetchMock = jest.fn();
const FIELD = 'Escribe ELIMINAR para confirmar';

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const withoutBody = {
  ok: true,
  status: 204,
  statusText: 'No Content',
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
};

/** Responde según el método: el perfil por GET y lo demás según cada prueba. */
function backend(onDelete: () => unknown) {
  // Las consultas de lectura del Inicio (se abre en «/») no son de lo que se prueba: respuesta vacía válida
  fetchMock.mockImplementation(
    async (url: string, init: { method: string }) =>
      homeQueryReply(url, init) ?? (init.method === 'DELETE' ? onDelete() : response(200, user)),
  );
}

async function openDialogOfDeletion() {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl: '/' });
  await goToProfile();
  await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
}

async function writeAndConfirm() {
  await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
  await fireEvent.press(screen.getByText('Eliminar cuenta'));
}

function callsDelete() {
  return fetchMock.mock.calls.filter(([, init]) => init.method === 'DELETE');
}

describe('Eliminar la cuenta (integración)', () => {
  beforeEach(() => {
    setWidth(MOBILE);
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('éxito: llama a DELETE /usuarios/me con el token, borra la sesión local y vuelve al login', async () => {
    backend(() => withoutBody);
    await openDialogOfDeletion();

    await writeAndConfirm();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(mockStore.has('session')).toBe(false);

    const [url, init] = callsDelete()[0];
    expect(url).toMatch(/\/users\/me$/);
    expect(init.headers.Authorization).toBe('Bearer jwt-guardado');
    expect(init.body).toBeUndefined();
  });

  it('sin escribir la palabra exacta no se llama al backend', async () => {
    backend(() => withoutBody);
    await openDialogOfDeletion();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'eliminar');
    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(callsDelete()).toHaveLength(0);
    expect(mockStore.has('session')).toBe(true);
  });

  it('cancelar no elimina nada y la sesión sigue abierta', async () => {
    backend(() => withoutBody);
    await openDialogOfDeletion();

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(screen.getByText('Ana Prueba')).toBeOnTheScreen();
    expect(callsDelete()).toHaveLength(0);
    expect(mockStore.has('session')).toBe(true);
  });

  it('fallo del backend (500): avisa, mantiene la sesión y permite reintentar', async () => {
    let attempts = 0;
    backend(() => (++attempts === 1 ? response(500, { message: 'error' }) : withoutBody));
    await openDialogOfDeletion();

    await writeAndConfirm();

    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');
    expect(mockStore.has('session')).toBe(true);

    await fireEvent.press(screen.getByText('Eliminar mi cuenta'));
    await writeAndConfirm();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(callsDelete()).toHaveLength(2);
    expect(mockStore.has('session')).toBe(false);
  });

  it('dos toques seguidos en Eliminar cuenta llaman al backend una sola vez', async () => {
    let finish!: (r: unknown) => void;
    backend(() => new Promise((resolvePromise) => (finish = resolvePromise)));
    await openDialogOfDeletion();
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
    const deleteMock = screen.getByText('Eliminar cuenta');

    await fireEvent.press(deleteMock);
    await fireEvent.press(deleteMock);
    expect(callsDelete()).toHaveLength(1);

    finish(withoutBody);
    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(callsDelete()).toHaveLength(1);
  });

  it('si el backend responde 401 vuelve al login sin mostrar el aviso de error', async () => {
    backend(() =>
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );
    await openDialogOfDeletion();

    await writeAndConfirm();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText(/No pudimos eliminar tu cuenta\./)).toBeNull();
    expect(mockStore.has('session')).toBe(false);
  });
});
