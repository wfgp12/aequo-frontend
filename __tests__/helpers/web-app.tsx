// Tiene que ir primero: pone el DOM antes de que se cargue react-dom
import './dom';
import Head from 'expo-router/head';
import { ExpoRoot } from 'expo-router/build/ExpoRoot';
import { requireContext } from 'expo-router/build/testing-library/context-stubs';
import { act } from 'react';

// La app real (layout, router, sesión y rutas de `app/`) dibujada con react-native-web en un DOM, para mirar lo que
// recibe el navegador: título de la pestaña, roles y nombres. No es una prueba. Se importa antes que cualquier módulo
// de la app. Solo se simulan los bordes: Firebase/Google, el almacenamiento, el backend y las piezas nativas.

// Las piezas nativas no existen en react-native-web y los piden al cargarse dependencias del router
jest.mock('react-native', () => ({
  ...require('react-native-web'),
  TurboModuleRegistry: { get: () => null },
  NativeComponentRegistry: { get: () => 'div' },
  codegenNativeComponent: () => 'div',
  codegenNativeCommands: () => ({}),
}));
// Sin NativeWind: las clases no cambian lo que se prueba, y su versión nativa no convive con react-native-web
jest.mock('nativewind/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('nativewind/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('nativewind', () => ({
  useColorScheme: () => ({ colorScheme: 'light' }),
  cssInterop: () => undefined,
}));
jest.mock('@/global.css', () => ({}));
jest.mock('expo-glass-effect', () => ({
  GlassView: () => null,
  isLiquidGlassAvailable: () => false,
}));
// jest-expo resuelve los archivos de iOS: aquí el `<head>` es el de la web
jest.mock('expo-router/build/head/ExpoHead.ios', () =>
  jest.requireActual('expo-router/build/head/ExpoHead.js'),
);
jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));
// La pila de pantallas de la web, no la nativa de iOS
jest.mock('expo-router/build/react-navigation/native-stack/views/NativeStackView.native', () =>
  jest.requireActual('expo-router/build/react-navigation/native-stack/views/NativeStackView.js'),
);
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));

const mockSession = { saved: null as string | null, hold: false };

/** `hold`: la lectura de la sesión guardada no termina nunca (la app queda «cargando»). */
export const session = mockSession;

jest.mock('@/lib/session/session-storage', () => ({
  sessionStorage: {
    get: () =>
      mockSession.hold
        ? new Promise<string | null>(() => undefined)
        : Promise.resolve(mockSession.saved),
    set: async () => undefined,
    remove: async () => undefined,
  },
}));

export const MOBILE = 360;
export const DESKTOP = 1280;

// jsdom no lo trae y la navegación de la web lo pide
(globalThis as Record<string, unknown>).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
(window as unknown as Record<string, unknown>).ResizeObserver ??= (
  globalThis as Record<string, unknown>
).ResizeObserver;

/** react-native-web lee el ancho del documento, que en jsdom es 0. */
function setWidth(width: number) {
  for (const [key, value] of [
    ['clientWidth', width],
    ['clientHeight', 800],
  ] as const) {
    Object.defineProperty(document.documentElement, key, { configurable: true, value });
  }
  window.dispatchEvent(new window.Event('resize'));
}

// Con `require`: el proyecto no trae los tipos de Node
const path = require('node:path') as { resolve: (to: string) => string };

type Root = { render: (node: React.ReactNode) => void; unmount: () => void };
// Con `require`: el proyecto no trae los tipos de react-dom
const { createRoot } = require('react-dom/client') as { createRoot: (node: Element) => Root };

let root: Root | undefined;

export const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      // Sin `runOnlyPendingTimers`: dispararía también el vencimiento de la sesión
      jest.advanceTimersByTime(100);
    });
  }
};

type Options = { width?: number; signedIn?: boolean; loading?: boolean };

/** Abre la app en `url`. El backend responde 500 a todo: títulos, roles y nombres no dependen de los datos. */
export async function openWeb(
  url: string,
  { width = MOBILE, signedIn = true, loading = false }: Options = {},
) {
  setWidth(width);
  mockSession.hold = loading;
  mockSession.saved = signedIn
    ? JSON.stringify({
        accessToken: 'jwt-guardado',
        user: { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null },
        expiresAt: Date.now() + 3_600_000,
      })
    : null;
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  const context = requireContext(path.resolve('app'));
  // Como la entrada real de la web, que envuelve la app con el proveedor del `<head>`
  await act(async () =>
    root!.render(
      <Head.Provider>
        <ExpoRoot context={context} location={url} />
      </Head.Provider>,
    ),
  );
  await settle();
}

// Avisos propios de este montaje (jsdom no sabe cargar páginas; faltan piezas nativas): tapaban los fallos
const NOISE = /Not implemented|BackHandler|RNCSafeAreaProvider|onInsetsChange/;
const report = console.error;

/** Prepara y limpia cada prueba; se llama una vez por archivo. */
export function setupWebApp() {
  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  });
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation((...args) => {
      if (!NOISE.test(args.map(String).join(' '))) report(...args);
    });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    globalThis.fetch = (async () => ({
      ok: false,
      status: 500,
      statusText: 'x',
      json: async () => ({ statusCode: 500, message: 'Error', error: 'Internal Server Error' }),
    })) as unknown as typeof fetch;
  });
  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    jest.useRealTimers();
  });
}

/** Todos los elementos del documento que cumplen el selector. */
export const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/** Un clic como el del navegador. */
export async function click(element: Element) {
  await act(async () => {
    element.dispatchEvent(
      new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    );
  });
  await settle();
}

/** El texto de un elemento que sí llega al lector de pantalla (sin lo marcado `aria-hidden`) y sin emojis. */
export function spokenText(element: Element): string {
  const parts: string[] = [];
  const visit = (node: Node) => {
    if (node.nodeType === 3) return void parts.push(node.textContent ?? '');
    if ((node as Element).getAttribute?.('aria-hidden') === 'true') return;
    node.childNodes.forEach(visit);
  };
  visit(element);
  return parts
    .join(' ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}
