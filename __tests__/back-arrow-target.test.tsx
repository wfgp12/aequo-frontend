import { fireEvent, screen, within } from 'expo-router/testing-library';
import {
  DESKTOP,
  goToMoreRow,
  MOBILE,
  mockBackend,
  openApp,
  resetApp,
  route,
} from './helpers/navigation';

// El objetivo táctil de la flecha «Volver» (criteria/03-navegacion.md, CA-RNF05-55 a 58, issue #99). Testing Library no
// mide píxeles ni deja ver las clases de un componente: se observa lo que la aplicación le pasa al botón «Volver» al
// dibujarlo (el runtime de JSX de NativeWind se envuelve para anotar las propiedades del elemento con ese nombre).
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

// Las propiedades se anotan en `globalThis` porque el runtime de JSX se carga antes que el resto del archivo.
jest.mock('react-native-css-interop/jsx-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      if (props?.accessibilityLabel === 'Volver') {
        ((globalThis as any).backSeen ??= []).push(props);
      }
      return fn(type, props, ...rest);
    };
  return { ...real, jsx: note(real.jsx), jsxs: note(real.jsxs) };
});
jest.mock('react-native-css-interop/jsx-dev-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-dev-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      if (props?.accessibilityLabel === 'Volver') {
        ((globalThis as any).backSeen ??= []).push(props);
      }
      return fn(type, props, ...rest);
    };
  return { ...real, jsxDEV: note(real.jsxDEV) };
});

const seen = (): Record<string, unknown>[] => ((globalThis as any).backSeen ??= []);

const fetchMock = jest.fn();

/** Las clases que la aplicación le dio al botón «Volver» la última vez que lo dibujó. */
const backClasses = () => {
  const button = seen()
    .filter((props) => typeof props.onPress === 'function')
    .at(-1);
  return String(button?.className ?? '').split(/\s+/);
};

const expectTarget = () => {
  const classes = backClasses();
  ['min-h-11', 'min-w-11', 'items-center', 'justify-center'].forEach((name) =>
    expect(classes).toContain(name),
  );
};

describe('Flecha de volver: objetivo táctil', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    seen().length = 0;
    mockBackend(fetchMock);
  });

  it.each([
    '/cards',
    '/loans',
    '/budget',
    '/categories',
    '/savings-goal',
    '/recurring-incomes',
    '/contributions',
  ])(
    'CA-RNF05-55 en móvil, el botón «Volver» de %s mide al menos 44 × 44 y centra su glifo',
    async (url) => {
      await openApp(url, { width: MOBILE });
      await screen.findByRole('button', { name: 'Volver' });

      expectTarget();
    },
  );

  it.each([
    ['/profile', MOBILE],
    ['/profile', DESKTOP],
    ['/cards/c1', MOBILE],
    ['/cards/c1', DESKTOP],
  ])(
    'CA-RNF05-56 %s con %s px: el botón «Volver» mide al menos 44 × 44 y centra su glifo',
    async (url, width) => {
      await openApp(url, { width });
      await screen.findByRole('button', { name: 'Volver' });

      expectTarget();
    },
  );

  it('CA-RNF05-57 conserva su nombre y su rol, lleva un ícono, y al tocarlo vuelve al Inicio', async () => {
    await openApp('/', { width: MOBILE });
    await goToMoreRow('Mis tarjetas');
    const back = await screen.findByRole('button', { name: 'Volver' });
    expect(route.path()).toBe('/cards');
    expect(within(back).queryAllByTestId(/^icon-/, { includeHiddenElements: true })).toHaveLength(
      1,
    );
    expect(within(back).queryByText('‹')).toBeNull();

    await fireEvent.press(back);

    expect(route.path()).toBe('/');
    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
  });

  it.each(['/reports', '/transactions'])(
    'CA-RNF05-58 en móvil, %s no lleva el botón «Volver»',
    async (url) => {
      await openApp(url, { width: MOBILE });
      await screen.findByRole('tab', { name: 'Inicio' });

      expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
    },
  );

  it.each(['/cards', '/reports'])(
    'CA-RNF05-58 en escritorio, %s no lleva el botón «Volver»',
    async (url) => {
      await openApp(url, { width: DESKTOP });
      await screen.findByRole('link', { name: 'Inicio' });

      expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull();
    },
  );
});
