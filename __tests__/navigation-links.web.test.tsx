// Tiene que ir primero: pone el DOM antes de que se cargue react-dom
import './helpers/dom';
import { FeedbackProvider } from '@/components/common/feedback';
import { MoreSheet } from '@/components/navigation/more-sheet';
import { Sidebar } from '@/components/navigation/sidebar';
import { router, Slot, usePathname } from 'expo-router';
import { ExpoRoot } from 'expo-router/build/ExpoRoot';
import { inMemoryContext } from 'expo-router/build/testing-library/context-stubs';
import { act, useState } from 'react';

// Los enlaces de la navegación en la web (criteria/03-navegacion.md, CA-RNF05-177 a 183, issue #155). El fallo solo
// existe en el navegador: aquí se dibujan la barra lateral y la hoja «Más» reales con react-native-web en un DOM, con
// el router real de Expo y unas vistas de relleno. «Sin recargar» = el clic del `<a>` queda cancelado
// (`defaultPrevented`); si no, el navegador carga la dirección y la app empieza de cero.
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
// Vista nativa que Expo Router carga aunque aquí no se dibuje ninguna pila
jest.mock('expo-glass-effect', () => ({
  GlassView: () => null,
  isLiquidGlassAvailable: () => false,
}));
jest.mock('@/components/ui/icon', () => ({ Icon: () => null }));
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({
    session: { user: { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null } },
    signOut: jest.fn(),
  }),
}));

const PATHS = [
  '/',
  '/transactions',
  '/reports',
  '/categories',
  '/savings-goal',
  '/cards',
  '/loans',
  '/budget',
  '/recurring-incomes',
  '/contributions',
  '/profile',
];

/** La ruta que está abierta, según la propia app. */
let path = '';

function Sheet() {
  const [open, setOpen] = useState(true);
  return open ? <MoreSheet onClose={() => setOpen(false)} /> : null;
}

function layout(Menu: () => React.ReactNode) {
  return function Layout() {
    path = usePathname();
    return (
      <>
        <Menu />
        <Slot />
      </>
    );
  };
}

type Root = { render: (node: React.ReactNode) => void; unmount: () => void };
// Con `require`: el proyecto no trae los tipos de react-dom
const { createRoot } = require('react-dom/client') as { createRoot: (node: Element) => Root };

let root: Root;
let container: HTMLElement;

async function open(Menu: () => React.ReactNode, initial: string) {
  const routes = Object.fromEntries(
    PATHS.map((route) => [route === '/' ? 'index' : route.slice(1), () => null]),
  );
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  const context = inMemoryContext({ _layout: layout(Menu), ...routes });
  await act(async () =>
    root.render(
      <FeedbackProvider>
        <ExpoRoot context={context} location={initial} />
      </FeedbackProvider>,
    ),
  );
  await settle();
}

const settle = () =>
  act(async () => {
    jest.runOnlyPendingTimers();
  });

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
});

// Avisos propios de este montaje (jsdom no sabe cargar páginas; faltan piezas nativas): tapaban los fallos
const NOISE = /Not implemented: navigation|BackHandler|RNCSafeAreaProvider|onInsetsChange/;
const report = console.error;

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'error').mockImplementation((...args) => {
    if (!NOISE.test(args.map(String).join(' '))) report(...args);
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  jest.useRealTimers();
});

/** El control que se anuncia como enlace y cuyo texto empieza así. */
function link(text: string): HTMLElement {
  const found = [...document.body.querySelectorAll<HTMLElement>('a[href], [role="link"]')].filter(
    (element) => element.textContent?.startsWith(text),
  );
  expect(found).toHaveLength(1);
  return found[0];
}

/** Lo que el usuario toca: el texto más interno del enlace (el clic sube hasta el `<a>`). */
function inside(element: HTMLElement) {
  let node: Element = element;
  while (node.firstElementChild) node = node.firstElementChild;
  return node;
}

/** Un clic como el del navegador. Devuelve el evento: `defaultPrevented` dice si el navegador se queda quieto. */
async function click(element: Element, init: MouseEventInit = {}, type = 'click') {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
  await act(async () => {
    element.dispatchEvent(event);
  });
  await settle();
  return event;
}

/** Enter sobre un enlace con foco: el navegador, si nadie cancela la tecla, produce además un clic en el `<a>`. */
async function pressEnter(element: HTMLElement) {
  const init = { bubbles: true, cancelable: true, key: 'Enter' };
  const down = new KeyboardEvent('keydown', init);
  await act(async () => {
    element.focus();
    element.dispatchEvent(down);
  });
  const followed = down.defaultPrevented ? null : await click(element, { detail: 0 });
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent('keyup', init));
  });
  await settle();
  return { reloads: !down.defaultPrevented && !followed?.defaultPrevented };
}

const sheetOpen = () => document.body.textContent?.includes('Planificación') ?? false;

// [dónde, vista de partida, comienzo del texto del enlace, destino, componente]
const LINKS = [
  ['barra lateral', '/', 'Movimientos', '/transactions', Sidebar],
  ['barra lateral', '/', 'Reportes', '/reports', Sidebar],
  ['barra lateral', '/', 'Categorías', '/categories', Sidebar],
  ['barra lateral', '/', 'Meta de ahorro', '/savings-goal', Sidebar],
  ['barra lateral', '/', 'Tarjetas', '/cards', Sidebar],
  ['barra lateral', '/', 'Préstamos', '/loans', Sidebar],
  ['barra lateral', '/', 'Presupuesto', '/budget', Sidebar],
  ['barra lateral', '/', 'Ingresos recurrentes', '/recurring-incomes', Sidebar],
  ['barra lateral', '/', 'Seguridad social', '/contributions', Sidebar],
  ['barra lateral', '/cards', 'Inicio', '/', Sidebar],
  ['pie de la barra lateral', '/', 'Ana Prueba', '/profile', Sidebar],
  ['hoja «Más»', '/', 'Ana Prueba', '/profile', Sheet],
  ['hoja «Más»', '/', 'Mis tarjetas', '/cards', Sheet],
  ['hoja «Más»', '/', 'Mis préstamos', '/loans', Sheet],
  ['hoja «Más»', '/', 'Presupuesto', '/budget', Sheet],
  ['hoja «Más»', '/', 'Meta de ahorro', '/savings-goal', Sheet],
  ['hoja «Más»', '/', 'Mis categorías', '/categories', Sheet],
  ['hoja «Más»', '/', 'Ingresos recurrentes', '/recurring-incomes', Sheet],
  ['hoja «Más»', '/', 'Seguridad social', '/contributions', Sheet],
] as const;

// Un enlace de cada sitio, para lo que no depende del destino: [dónde, texto, destino, componente]
const PLACES = [
  ['barra lateral', 'Movimientos', '/transactions', Sidebar],
  ['pie de la barra lateral', 'Ana Prueba', '/profile', Sidebar],
  ['hoja «Más»', 'Mis tarjetas', '/cards', Sheet],
  ['nombre en la hoja «Más»', 'Ana Prueba', '/profile', Sheet],
] as const;

describe('Enlaces de la navegación en la web', () => {
  it.each(LINKS)(
    'CA-RNF05-177 %s, estando en %s: el clic en «%s» abre %s sin recargar la app',
    async (_place, from, text, to, Menu) => {
      await open(Menu, from);
      expect(path).toBe(from);

      const event = await click(inside(link(text)));

      expect(event.defaultPrevented).toBe(true);
      expect(path).toBe(to);
    },
  );

  it.each(PLACES)(
    'CA-RNF05-178 %s: Enter sobre «%s» abre %s sin recargar la app',
    async (_place, text, to, Menu) => {
      await open(Menu, '/');

      const { reloads } = await pressEnter(link(text));

      expect(reloads).toBe(false);
      expect(path).toBe(to);
    },
  );

  it.each(LINKS)(
    'CA-RNF05-179 %s, estando en %s: «%s» es un enlace real con la dirección %s',
    async (_place, from, text, to, Menu) => {
      await open(Menu, from);

      const element = link(text);

      expect(element.tagName).toBe('A');
      expect(element.getAttribute('href')).toBe(to);
    },
  );

  describe.each(PLACES)('%s, «%s» hacia %s', (_place, text, _to, Menu) => {
    it.each([
      ['Ctrl+clic', { ctrlKey: true }, 'click'],
      ['Cmd+clic', { metaKey: true }, 'click'],
      ['Mayús+clic', { shiftKey: true }, 'click'],
      ['el botón central', { button: 1 }, 'auxclick'],
    ])(
      'CA-RNF05-180 %s se deja al navegador y la app no cambia de vista',
      async (_gesture, init, type) => {
        await open(Menu, '/');

        const event = await click(inside(link(text)), init, type);

        expect(event.defaultPrevented).toBe(false);
        expect(path).toBe('/');
      },
    );
  });

  it.each([
    ['barra lateral', '/transactions', 'Movimientos'],
    ['pie de la barra lateral', '/profile', 'Ana Prueba'],
  ])(
    'CA-RNF05-181 %s: estando en %s, el clic en «%s» ni recarga ni vuelve a abrir la vista',
    async (_place, current, text) => {
      await open(Sidebar, current);
      const element = link(text);

      const event = await click(inside(element));

      // Si sigue siendo un `<a>` con dirección, el clic tiene que quedar cancelado
      if (element.closest('a[href]')) expect(event.defaultPrevented).toBe(true);
      expect(path).toBe(current);
      expect(router.canGoBack()).toBe(false);
    },
  );

  it.each([
    ['/cards', 'Mis tarjetas'],
    ['/profile', 'Ana Prueba'],
  ])(
    'CA-RNF05-181 hoja «Más»: estando en %s, el clic en «%s» cierra la hoja sin recargar ni reabrir',
    async (current, text) => {
      await open(Sheet, current);
      const element = link(text);

      const event = await click(inside(element));

      if (element.closest('a[href]')) expect(event.defaultPrevented).toBe(true);
      expect(sheetOpen()).toBe(false);
      expect(path).toBe(current);
      expect(router.canGoBack()).toBe(false);
    },
  );

  it.each(['Mis tarjetas', 'Ana Prueba'])(
    'CA-RNF05-182 la hoja «Más» se cierra al navegar con «%s»',
    async (text) => {
      await open(Sheet, '/');
      expect(sheetOpen()).toBe(true);

      const event = await click(inside(link(text)));

      expect(event.defaultPrevented).toBe(true);
      expect(path).not.toBe('/');
      expect(sheetOpen()).toBe(false);
    },
  );

  it('CA-RNF05-183 la barra lateral cambia de sección sin dejar la anterior en el historial', async () => {
    await open(Sidebar, '/');

    await click(inside(link('Movimientos')));

    expect(path).toBe('/transactions');
    expect(router.canGoBack()).toBe(false);
  });

  it('CA-RNF05-183 desde la hoja «Más» se puede volver a la vista de la que se salió, con un solo paso', async () => {
    await open(Sheet, '/');

    await click(inside(link('Mis tarjetas')));
    expect(path).toBe('/cards');
    await act(async () => router.back());
    await settle();

    expect(path).toBe('/');
    expect(router.canGoBack()).toBe(false);
  });
});
