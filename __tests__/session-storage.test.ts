import { sessionStorage as native } from '@/lib/session/session-storage';
import { sessionStorage as web } from '@/lib/session/session-storage.web';
import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe('almacenamiento de sesión nativo', () => {
  it('guarda, lee y borra en el almacén seguro con la misma clave', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue('valor');

    await native.set('valor');
    await expect(native.get()).resolves.toBe('valor');
    await native.remove();

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('aequo.session', 'valor');
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('aequo.session');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('aequo.session');
  });
});

describe('almacenamiento de sesión web', () => {
  const data = new Map<string, string>();

  beforeAll(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (k: string) => data.get(k) ?? null,
          setItem: (k: string, v: string) => data.set(k, v),
          removeItem: (k: string) => data.delete(k),
        },
      },
    });
  });

  it('guarda, lee y borra en localStorage', async () => {
    await expect(web.get()).resolves.toBeNull();
    await web.set('valor');
    await expect(web.get()).resolves.toBe('valor');
    await web.remove();
    await expect(web.get()).resolves.toBeNull();
  });
});
