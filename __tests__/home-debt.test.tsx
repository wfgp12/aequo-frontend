import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { DESKTOP, MOBILE, resetApp, route, textsInOrder } from './helpers/navigation';
import { DEBT, SHOWN, TECHNICAL_DEBT, TEXT_DEBT } from './helpers/debt-summary';
import {
  type Handler,
  allPaths,
  gate,
  Http,
  homeBackend,
  LOADING,
  NETWORK_FAILURE,
  OFFLINE,
  openHome,
  paths,
  PENDING,
  serverError,
  textsBetween,
  transactionsBody,
  unauthorized,
  useSeptember,
} from './helpers/home';

// La deuda total en el Inicio (criteria/11-deuda-inicio-reportes.md, CA-RF48-G05 a G14 y G22): la tarjeta «Deuda pendiente»
// muestra lo que el backend ya sumó. Con la app real; solo se simula `fetch`, ruta por ruta.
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

const WIDTHS = [
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
] as const;
/** Lo que viene justo después de la tarjeta de deuda: en móvil «Ahorro del mes»; en escritorio, el enlace a Reportes. */
const endOfCard = (width: number) =>
  width === MOBILE ? 'Ahorro del mes' : 'Ver reportes detallados →';
const insideCard = (width: number) => textsBetween(TEXT_DEBT.homeTitle, endOfCard(width)) ?? [];
const retryButton = () => screen.getByRole('button', { name: TEXT_DEBT.retry });

beforeEach(() => {
  useSeptember();
  resetApp();
  jest.clearAllMocks();
  homeBackend(fetchMock);
});

describe.each(WIDTHS)('Inicio, deuda pendiente: en %s', (_name, width) => {
  it('CA-RF48-G05 la tarjeta muestra el total, «Tarjetas», «Préstamos» y la nota, en ese orden', async () => {
    await openHome(width);

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    await screen.findByText('Mercado');
    const inside = insideCard(width);
    const order = [SHOWN.total, SHOWN.cards, SHOWN.loans, TEXT_DEBT.note].map((text) =>
      inside.indexOf(text),
    );
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // «Tarjetas» y «Préstamos» salen dos veces: la fila de la cifra y el acceso
    expect(inside.filter((text) => text === 'Tarjetas')).toHaveLength(2);
    expect(inside.filter((text) => text === 'Préstamos')).toHaveLength(2);
    // En móvil va entre «Egresos» y «Ahorro del mes»; en escritorio, debajo de las cuatro cifras
    const texts = textsInOrder();
    expect(texts.indexOf('Egresos')).toBeLessThan(texts.indexOf(TEXT_DEBT.homeTitle));
    if (width === DESKTOP)
      expect(texts.indexOf('Ahorro del mes')).toBeLessThan(texts.indexOf(TEXT_DEBT.homeTitle));
  });

  it('CA-RF48-G06 el título es un encabezado, cada cifra se lee «etiqueta, valor» y los enlaces siguen', async () => {
    await openHome(width);
    await screen.findByText(SHOWN.total);

    expect(screen.getByRole('header', { name: TEXT_DEBT.homeTitle })).toBeOnTheScreen();
    expect(screen.getByLabelText(`Total, ${SHOWN.total}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Tarjetas, ${SHOWN.cards}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Préstamos, ${SHOWN.loans}`)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver tarjetas' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver préstamos' })).toBeOnTheScreen();
    expect(screen.queryByText(/Ver detalle|See details/)).toBeNull();
  });

  it.each([
    ['Ver tarjetas', '/cards'],
    ['Ver préstamos', '/loans'],
  ])('CA-RF48-G06 el enlace «%s» abre %s', async (name, path) => {
    await openHome(width);
    await screen.findByText('Mercado');

    await fireEvent.press(screen.getByRole('link', { name }));

    expect(route.path()).toBe(path);
  });

  it('CA-RF48-G07 el total es el del backend, no una suma: cada cifra se redondea sola', async () => {
    homeBackend(fetchMock, {
      debt: { cards: 1000000.4, loans: 2000000.4, total: 3000005 },
    });
    await openHome(width);

    expect(await screen.findByText('$ 3.000.005')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total, $ 3.000.005')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tarjetas, $ 1.000.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 2.000.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 3.000.000')).toBeNull();
  });

  it('CA-RF48-G08 se pide una vez, sin parámetros, y nunca se consultan tarjetas, deudas ni préstamos', async () => {
    await openHome(width);
    await screen.findByText(SHOWN.total);
    await screen.findByText('Mercado');

    expect(paths(fetchMock, 'debt')).toEqual(['/debt-summary']);
    const [, init] = fetchMock.mock.calls.find(([url]) => /\/debt-summary$/.test(String(url)))!;
    expect(init.method ?? 'GET').toBe('GET');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(allPaths(fetchMock).filter((path) => /^\/(cards|debts|loans)/.test(path))).toEqual([]);
  });

  it('CA-RF48-G08 al cambiar de mes no se vuelve a pedir, no aparece su indicador y las cifras no cambian', async () => {
    await openHome(width);
    await screen.findByText(SHOWN.total);
    await screen.findByText('Mercado');

    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(await screen.findByText('Agosto 2026')).toBeOnTheScreen();
    await waitFor(() => expect(paths(fetchMock, 'period')).toHaveLength(2));
    await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
    await screen.findByText('Septiembre 2026');

    expect(paths(fetchMock, 'debt')).toHaveLength(1);
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
    expect(screen.getByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getByText(SHOWN.cards)).toBeOnTheScreen();
    expect(screen.getByText(SHOWN.loans)).toBeOnTheScreen();
  });

  it('CA-RF48-G09 con deuda 0 se ve «$ 0» en las tres cifras y la nota, no un estado vacío', async () => {
    homeBackend(fetchMock, { debt: { cards: 0, loans: 0, total: 0 } });
    await openHome(width);

    await waitFor(() => expect(screen.getByLabelText('Total, $ 0')).toBeOnTheScreen());
    expect(screen.getByLabelText('Tarjetas, $ 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT.note)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Sin deuda|No debes|no debt/i)).toBeNull();
  });

  it('CA-RF48-G09 una cifra grande con decimales se ve redondeada, sin notación científica ni coma', async () => {
    homeBackend(fetchMock, {
      debt: { cards: 1234567890123.4, loans: 0.4, total: 1234567890123.8 },
    });
    await openHome(width);

    expect(await screen.findByLabelText('Tarjetas, $ 1.234.567.890.123')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total, $ 1.234.567.890.124')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 0')).toBeOnTheScreen();
    expect(insideCard(width).join(' ')).not.toMatch(/e\+|\d,\d|NaN|undefined/);
  });

  it('CA-RF48-G10 mientras la deuda carga ve su indicador y los enlaces; las demás tarjetas ya están', async () => {
    const answer = gate(DEBT);
    homeBackend(fetchMock, { debt: () => answer.promise });
    await openHome(width);

    expect(await screen.findByLabelText(TEXT_DEBT.loading)).toBeOnTheScreen();
    expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver tarjetas' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver préstamos' })).toBeOnTheScreen();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
    expect(screen.queryByText(TEXT_DEBT.note)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    // Las otras tarjetas no muestran el indicador de la deuda ni al revés
    Object.values(LOADING).forEach((label) => expect(screen.queryByLabelText(label)).toBeNull());

    await act(async () => answer.release());

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
  });

  it.each([
    ['un error del servidor (500)', () => serverError(), TEXT_DEBT.failed],
    [
      'un rechazo del backend (400)',
      () =>
        new Http(400, {
          statusCode: 400,
          message: 'cards must be a number',
          code: 'VALIDATION_ERROR',
        }),
      TEXT_DEBT.failed,
    ],
    ['falta de conexión', OFFLINE, NETWORK_FAILURE],
  ])(
    'CA-RF48-G11 si la deuda falla por %s, solo su tarjeta lo dice y lo demás sigue',
    async (_case, broken, message) => {
      homeBackend(fetchMock, { debt: broken as Handler });
      await openHome(width);

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(retryButton()).toBeOnTheScreen();
      expect(
        screen.queryByText(/Fallo interno|INTERNAL_ERROR|VALIDATION_ERROR|must be a number/),
      ).toBeNull();
      expect(screen.queryByText(SHOWN.total)).toBeNull();
      expect(screen.queryByText(TEXT_DEBT.note)).toBeNull();
      expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
      expect(screen.getByText('Mercado')).toBeOnTheScreen();
      expect(screen.getByRole('link', { name: 'Ver tarjetas' })).toBeOnTheScreen();
      expect(screen.getByRole('link', { name: 'Ver préstamos' })).toBeOnTheScreen();
      expect(screen.getByRole('link', { name: 'Ver reportes detallados →' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Mes anterior' })).not.toBeDisabled();
    },
  );

  it('CA-RF48-G11 «Reintentar deuda», aunque se toque dos veces, hace una sola consulta nueva y solo de la deuda', async () => {
    let failing = true;
    const second = gate(DEBT);
    homeBackend(fetchMock, { debt: () => (failing ? serverError() : second.promise) });
    await openHome(width);
    const retry = await screen.findByRole('button', { name: TEXT_DEBT.retry });
    await screen.findByText('$ 1.250.000');
    const before = allPaths(fetchMock).length;
    failing = false;

    await fireEvent.press(retry);
    await fireEvent.press(retry);

    expect(paths(fetchMock, 'debt')).toHaveLength(2);
    expect(allPaths(fetchMock)).toHaveLength(before + 1);
    await act(async () => second.release());
    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_DEBT.failed)).toBeNull();
    expect(paths(fetchMock, 'debt')).toHaveLength(2);
  });

  it('CA-RF48-G11 si falla otra tarjeta (por ejemplo el ahorro), la deuda se sigue viendo', async () => {
    homeBackend(fetchMock, { savings: serverError() });
    await openHome(width);

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByText(TEXT_DEBT.failed)).toBeNull();
    expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
  });

  it('CA-RF48-G12 con un 401 la sesión se cierra, se ve el login y no queda ningún aviso de la deuda', async () => {
    homeBackend(fetchMock, { debt: unauthorized() });
    await openHome(width);

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_DEBT.homeTitle)).toBeNull();
    expect(screen.queryByText(TEXT_DEBT.failed)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF48-G13 al volver al Inicio desde otra pantalla se pide otra vez y se ven las cifras nuevas, sin las viejas', async () => {
    let body = DEBT;
    homeBackend(fetchMock, { debt: () => body });
    await openHome(width);
    await screen.findByText(SHOWN.total);
    body = { cards: 500000, loans: 250000, total: 750000 };

    if (width === MOBILE) await fireEvent.press(screen.getByRole('tab', { name: 'Movim.' }));
    else await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
    await waitFor(() => expect(route.path()).toBe('/transactions'));
    if (width === MOBILE) await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));
    else await fireEvent.press(screen.getByRole('link', { name: 'Inicio' }));
    await waitFor(() => expect(route.path()).toBe('/'));

    expect(await screen.findByText('$ 750.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 500.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 250.000')).toBeOnTheScreen();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
    expect(paths(fetchMock, 'debt')).toHaveLength(2);
  });

  it('CA-RF48-G14 en modo Rango no hay tarjeta de deuda ni se pide de nuevo; al volver a «Mes» está otra vez', async () => {
    await openHome(width);
    await screen.findByText(SHOWN.total);
    const before = paths(fetchMock, 'debt').length;

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await screen.findByText('Balance del periodo');

    [TEXT_DEBT.homeTitle, SHOWN.total, SHOWN.cards, SHOWN.loans, TEXT_DEBT.note].forEach((text) =>
      expect(screen.queryByText(text)).toBeNull(),
    );
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
    expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
    expect(paths(fetchMock, 'debt')).toHaveLength(before);

    await fireEvent.press(screen.getByRole('tab', { name: 'Mes' }));
    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
  });

  it('CA-RF48-G14 mientras llegan los movimientos (esqueleto) no se ve ni se pide la deuda', async () => {
    homeBackend(fetchMock, { transactions: PENDING });
    await openHome(width);
    await screen.findByLabelText('Cargando tu resumen');
    await act(async () => {});

    expect(screen.queryByText(TEXT_DEBT.homeTitle)).toBeNull();
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
    expect(paths(fetchMock, 'debt')).toEqual([]);
  });

  it('CA-RF48-G14 sin ningún movimiento (estado vacío) no se ve ni se pide la deuda', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody([]) });
    await openHome(width);
    await screen.findByText('Aún no tienes movimientos');
    await act(async () => {});

    expect(screen.queryByText(TEXT_DEBT.homeTitle)).toBeNull();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
    expect(paths(fetchMock, 'debt')).toEqual([]);
  });
});

describe('Inicio, deuda pendiente: lenguaje cotidiano (móvil)', () => {
  it.each([
    ['con cifras', undefined],
    ['con falla del servidor', () => serverError()],
    ['sin conexión', OFFLINE],
  ])('CA-RF48-G22 %s no se lee ningún nombre técnico', async (_case, broken) => {
    if (broken) homeBackend(fetchMock, { debt: broken as Handler });
    await openHome(MOBILE);
    await (broken
      ? screen.findByText(/No pudimos cargar tu deuda|No hay conexión/)
      : screen.findByText(SHOWN.total));

    const text = insideCard(MOBILE).join(' ');
    expect(text).not.toMatch(TECHNICAL_DEBT);
    expect(text).not.toMatch(/Fallo interno|INTERNAL_ERROR/);
  });
});
