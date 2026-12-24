import { act } from '@testing-library/react-native';

// El almacenamiento seguro del teléfono, en memoria (criteria/14-borrador-registro.md). Cada archivo de prueba lo
// instala con: jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
// Se porta como el real en lo que importa: nombres de clave permitidos y límite de 2048 bytes por valor.

export const disk = new Map<string, string>();
export const device = {
  failReads: false,
  failWrites: false,
  /** Las lecturas no terminan. */
  hangReads: false,
  /** Las escrituras esperan a `releaseWrites()`. */
  holdWrites: false,
  oversized: [] as number[],
};
const held: (() => void)[] = [];

export function resetDevice() {
  disk.clear();
  held.length = 0;
  Object.assign(device, {
    failReads: false,
    failWrites: false,
    hangReads: false,
    holdWrites: false,
  });
  device.oversized = [];
}

/** Terminan, en orden, las escrituras que estaban esperando. */
export async function releaseWrites() {
  device.holdWrites = false;
  await act(async () => {
    while (held.length) held.shift()!();
  });
  await act(async () => {});
}

/** Todo lo guardado, para buscar un dato dentro. */
export const diskText = () => [...disk.values()].join('');

function check(key: string) {
  if (!/^[\w.-]+$/.test(key)) throw new Error(`Clave no permitida: ${key}`);
}

export const secureStoreMock = () => ({
  getItemAsync: async (key: string) => {
    check(key);
    if (device.hangReads) return new Promise<never>(() => undefined);
    if (device.failReads) throw new Error('no se pudo leer');
    return disk.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    check(key);
    if (device.failWrites) throw new Error('sin espacio');
    const bytes = encodeURIComponent(value).replace(/%../g, '.').length;
    if (bytes > 2048) {
      device.oversized.push(bytes);
      throw new Error('valor demasiado grande');
    }
    if (device.holdWrites) await new Promise<void>((resolve) => held.push(resolve));
    disk.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    check(key);
    if (device.failWrites) throw new Error('no se pudo borrar');
    disk.delete(key);
  },
});

let session: string | null = null;
export const saveStoredSession = (value: object) => void (session = JSON.stringify(value));
export const sessionStorageMock = () => ({
  sessionStorage: {
    get: async () => session,
    set: async (value: string) => void (session = value),
    remove: async () => void (session = null),
  },
});
