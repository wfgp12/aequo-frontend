import { login, devLogin } from '@/lib/api/auth';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { SessionProvider, useSession } from '@/lib/session/session';
import { sessionStorage } from '@/lib/session/session-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

// Qué sesión se guarda (criteria/12-ajustes-iphone.md, CA-RF49-01, issue #138): la que se abre con «Entrar con sesión
// de prueba» lleva `test: true`; la de Google no. Con ese dato la app sabe que no debe ofrecer cerrar sesión.
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/api/auth', () => ({ login: jest.fn(), devLogin: jest.fn() }));
jest.mock('@/lib/session/dev-session', () => ({ devSessionAvailable: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => ({
  sessionStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn() },
}));

const storage = jest.mocked(sessionStorage);
const user = { id: 'u1', name: 'Usuario de prueba', email: 'prueba@aequo.local', photoUrl: null };
const answer = { accessToken: 'jwt-propio', expiresIn: 86400, user };
const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

async function mount() {
  const hook = await renderHook(() => useSession(), { wrapper });
  await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
  return hook;
}
const saved = () => JSON.parse(storage.set.mock.calls[0][0]);

beforeEach(() => {
  jest.clearAllMocks();
  storage.get.mockResolvedValue(null);
  storage.set.mockResolvedValue(undefined);
  storage.remove.mockResolvedValue(undefined);
  jest.mocked(devSessionAvailable).mockReturnValue(true);
  jest.mocked(devLogin).mockResolvedValue(answer);
  jest.mocked(login).mockResolvedValue(answer);
  jest.mocked(signInWithGoogle).mockResolvedValue('id-token-firebase');
});

describe('La sesión guardada', () => {
  it('CA-RF49-01 la sesión de prueba se guarda con `test: true` y conserva el resto de sus datos', async () => {
    const { result } = await mount();

    await act(async () => {
      await result.current.signInWithDevSession();
    });

    expect(saved()).toMatchObject({ accessToken: 'jwt-propio', user, test: true });
    expect(typeof saved().expiresAt).toBe('number');
  });

  it('CA-RF49-01 la sesión de Google no lleva `test: true`', async () => {
    const { result } = await mount();

    await act(async () => {
      await result.current.signIn();
    });

    expect(saved().accessToken).toBe('jwt-propio');
    expect(saved().test).not.toBe(true);
  });

  it('CA-RF49-01 al abrir la app, una sesión de prueba guardada se sigue reconociendo como de prueba', async () => {
    storage.get.mockResolvedValue(
      JSON.stringify({
        accessToken: 'jwt-propio',
        user,
        expiresAt: Date.now() + 60_000,
        test: true,
      }),
    );

    const { result } = await mount();

    expect(result.current.status).toBe('active');
    expect(result.current.session).toMatchObject({ test: true });
  });
});
