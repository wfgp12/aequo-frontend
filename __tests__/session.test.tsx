import { login } from '@/lib/api/auth';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { SessionProvider, useSession } from '@/lib/session/session';
import { sessionStorage } from '@/lib/session/session-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/api/auth', () => ({ login: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => ({
  sessionStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn() },
}));

const storage = jest.mocked(sessionStorage);
const user = { id: 'u1', name: 'Ana', email: 'ana@correo.com', photoUrl: null };
const wrapper = ({ children }: { children: ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

function saved(expiresAt: number) {
  return JSON.stringify({ accessToken: 'jwt', user, expiresAt });
}

async function mount() {
  const hook = await renderHook(() => useSession(), { wrapper });
  await waitFor(() => expect(hook.result.current.status).not.toBe('loading'));
  return hook;
}

describe('SessionProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    storage.get.mockResolvedValue(null);
    storage.set.mockResolvedValue(undefined);
    storage.remove.mockResolvedValue(undefined);
  });

  it('queda sin sesión si no hay nada guardado', async () => {
    const { result } = await mount();
    expect(result.current.status).toBe('signed-out');
    expect(result.current.session).toBeNull();
  });

  it('restaura una sesión guardada y vigente', async () => {
    storage.get.mockResolvedValue(saved(Date.now() + 60_000));
    const { result } = await mount();
    expect(result.current.status).toBe('active');
    expect(result.current.session?.user.name).toBe('Ana');
  });

  it('descarta una sesión vencida', async () => {
    storage.get.mockResolvedValue(saved(Date.now() - 1));
    const { result } = await mount();
    expect(result.current.status).toBe('signed-out');
    expect(storage.remove).toHaveBeenCalled();
  });

  it('descarta un almacenamiento corrupto', async () => {
    storage.get.mockResolvedValue('no es json');
    const { result } = await mount();
    expect(result.current.status).toBe('signed-out');
  });

  it('inicia sesión: canjea el ID Token, guarda el JWT y activa la sesión', async () => {
    jest.mocked(signInWithGoogle).mockResolvedValue('id-token');
    jest.mocked(login).mockResolvedValue({ accessToken: 'jwt', expiresIn: 86400, user });
    const { result } = await mount();

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.signIn();
    });

    expect(ok).toBe(true);
    expect(login).toHaveBeenCalledWith('id-token');
    expect(JSON.parse(storage.set.mock.calls[0][0]).accessToken).toBe('jwt');
    expect(result.current.status).toBe('active');
  });

  it('no hace nada si el usuario cancela el login de Google', async () => {
    jest.mocked(signInWithGoogle).mockResolvedValue(null);
    const { result } = await mount();

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.signIn();
    });

    expect(ok).toBe(false);
    expect(login).not.toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
  });

  it('deja la sesión sin activar si el backend rechaza el token', async () => {
    jest.mocked(signInWithGoogle).mockResolvedValue('malo');
    jest.mocked(login).mockRejectedValue(new Error('401'));
    const { result } = await mount();

    await act(async () => {
      await expect(result.current.signIn()).rejects.toThrow('401');
    });

    expect(storage.set).not.toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
  });

  it('cierra la sesión aunque falle el almacenamiento al borrar', async () => {
    storage.get.mockResolvedValue(saved(Date.now() + 60_000));
    const { result } = await mount();
    storage.remove.mockRejectedValue(new Error('almacén no disponible'));

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.status).toBe('signed-out');
    expect(result.current.session).toBeNull();
  });

  it('cierra la sesión y limpia lo guardado', async () => {
    storage.get.mockResolvedValue(saved(Date.now() + 60_000));
    const { result } = await mount();

    await act(async () => {
      await result.current.signOut();
    });

    expect(storage.remove).toHaveBeenCalled();
    expect(result.current.status).toBe('signed-out');
    expect(result.current.session).toBeNull();
  });
});
