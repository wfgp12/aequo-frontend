import { getCard, getProjection } from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { listCategories } from '@/lib/api/categories';
import { listTransactions } from '@/lib/api/transactions';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import {
  advanceForm,
  cardPaymentForm,
  debtPaymentForm,
  failWith,
  LINK,
  loanForm,
  payNowForm,
  posts,
  rows,
  settle,
} from './helpers/duplicates';
import * as card from './helpers/card-detail';
import {
  OPTION,
  purchaseOf,
  purchaseToSummary,
  selectCard,
  selectInstallments,
  toCards,
  toDate,
  wait,
  writeValue,
} from './helpers/card-purchase';
import { VISA_ID } from './helpers/cards-data';
import { resetDevice } from './helpers/device-storage';
import { press, RECOVERED, toMobileSummary, WARNING } from './helpers/draft';
import * as loans from './helpers/loans';
import { DESKTOP, MOBILE, mockBackend, openApp, resetApp, route } from './helpers/navigation';
import { chooseVisa, fillIn, serve } from './helpers/register-desktop';
import { CREATED, fakeBackend, HINT, REPLAYED, realWrites } from './helpers/replay';
import { dismissWindow } from './helpers/feedback';

// «Ver Movimientos» pide la lista de nuevo, como CA-RF06-119 (criteria/16-duplicados-formularios.md, CA-RF06-156,
// issue #148). App real: rutas y navegación; los Adapters y `fetch` están simulados.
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
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/transactions');

afterEach(() => jest.useRealTimers());

const go = async (path: string) => {
  await act(async () => router.push(path as never));
  await settle();
};

const PATHS: Record<string, string> = {
  Préstamo: '/new-loan',
  Avance: '/cash-advance',
  Abono: `/loans/${loans.DAD.id}?name=${loans.DAD.creditor}`,
  'Pago de tarjeta': `/cards/${VISA_ID}?name=Visa`,
  'Pago de gasto fijo': '/budget',
};

it.each(
  rows([loanForm, advanceForm, debtPaymentForm, cardPaymentForm, payNowForm]).map(
    ([name, form]) => {
      return [name, form, PATHS[name]] as const;
    },
  ),
)('CA-RF06-156 (%s) «Ver Movimientos» pide la lista de nuevo', async (_name, form, path) => {
  resetApp();
  mockBackend(jest.fn());
  jest.useFakeTimers({ now: form.today });
  jest.mocked(listCategories).mockResolvedValue([]);
  jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
  await openApp('/transactions', { validForMs: 24 * 3600_000 });
  jest.setSystemTime(form.today);
  await settle();
  form.prepare();
  jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
  await go(path);
  await form.open();
  await form.fill();
  await settle();
  await failWith(form, new NetworkError());
  await dismissWindow();
  const before = jest.mocked(listTransactions).mock.calls.length;

  await fireEvent.press(screen.getByRole('link', { name: LINK }));
  await settle();

  expect(route.path()).toBe('/transactions');
  await waitFor(() =>
    expect(jest.mocked(listTransactions).mock.calls.length).toBeGreaterThan(before),
  );
  expect(posts(form)).toBe(1);
});

it.each(
  rows([loanForm, advanceForm, debtPaymentForm, cardPaymentForm, payNowForm]).map(
    ([name, form]) => [name, form] as const,
  ),
)(
  'CA-RF06-170 (%s) desde «Ya se había guardado», «Ver Movimientos» pide la lista de nuevo',
  async (name, form) => {
    resetApp();
    mockBackend(jest.fn());
    jest.useFakeTimers({ now: form.today });
    jest.mocked(listCategories).mockResolvedValue([]);
    jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
    await openApp('/transactions', { validForMs: 24 * 3600_000 });
    jest.setSystemTime(form.today);
    await settle();
    form.prepare();
    jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
    await go(PATHS[name]);
    await form.open();
    await form.fill();
    await settle();
    realWrites();
    const server = fakeBackend(CREATED[name]());
    server.next('replayed');
    await fireEvent.press(form.saveButton());
    await screen.findByText(REPLAYED);
    // /new-loan, el avance y las hojas no ofrecen «Registrar otro» (criteria/23, D18)
    expect(screen.queryByRole('button', { name: 'Registrar otro' })).toBeNull();
    const before = jest.mocked(listTransactions).mock.calls.length;

    await fireEvent.press(screen.getByRole('link', { name: LINK }));
    await settle();

    expect(route.path()).toBe('/transactions');
    await waitFor(() =>
      expect(jest.mocked(listTransactions).mock.calls.length).toBeGreaterThan(before),
    );
    expect(server.posts()).toHaveLength(1);
  },
);

// --- Ingreso, egreso y compra con tarjeta (CA-RF06-174) ---

type Kind = {
  path: string;
  body: () => unknown;
  link: string;
  to: string;
  /** Lo que se vuelve a pedir al ir a revisar. */
  reload: () => jest.Mock[];
  fill: (width: number) => Promise<unknown>;
};
const movements = () => [jest.mocked(listTransactions) as unknown as jest.Mock];
const KINDS: Record<string, Kind> = {
  Ingreso: {
    path: '/new-transaction?type=INCOME',
    body: () => ({ id: 't1' }),
    link: LINK,
    to: '/transactions',
    reload: movements,
    fill: async (width) => {
      if (width === DESKTOP) {
        await screen.findByRole('button', { name: 'Salario' });
        return fillIn('45000', 'Salario', 'Transferencia');
      }
      await writeValue('45000');
      await press('Salario');
      await press('Transferencia');
      await press('Hoy');
    },
  },
  Egreso: {
    path: '/new-transaction?type=EXPENSE',
    body: () => ({ id: 't1' }),
    link: LINK,
    to: '/transactions',
    reload: movements,
    fill: async (width) => {
      if (width !== DESKTOP) return toMobileSummary();
      await screen.findByRole('button', { name: 'Alimentación' });
      await fillIn();
    },
  },
  'Compra con tarjeta': {
    path: '/new-transaction?type=EXPENSE',
    body: () => purchaseOf(),
    link: 'Ver la tarjeta',
    to: `/cards/${VISA_ID}`,
    reload: () => [getCard, getProjection].map((fn) => jest.mocked(fn) as unknown as jest.Mock),
    fill: async (width) => {
      if (width === DESKTOP) {
        await screen.findByRole('button', { name: 'Alimentación' });
        await fillIn();
        return chooseVisa();
      }
      await toCards('1254700');
      await selectCard(OPTION.visa);
      await selectInstallments(3);
      await toDate();
      await purchaseToSummary();
    },
  },
};
const CASES = Object.keys(KINDS).flatMap((kind) =>
  (
    [
      ['móvil', MOBILE],
      ['escritorio', DESKTOP],
    ] as const
  ).map(([where, width]) => [kind, where, width] as const),
);

const amount = () => screen.queryByLabelText('Monto en pesos', { includeHiddenElements: true });

async function register(kind: Kind, width: number) {
  await go(kind.path);
  await screen.findByRole('button', { name: /^(Guardar|Siguiente)$/ });
  await settle();
  await kind.fill(width);
  await wait(400);
  await settle();
}

/** El registro lleno, con el backend simulado en `fetch` y «Movimientos» ya visitado. */
async function ready(kind: Kind, width: number) {
  resetApp();
  resetDevice();
  mockBackend(jest.fn());
  serve();
  card.serveDetail();
  jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
  jest.useFakeTimers({ now: new Date(2026, 10, 19, 12) });
  await openApp('/transactions', { width, validForMs: 24 * 3600_000 });
  jest.setSystemTime(new Date(2026, 10, 19, 12));
  await settle();
  realWrites();
  const server = fakeBackend(kind.body());
  await register(kind, width);
  return server;
}

const textOf = (node: any): string =>
  typeof node === 'string' ? node : (node?.children ?? []).map(textOf).join(' ');

async function expectReplayed(kind: Kind) {
  await screen.findByText(REPLAYED);
  expect(screen.getByText(HINT)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Listo' })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: kind.link })).toBeOnTheScreen();
  expect(screen.queryByText('¡Listo!')).toBeNull();
  // criteria/23, D18 (#176): además del enlace, se puede empezar otro registro
  expect(screen.getByRole('button', { name: 'Registrar otro' })).toBeOnTheScreen();
  expect(screen.queryByText(WARNING)).toBeNull();
  // Los dos textos se anuncian a los lectores de pantalla
  const announced = screen.getAllByRole('alert').map(textOf).join(' ');
  expect(announced).toMatch(REPLAYED);
  expect(announced).toMatch(HINT);
  // Sin marca de éxito, sin cifras ni cuotas y sin nada que vuelva a guardar
  expect(screen.queryByTestId('success-check', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByText(/\$\s?\d/)).toBeNull();
  expect(screen.queryByText(/cuota/i)).toBeNull();
  expect(screen.queryByText(/^Guardar/)).toBeNull();
  expect(screen.queryByRole('button', { name: /^Guardar/ })).toBeNull();
}

it.each(CASES)(
  'CA-RF06-174 (%s en %s) repetido: dice que ya estaba y su enlace lleva a verlo',
  async (name, _where, width) => {
    const kind = KINDS[name];
    const server = await ready(kind, width);
    // En móvil es un reintento tras perder la respuesta; en escritorio, el primer toque
    if (width === MOBILE) {
      server.next('lost', 'replayed');
      await press('Guardar');
    } else server.next('replayed');
    await press('Guardar');
    await expectReplayed(kind);
    expect(server.posts()).toHaveLength(width === MOBILE ? 2 : 1);
    kind.reload().forEach((mock) => mock.mockClear());

    await fireEvent.press(screen.getByRole('link', { name: kind.link }));
    await settle();

    expect(route.path()).toBe(kind.to);
    await waitFor(() => kind.reload().forEach((mock) => expect(mock).toHaveBeenCalled()));
  },
);

it.each(CASES)(
  'CA-RF06-174 (%s en %s) «Registrar otro» empieza uno limpio del mismo tipo, con otra clave',
  async (name, _where, width) => {
    const kind = KINDS[name];
    const server = await ready(kind, width);
    server.next('replayed');
    await press('Guardar');
    await expectReplayed(kind);

    await press('Registrar otro');

    expect(screen.queryByText(REPLAYED)).toBeNull();
    expect(screen.queryByText(RECOVERED)).toBeNull();
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(amount()?.props.value).toBe('');
    // El mismo llenado sirve solo si es del mismo tipo (las categorías cambian con él)
    await kind.fill(width);
    await wait(400);
    await press('Guardar');
    await screen.findByText('¡Listo!');
    expect(server.posts()).toHaveLength(2);
    expect(server.keyOf(1)).not.toBe(server.keyOf(0));
  },
);

it.each(CASES)(
  'CA-RF06-174 (%s en %s) tras «Listo» no queda borrador y el siguiente guardado lleva otra clave',
  async (name, _where, width) => {
    const kind = KINDS[name];
    const server = await ready(kind, width);
    server.next('replayed');
    await press('Guardar');
    await expectReplayed(kind);

    await press('Listo');
    // Se vuelve a la pantalla desde la que se abrió el registro
    await waitFor(() => expect(route.path()).toBe('/transactions'));
    await go(kind.path);

    expect(screen.queryByText(RECOVERED)).toBeNull();
    expect(screen.queryByText(WARNING)).toBeNull();
    expect(amount()?.props.value ?? '').toBe('');
    await kind.fill(width);
    await wait(400);
    await press('Guardar');
    await screen.findByText('¡Listo!');
    expect(server.posts()).toHaveLength(2);
    expect(server.keyOf(1)).not.toBe(server.keyOf(0));
  },
);
