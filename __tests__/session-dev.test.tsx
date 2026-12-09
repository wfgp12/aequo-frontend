import { devLogin } from '@/lib/api/auth';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { SessionProvider, useSession } from '@/lib/session/session';
import { sessionStorage } from '@/lib/session/session-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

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
const user = {
  id: 'u1',
  name: 'Usuario de prueba',
  email: 'prueba@aequo.local',
  photoUrl: null,
};
const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

async function mount() {
  const hook = await renderHook(() => useSession(), { wrapper });
  await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
  return hook;
}

describe('sesión de prueba (solo desarrollo)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    storage.get.mockResolvedValue(null);
    storage.set.mockResolvedValue(undefined);
    storage.remove.mockResolvedValue(undefined);
  });

  it('en desarrollo abre la sesión con el usuario de prueba y la guarda', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    jest.mocked(devLogin).mockResolvedValue({ accessToken: 'jwt-prueba', expiresIn: 86400, user });
    const { result } = await mount();

    await act(async () => {
      await result.current.signInWithDevSession();
    });

    expect(result.current.status).toBe('active');
    expect(result.current.session?.user.name).toBe('Usuario de prueba');
    expect(JSON.parse(storage.set.mock.calls[0][0]).accessToken).toBe('jwt-prueba');
  });

  it('en producción se rechaza y nunca llama al backend', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(false);
    const { result } = await mount();

    await act(async () => {
      await expect(result.current.signInWithDevSession()).rejects.toThrow(/solo está disponible/);
    });

    expect(devLogin).not.toHaveBeenCalled();
    expect(storage.set).not.toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
  });

  it('si el backend responde 404 la sesión no se abre', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    jest.mocked(devLogin).mockRejectedValue(new Error('404'));
    const { result } = await mount();

    await act(async () => {
      await expect(result.current.signInWithDevSession()).rejects.toThrow('404');
    });

    expect(result.current.status).toBe('signed-out');
  });
});
