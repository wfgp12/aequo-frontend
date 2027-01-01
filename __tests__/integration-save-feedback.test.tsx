import Layout from '@/app/_layout';
import Categories from '@/app/categories';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { expectFailure, expectNoToast, expectNoWindow, expectToast } from './helpers/feedback';
import { GENERATION, homeQueryReply } from './helpers/generation-fetch';
import { goToProfile, MOBILE, setWidth } from './helpers/navigation';

// Los avisos con la app de verdad (criteria/26-save-feedback.md): el router, `app/_layout`, la sesión y los
// adaptadores reales. Se simulan solo los bordes: Firebase/Google, el backend (`fetch`) y el almacenamiento.
//
// Sin el envoltorio de `setup/avisos.ts`: aquí `FeedbackProvider` solo existe si `app/_layout` lo monta.
jest.unmock('@testing-library/react-native');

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
const routes = {
  _layout: Layout,
  index: Home,
  login: Login,
  profile: Profile,
  categories: Categories,
};
const fetchMock = jest.fn();

const response = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: 'x',
  json: async () => body,
});

/** `onWrite` responde lo que no es una lectura. */
function backend(onWrite: () => unknown) {
  fetchMock.mockImplementation(async (url: string, init: { method?: string }) => {
    if (GENERATION.test(url)) return response(201, { items: [] });
    const home = homeQueryReply(url, init);
    if (home) return home;
    if ((init.method ?? 'GET') !== 'GET') return onWrite();
    if (url.includes('/categories')) return response(200, { items: [] });
    return response(200, user);
  });
}

async function open(initialUrl: string) {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl });
}

async function saveNewCategory() {
  await open('/categories');
  await fireEvent.press(await screen.findByRole('button', { name: /Nueva categoría/ }));
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mascotas');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

beforeEach(() => {
  setWidth(MOBILE);
  mockStore.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('Los avisos con la app real', () => {
  it('CA-RF06-227 un guardado que sale bien muestra su aviso breve', async () => {
    backend(() => response(201, { id: 'u-new', name: 'Mascotas', type: 'EXPENSE', icon: 'TAG' }));

    await saveNewCategory();

    await expectToast('Categoría guardada');
    expectNoWindow();
  });

  it('CA-RF06-232 un guardado que falla muestra la ventana de fallo', async () => {
    backend(() => response(500, { code: 'INTERNAL_ERROR', message: 'Internal server error' }));

    await saveNewCategory();

    await expectFailure({
      title: 'No pudimos guardar la categoría',
      action: 'Revisa el nombre e inténtalo de nuevo.',
    });
    expectNoToast();
  });

  it('CA-RF06-228 al eliminar la cuenta se ve «Cuenta eliminada» ya en el inicio de sesión', async () => {
    backend(() => ({ ok: true, status: 204, statusText: 'No Content', json: async () => ({}) }));
    await open('/');
    await goToProfile();
    await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
    await fireEvent.changeText(
      screen.getByLabelText('Escribe ELIMINAR para confirmar'),
      'ELIMINAR',
    );

    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
    await expectToast('Cuenta eliminada');
  });
});
