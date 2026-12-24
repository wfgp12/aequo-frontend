import { createPurchase } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { wait } from './helpers/card-purchase';
import { VISA_ID } from './helpers/cards-data';
import { resetDevice } from './helpers/device-storage';
import { press, settle, toMobileSummary, WARNING } from './helpers/draft';
import { DESKTOP, MOBILE, mockBackend, openApp, resetApp, route, user } from './helpers/navigation';
import { chip, chooseVisa, fillIn, serve, tapTwice } from './helpers/register-desktop';

// Ir a revisar desde el aviso y el área de toque de «✕» (criteria/14-borrador-registro.md, CA-RF06-119 a 122, issue
// #147). App real: rutas y navegación; los Adapters del registro y `fetch` están simulados.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn() } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

// Testing Library no mide píxeles: se anota lo que la app le pasa a «✕» y a los enlaces al dibujarlos (como en
// back-arrow-target.test.tsx).
jest.mock('react-native-css-interop/jsx-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      ((globalThis as any).drawn ??= []).push(props);
      return fn(type, props, ...rest);
    };
  return { ...real, jsx: note(real.jsx), jsxs: note(real.jsxs) };
});
jest.mock('react-native-css-interop/jsx-dev-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-dev-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      ((globalThis as any).drawn ??= []).push(props);
      return fn(type, props, ...rest);
    };
  return { ...real, jsxDEV: note(real.jsxDEV) };
});

type Props = Record<string, any>;
const drawn = (): Props[] => ((globalThis as any).drawn ??= []);
const textOf = (node: any): string =>
  typeof node === 'string'
    ? node
    : Array.isArray(node)
      ? node.map(textOf).join('')
      : node?.props
        ? textOf(node.props.children)
        : '';
/** Las clases de los elementos tocables con ese nombre o ese texto. */
const classesOf = (name: string) =>
  drawn()
    .filter(
      (p) => p && (p.onPress || p.href || p.role === 'link' || p.accessibilityRole === 'link'),
    )
    .filter((p) => p.accessibilityLabel === name || textOf(p.children) === name)
    .flatMap((p) => String(p.className ?? '').split(/\s+/));
const HEIGHT = /^((min-h|h|size)-(11|12|14|16)|(min-h|h)-\[44px\])$/;
const WIDTH = /^((min-w|w|size)-(11|12|14|16)|(min-w|w)-\[44px\])$/;

const create = jest.mocked(createTransaction);
const buy = jest.mocked(createPurchase);
const fetchMock = jest.fn();
const EXPENSE = '/new-transaction?type=EXPENSE';
const network = () => new (jest.requireActual('@/lib/api/client').NetworkError)();
const ACTIVITY_LINK = 'Ver Movimientos';
const CARD_LINK = 'Ver la tarjeta';

const go = async (path: string) => {
  await act(async () => router.push(path as never));
  await settle();
};
const back = async () => {
  await act(async () => router.back());
  await settle();
};
const toRegister = async () => {
  await go(EXPENSE);
  await screen.findByRole('button', { name: /^(Guardar|Siguiente)$/ });
  await settle();
};
const link = (name: string) => screen.getByRole('link', { name });
const follow = async (name: string) => {
  await fireEvent.press(link(name));
  await settle();
};
const asked = (pattern: RegExp) =>
  fetchMock.mock.calls.filter(([url]) => pattern.test(String(url))).length;
const amountShown = () =>
  screen.queryByLabelText('Monto en pesos', { includeHiddenElements: true });

/** Un envío sin respuesta, salir sin cancelar y volver: el registro queda recuperado y con el aviso. */
async function recovered(width: number, withCard = false) {
  if (withCard) buy.mockRejectedValueOnce(network());
  else create.mockRejectedValueOnce(network());
  await toRegister();
  if (width === DESKTOP) {
    await screen.findByRole('button', { name: 'Alimentación' });
    await fillIn();
    if (withCard) await chooseVisa();
    await settle();
  } else await toMobileSummary();
  await press('Guardar');
  await back();
  await toRegister();
  await wait(400);
  await settle();
}

beforeEach(() => {
  resetApp();
  resetDevice();
  serve();
  mockBackend(fetchMock, { login: user });
  drawn().length = 0;
});

describe('Ir a revisar desde el aviso', () => {
  it.each([
    ['escritorio', DESKTOP],
    ['móvil', MOBILE],
  ])(
    'CA-RF06-119 en %s, «Ver Movimientos» pide la lista de nuevo, cierra el registro y conserva el borrador',
    async (_c, width) => {
      await openApp('/', { width });
      await go('/transactions');
      await recovered(width);
      const before = asked(/\/transactions(\?|$)/);

      await follow(ACTIVITY_LINK);

      expect(route.path()).toBe('/transactions');
      expect(screen.queryByText('¿Seguro que quieres cancelar?')).toBeNull();
      expect(amountShown()).toBeNull();
      expect(asked(/\/transactions(\?|$)/)).toBeGreaterThan(before);
      expect(create).toHaveBeenCalledTimes(1);

      await toRegister();
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await press('Guardar');
      expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
    },
  );

  it.each([
    ['otra tarjeta', () => fireEvent.press(chip(/^Amex/))],
    ['efectivo', () => fireEvent.press(chip('Efectivo'))],
  ])(
    'CA-RF06-120 «Ver la tarjeta» lleva a la del primer envío aunque ahora haya elegido %s',
    async (_c, change) => {
      const detail = new RegExp(`/cards/${VISA_ID}$`);
      await openApp('/', { width: DESKTOP });
      await go(`/cards/${VISA_ID}`);
      await recovered(DESKTOP, true);
      await change();
      await settle();
      const before = asked(detail);

      await follow(CARD_LINK);

      expect(route.path()).toBe(`/cards/${VISA_ID}`);
      expect(screen.queryByText('¿Seguro que quieres cancelar?')).toBeNull();
      expect(amountShown()).toBeNull();
      expect(asked(detail)).toBeGreaterThan(before);
      expect(buy).toHaveBeenCalledTimes(1);
      await toRegister();
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
    },
  );

  it('CA-RF06-121 dos toques seguidos en el enlace navegan una sola vez', async () => {
    await openApp('/', { width: DESKTOP });
    await recovered(DESKTOP);

    await tapTwice(link(ACTIVITY_LINK));
    await settle();
    expect(route.path()).toBe('/transactions');
    await back();

    expect(route.path()).not.toBe('/transactions');
    expect(amountShown()).toBeNull();
  });

  it('CA-RF06-121 mientras se guarda, el enlace está deshabilitado', async () => {
    await openApp('/', { width: DESKTOP });
    await recovered(DESKTOP);
    expect(link(ACTIVITY_LINK)).toBeEnabled();
    create.mockReturnValueOnce(new Promise(() => undefined));

    await press('Guardar');

    expect(link(ACTIVITY_LINK)).toBeDisabled();
  });

  it('CA-RF06-121 el enlace a Movimientos mide al menos 44 de alto', async () => {
    await openApp('/', { width: MOBILE });
    await recovered(MOBILE);

    expect(link(ACTIVITY_LINK)).toBeOnTheScreen();
    expect(classesOf(ACTIVITY_LINK).some((c) => HEIGHT.test(c))).toBe(true);
  });

  it('CA-RF06-121 el enlace a la tarjeta mide al menos 44 de alto', async () => {
    await openApp('/', { width: DESKTOP });
    await recovered(DESKTOP, true);

    expect(link(CARD_LINK)).toBeOnTheScreen();
    expect(classesOf(CARD_LINK).some((c) => HEIGHT.test(c))).toBe(true);
  });
});

describe('«✕»: área de toque', () => {
  it.each([EXPENSE, '/cash-advance', '/new-loan'])(
    'CA-RF06-122 en %s el propio botón mide al menos 44 × 44',
    async (url) => {
      await openApp(url, { width: MOBILE });
      await screen.findByRole('button', { name: 'Cerrar' });
      await settle();

      const classes = classesOf('Cerrar');
      expect(classes.some((c) => HEIGHT.test(c))).toBe(true);
      expect(classes.some((c) => WIDTH.test(c))).toBe(true);
    },
  );
});
