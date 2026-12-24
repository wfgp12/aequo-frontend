import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { auth } from '@/lib/session/firebase';
import { Dimensions } from 'react-native';
import { GENERATION } from './generation-fetch';

// Ayuda de las pruebas de la navegación de la app (criteria/03-navegacion.md). No es una prueba: Jest solo corre los
// archivos *.test.ts(x). Se prueba con el layout, el router, la sesión y las rutas reales de `app/`; solo se simulan
// los bordes del sistema: Firebase/Google, el almacenamiento, el backend (`fetch`) y el ancho de la ventana.
//
// Cada archivo de prueba instala el almacenamiento con:
//   jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

/** Anchos de los marcos de Figma (móvil 360, escritorio 1280) y los dos lados del punto de corte de 768 px (D8). */
export const MOBILE = 360;
export const DESKTOP = 1280;

export const user = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
export type TestUser = { id: string; name: string; email: string; photoUrl: string | null };

export const store = new Map<string, string>();
/** Con `hold` en verdadero la lectura de la sesión guardada no termina nunca (la app queda "cargando"). */
export const control = { hold: false };

export const storageMock = () => ({
  sessionStorage: {
    get: () =>
      control.hold
        ? new Promise<string | null>(() => undefined)
        : Promise.resolve(store.get('session') ?? null),
    set: async (v: string) => void store.set('session', v),
    remove: async () => void store.delete('session'),
  },
});

export function setWidth(width: number) {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
}

/** La ventana cambia de ancho con la app abierta. */
export const resizeTo = (width: number) => act(async () => setWidth(width));

export function reply(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

type Backend = {
  /** Sin conexión: toda llamada (menos la generación de ingresos recurrentes) falla. */
  down?: boolean;
  /** Respuesta de `POST /auth/login` (volver a entrar con Google). */
  login?: TestUser;
};

/**
 * `fetch` de la app para las pruebas de navegación. Las pantallas de destino no son lo que se verifica: cada llamada
 * responde un error 500 (las pantallas muestran su estado de error y conservan su cabecera). La generación de
 * ingresos recurrentes que pide la app al abrir se responde aparte.
 */
export function mockBackend(fetchMock: jest.Mock, { down, login }: Backend = {}) {
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    const address = String(url);
    if (GENERATION.test(address)) return reply(201, { items: [] });
    if (down) throw new TypeError('Network request failed');
    if (login && /\/auth\/login$/.test(address)) {
      return reply(200, { accessToken: 'jwt-propio', expiresIn: 86400, user: login });
    }
    return reply(500, { statusCode: 500, message: 'Error', error: 'Internal Server Error' });
  });
}

export function resetApp() {
  jest.mocked(auth.signOut).mockReset().mockResolvedValue(undefined);
  store.clear();
  control.hold = false;
  setWidth(MOBILE);
}

/** Con `test` la sesión guardada es la de prueba (la que abre «Entrar con sesión de prueba»): lleva `test: true`. */
export function saveSession(as: TestUser = user, validForMs = 60_000, test = false) {
  store.set(
    'session',
    JSON.stringify({
      accessToken: 'jwt-guardado',
      user: as,
      expiresAt: Date.now() + validForMs,
      ...(test ? { test: true } : {}),
    }),
  );
}

let current: Awaited<ReturnType<typeof renderRouter>> | undefined;

/** La ruta que quedó abierta (el `screen` de Testing Library no la conoce: la da el resultado de `renderRouter`). */
export const route = {
  path: () => current!.getPathname(),
  params: () => current!.getSearchParams(),
};

type Options = {
  width?: number;
  signedIn?: boolean;
  as?: TestUser;
  validForMs?: number;
  test?: boolean;
};

/** Abre la app real en `url`, con el ancho dado y (por defecto) con la sesión de Ana Prueba activa. */
export async function openApp(
  url = '/',
  { width = MOBILE, signedIn = true, as = user, validForMs, test }: Options = {},
) {
  setWidth(width);
  if (signedIn) saveSession(as, validForMs, test);
  // Desde Expo SDK 58 `renderRouter` devuelve una promesa: los métodos de ruta (`getPathname`, ...) cuelgan de su resultado
  current = await renderRouter('app', { initialUrl: url });
  return current;
}

/** Móvil: abre la hoja «Más» desde el ítem de la barra inferior. */
export async function openMoreSheet() {
  await fireEvent.press(await screen.findByRole('tab', { name: 'Más' }));
  await screen.findByText('Planificación');
}

/** Móvil: abre la hoja pequeña de «+». */
export async function openPlusSheet() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Registrar movimiento' }));
  await screen.findByRole('button', { name: 'Registrar ingreso' });
}

/** Cuántos controles de navegación (pestañas) hay montados. */
export const tabs = () => screen.queryAllByRole('tab');

/** Las entradas de la barra lateral de escritorio, en el orden en que están en pantalla. */
export const SIDEBAR_SECTIONS = [
  'Inicio',
  'Movimientos',
  'Reportes',
  'Categorías',
  'Meta de ahorro',
  'Tarjetas',
  'Préstamos',
  'Presupuesto',
  'Ingresos recurrentes',
  'Seguridad social',
] as const;

export const SIDEBAR_NAME = new RegExp(`^(${SIDEBAR_SECTIONS.join('|')})$`);

/**
 * Dos toques seguidos antes de que la pantalla se redibuje, como un doble toque real. Con un `await` entre uno y otro,
 * el primero ya cerró la hoja o cambió la pantalla y el segundo cae en un nodo desmontado: la prueba no vería si
 * falta la protección contra el doble toque.
 */
export const pressTwice = (element: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => {
    await Promise.all([fireEvent.press(element), fireEvent.press(element)]);
  });

/**
 * Deja pendiente el cierre de sesión de Firebase: la sesión no termina de cerrarse y la hoja o la barra siguen en
 * pantalla, así que un segundo toque todavía encuentra el botón. Devuelve la función que lo termina.
 */
export function holdSignOut() {
  let release = () => {};
  jest.mocked(auth.signOut).mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  return () => act(async () => release());
}

type Rendered = { children?: (Rendered | string)[] | null } | string;

/** Todos los textos montados, en el orden en que están en pantalla (de arriba abajo). */
export function textsInOrder(): string[] {
  const out: string[] = [];
  const visit = (node: Rendered | Rendered[] | null) => {
    if (node == null) return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node === 'string') return void out.push(node);
    node.children?.forEach(visit);
  };
  visit(screen.toJSON() as Rendered | Rendered[] | null);
  return out;
}

/**
 * Espera el título propio de una pantalla de sección. Si el mismo texto es también el nombre de una entrada de la
 * barra, el título es una aparición más: así no se confunde la barra con la pantalla.
 */
export async function waitForScreenTitle(title: string, width: number) {
  const inBar =
    width >= 768 ? (SIDEBAR_SECTIONS as readonly string[]).includes(title) : title === 'Reportes';
  await waitFor(() =>
    expect(screen.getAllByText(title).length).toBeGreaterThanOrEqual(inBar ? 2 : 1),
  );
}

/** Los nombres de las cuatro pestañas de la barra inferior (en español). */
export const BAR_TAB_NAME = /^(Inicio|Movim\.|Reportes|Más)$/;

/**
 * Las pestañas de la barra inferior. Se buscan por su nombre: otras pantallas traen sus propias pestañas (Reportes
 * tiene el selector «Mes» / «Rango»), que no son de la barra.
 */
export const barTabs = (options: { selected?: boolean } = {}) =>
  screen.queryAllByRole('tab', { name: BAR_TAB_NAME, ...options });

// --- La forma de llegar a cada pantalla desde el Inicio, en móvil, para las pruebas de integración de las pantallas ---
// (antes se llegaba con los botones de la lista provisional del Inicio). Se pueden usar en cualquier prueba que
// monte el layout real con la sesión activa; el ancho de la ventana debe ser el de móvil (`setWidth(MOBILE)`).

/** Móvil: hoja «Más» y toque en una de sus filas por su título («Mis tarjetas», «Presupuesto», ...). */
export async function goToMoreRow(title: string) {
  await openMoreSheet();
  await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${title}`) }));
}

/** Móvil: hoja «Más» y toque en el encabezado del usuario («Ver perfil»). */
export async function goToProfile() {
  await openMoreSheet();
  await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));
}

/** Móvil: el «+» de la barra y, en su hoja, el botón de ingreso o de egreso (abre el registro de ese tipo). */
export async function startRegister(type: 'INCOME' | 'EXPENSE') {
  await openPlusSheet();
  await fireEvent.press(
    screen.getByRole('button', {
      name: type === 'INCOME' ? 'Registrar ingreso' : 'Registrar egreso',
    }),
  );
}
