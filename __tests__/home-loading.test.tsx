import { act, fireEvent, screen, waitFor, within } from 'expo-router/testing-library';
import { barTabs, DESKTOP, MOBILE, resetApp } from './helpers/navigation';
import {
  counts,
  gate,
  type Handler,
  homeBackend,
  type Http,
  LOADING,
  NETWORK_FAILURE,
  OFFLINE,
  openHome,
  paths,
  RETRY,
  SERVER_FAILURE,
  serverError,
  SUMMARY_LOADING,
  transactionsBody,
  unauthorized,
  useSeptember,
} from './helpers/home';

// La primera carga del Inicio (criteria/03-inicio.md, D18 y CA-RF20-63 a 68, issue #102): hasta que responde
// `GET /transactions` solo se ve el saludo y un esqueleto («Cargando tu resumen»); no se ve la vista completa ni se
// consulta nada de las tarjetas. Con la app real; solo se simula `fetch`, ruta por ruta.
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

const fetchMock = jest.fn();

/** Los movimientos responden cuando la prueba lo decide; `answer` es lo que contestan. */
const heldTransactions = (answer: unknown) => {
  const held = gate(answer);
  return { handler: (() => held.promise) as unknown as Handler, release: held.release };
};

const CARDS = ['period', 'indicators', 'savings', 'comparison'] as const;
const cardQueries = () => CARDS.map((kind) => paths(fetchMock, kind).length);

/** Lo que no puede verse mientras se espera a los movimientos: nada de la vista completa. */
function expectOnlySkeleton(width: number) {
  expect(screen.getAllByLabelText(SUMMARY_LOADING)).toHaveLength(1);
  expect(screen.queryByRole('tab', { name: 'Mes' })).toBeNull();
  expect(screen.queryByRole('tab', { name: 'Rango' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Mes siguiente' })).toBeNull();
  expect(screen.queryByText('Septiembre 2026')).toBeNull();
  [
    'Balance del mes',
    'Ingresos',
    'Egresos',
    'Deuda pendiente',
    'Ahorro del mes',
    'Últimos movimientos',
    'Aún no tienes movimientos',
  ].forEach((title) => expect(screen.queryByText(title)).toBeNull());
  Object.values(LOADING).forEach((label) => expect(screen.queryByLabelText(label)).toBeNull());
  expect(screen.queryByText(/\$/)).toBeNull();
  expect(screen.queryByRole('link', { name: 'Ver reportes detallados →' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Ver tarjetas' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Reintentar/ })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  // Los botones del Inicio solo existen en móvil; en escritorio los de la barra lateral no son del Inicio
  if (width === MOBILE) {
    expect(screen.queryByRole('button', { name: 'Ingreso' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Egreso' })).toBeNull();
  }
}

describe('Inicio: primera carga (D18)', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])(
    'CA-RF20-63 en %s, mientras llegan los movimientos solo se ve el saludo y el esqueleto',
    async (_name, width) => {
      homeBackend(fetchMock, { transactions: heldTransactions(transactionsBody()).handler });
      await openHome(width);

      expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
      expect(await screen.findByLabelText(SUMMARY_LOADING)).toBeOnTheScreen();
      expectOnlySkeleton(width);
      // El esqueleto no tiene textos ni controles
      const skeleton = screen.getByLabelText(SUMMARY_LOADING);
      expect(within(skeleton).queryByText(/./)).toBeNull();
      expect(within(skeleton).queryAllByRole('button')).toHaveLength(0);
      expect(within(skeleton).queryAllByRole('link')).toHaveLength(0);
      expect(within(skeleton).queryAllByRole('tab')).toHaveLength(0);
    },
  );

  it('CA-RF20-64 hasta que responden los movimientos no se consulta nada de las tarjetas', async () => {
    const held = heldTransactions(transactionsBody());
    homeBackend(fetchMock, { transactions: held.handler });
    await openHome(MOBILE);
    await screen.findByLabelText(SUMMARY_LOADING);

    // Pasa el tiempo (el arranque en frío de Render) y las tarjetas siguen sin consultarse
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(paths(fetchMock, 'transactions')).toEqual(['/transactions']);
    expect(cardQueries()).toEqual([0, 0, 0, 0]);
    expectOnlySkeleton(MOBILE);

    await act(async () => held.release());

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
    expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(paths(fetchMock, 'period')).toEqual(['/reports/period?month=2026-09']);
    expect(paths(fetchMock, 'indicators')).toEqual(['/indicators?month=2026-09']);
    expect(paths(fetchMock, 'savings')).toEqual(['/savings/progress?month=2026-09']);
    expect(paths(fetchMock, 'comparison')).toEqual([
      '/reports/comparison?type=balance&from=2026-08&to=2026-08',
    ]);
    expect(paths(fetchMock, 'transactions')).toEqual(['/transactions']);
  });

  it.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])(
    'CA-RF20-65 en %s, sin movimientos se pasa del esqueleto al estado vacío, sin ver la vista completa ni consultar las tarjetas',
    async (_name, width) => {
      const held = heldTransactions(transactionsBody([]));
      homeBackend(fetchMock, { transactions: held.handler });
      await openHome(width);
      await screen.findByLabelText(SUMMARY_LOADING);
      expectOnlySkeleton(width);

      await act(async () => held.release());

      expect(await screen.findByText('Aún no tienes movimientos')).toBeOnTheScreen();
      expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
      expect(screen.queryByRole('tab', { name: 'Mes' })).toBeNull();
      expect(screen.queryByRole('tab', { name: 'Rango' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
      expect(screen.queryByText('Septiembre 2026')).toBeNull();
      expect(screen.queryByText('Balance del mes')).toBeNull();
      expect(screen.queryByText('Últimos movimientos')).toBeNull();
      // Nunca se dibujaron las tarjetas: ninguna de sus consultas se hizo, ni antes ni después
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(cardQueries()).toEqual([0, 0, 0, 0]);
      expect(paths(fetchMock, 'transactions')).toEqual(['/transactions']);
    },
  );

  it.each([
    ['responden un error', serverError(), SERVER_FAILURE.transactions],
    ['no tienen conexión', OFFLINE, NETWORK_FAILURE],
  ] as [string, Http | symbol, string][])(
    'CA-RF20-66 si los movimientos %s, se ve la vista completa con el aviso y no el esqueleto ni el vacío',
    async (_case, failure, message) => {
      const held = heldTransactions(failure);
      homeBackend(fetchMock, { transactions: held.handler });
      await openHome(MOBILE);
      await screen.findByLabelText(SUMMARY_LOADING);

      await act(async () => held.release());

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
      expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();
      expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
      expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: RETRY.transactions })).toBeOnTheScreen();
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
      expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
      // Las cuatro consultas de las tarjetas se hicieron entonces, una vez cada una
      await waitFor(() => expect(cardQueries()).toEqual([1, 1, 1, 1]));
      expect(screen.queryByText(/Fallo interno|INTERNAL_ERROR/)).toBeNull();
    },
  );

  it('CA-RF20-67 si los movimientos responden 401, se ve el login sin esqueleto ni avisos', async () => {
    const held = heldTransactions(unauthorized());
    homeBackend(fetchMock, { transactions: held.handler });
    await openHome(MOBILE);
    await screen.findByLabelText(SUMMARY_LOADING);

    await act(async () => held.release());

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();
    expect(barTabs()).toHaveLength(0);
  });

  it('CA-RF20-68 «Reintentar movimientos» no devuelve al esqueleto: la vista completa sigue y solo carga esa lista', async () => {
    const second = gate(transactionsBody());
    let attempt = 0;
    homeBackend(fetchMock, {
      transactions: () => (++attempt === 1 ? serverError() : second.promise),
    });
    await openHome(MOBILE);
    const retry = await screen.findByRole('button', { name: RETRY.transactions });
    await screen.findByText('$ 1.250.000');

    await fireEvent.press(retry);

    expect(screen.getByLabelText(LOADING.transactions)).toBeOnTheScreen();
    expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.250.000')).toBeOnTheScreen();
    expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();

    await act(async () => second.release());

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    // Solo se volvió a pedir la lista; las tarjetas no se repitieron
    expect(paths(fetchMock, 'transactions')).toHaveLength(2);
    expect(counts(fetchMock)).toMatchObject({
      period: 1,
      indicators: 1,
      savings: 1,
      comparison: 1,
    });
  });
});
