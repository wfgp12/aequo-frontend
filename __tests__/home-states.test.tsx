import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { barTabs, DESKTOP, MOBILE, resetApp, route, user } from './helpers/navigation';
import {
  allPaths,
  amountBetween,
  counts,
  gate,
  type Handler,
  homeBackend,
  indicatorsBody,
  type Kind,
  LOADING,
  NETWORK_FAILURE,
  OFFLINE,
  openHome,
  paths,
  PENDING,
  periodBody,
  RETRY,
  savingsBody,
  SERVER_FAILURE,
  serverError,
  SUMMARY_LOADING,
  transactionsBody,
  unauthorized,
  useSeptember,
} from './helpers/home';

// Los estados del Inicio (criteria/03-inicio.md, CA-RF20-45 a 53, 59, 60 y 61): cargando, error parcial, «Reintentar»,
// sin conexión, sesión vencida, vacío total, mes sin movimientos, cifras límite y accesibilidad. Con la app real; solo se
// simula `fetch`, ruta por ruta.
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

const ALL = ['period', 'indicators', 'savings', 'comparison', 'transactions'] as const;
const everything = (answer: Handler) =>
  Object.fromEntries(ALL.map((kind) => [kind, answer])) as Record<(typeof ALL)[number], Handler>;

/** Lo que cada fuente alimenta: su aviso, su «Reintentar», qué sigue y qué desaparece cuando falla. */
const SOURCES = [
  {
    kind: 'period',
    messages: [SERVER_FAILURE.balance],
    retries: [RETRY.balance],
    loading: [LOADING.balance],
    shown: ['$ 3.400.000', '$ 2.150.000', '$ 1.245.000', 'Mercado'],
    gone: ['$ 1.250.000'],
  },
  {
    kind: 'indicators',
    messages: [SERVER_FAILURE.income, SERVER_FAILURE.expenses],
    retries: [RETRY.income, RETRY.expenses],
    loading: [LOADING.income, LOADING.expenses],
    shown: ['$ 1.250.000', '$ 1.245.000', 'Mercado'],
    gone: ['$ 3.400.000', '$ 2.150.000', '37 % de ingresos'],
  },
  {
    kind: 'savings',
    messages: [SERVER_FAILURE.savings],
    retries: [RETRY.savings],
    loading: [LOADING.savings],
    shown: ['$ 1.250.000', '$ 3.400.000', '$ 2.150.000', 'Mercado'],
    gone: ['$ 1.245.000'],
  },
  {
    kind: 'transactions',
    messages: [SERVER_FAILURE.transactions],
    retries: [RETRY.transactions],
    loading: [LOADING.transactions],
    shown: ['$ 1.250.000', '$ 3.400.000', '$ 2.150.000', '$ 1.245.000'],
    gone: ['Mercado'],
  },
] as const;

const BODIES: Record<(typeof SOURCES)[number]['kind'], unknown> = {
  period: periodBody('2026-09'),
  indicators: indicatorsBody('2026-09'),
  savings: savingsBody('2026-09'),
  transactions: transactionsBody(),
};

describe('Inicio: estados', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-45 con los movimientos ya recibidos, cada tarjeta muestra su indicador y lo demás ya funciona', async () => {
    // Los movimientos responden (D18); las demás consultas siguen sin respuesta
    homeBackend(fetchMock, { ...everything(PENDING), transactions: transactionsBody() });
    await openHome(MOBILE);

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(await screen.findByLabelText(LOADING.balance)).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango' })).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Egreso' })).toBeOnTheScreen();
    [LOADING.balance, LOADING.income, LOADING.expenses, LOADING.savings].forEach((label) =>
      expect(screen.getByLabelText(label)).toBeOnTheScreen(),
    );
    // «Últimos movimientos» ya tiene sus datos: sin indicador propio, y el esqueleto ya no está
    expect(screen.queryByLabelText(LOADING.transactions)).toBeNull();
    expect(screen.queryByLabelText(SUMMARY_LOADING)).toBeNull();
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
    ['Balance del mes', 'Ingresos', 'Egresos', 'Ahorro del mes', 'Últimos movimientos'].forEach(
      (title) => expect(screen.getByText(title)).toBeOnTheScreen(),
    );
    // Nada de cifras, avisos ni vacío mientras carga
    expect(screen.queryByText('$ 0')).toBeNull();
    expect(screen.queryByText('Sin ingresos para calcular el porcentaje')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
  });

  describe.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])('en %s', (_name, width) => {
    it.each(SOURCES)(
      'CA-RF20-46 si falla $kind, solo se ven con aviso sus tarjetas y lo demás sigue',
      async ({ kind, messages, retries, shown, gone }) => {
        homeBackend(fetchMock, { [kind]: serverError() });
        await openHome(width);

        for (const message of messages) expect(await screen.findByText(message)).toBeOnTheScreen();
        expect(screen.getAllByRole('alert')).toHaveLength(messages.length);
        retries.forEach((name) => expect(screen.getByRole('button', { name })).toBeOnTheScreen());
        for (const text of shown) expect(await screen.findByText(text)).toBeOnTheScreen();
        gone.forEach((text) => expect(screen.queryByText(text)).toBeNull());
        // El aviso es de la app, nunca el mensaje del servidor
        expect(screen.queryByText(/Fallo interno|INTERNAL_ERROR/)).toBeNull();
        // El estado vacío general solo existe cuando de verdad no hay movimientos
        expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();
        // Lo demás sigue a la mano
        expect(screen.getByRole('link', { name: 'Ver tarjetas' })).toBeOnTheScreen();
        expect(screen.getByRole('link', { name: 'Ver reportes detallados →' })).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'Mes anterior' })).not.toBeDisabled();
        if (width === MOBILE)
          expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
      },
    );
  });

  it.each(SOURCES)(
    'CA-RF20-47 «Reintentar» de $kind repite solo esa consulta',
    async ({ kind, retries, loading, shown }) => {
      let failing = true;
      const second = gate(BODIES[kind]);
      homeBackend(fetchMock, {
        [kind as Kind]: () => (failing ? serverError() : second.promise),
      });
      await openHome(MOBILE);
      const retry = await screen.findByRole('button', { name: retries[0] });
      await screen.findByText(shown[0]);
      const before = counts(fetchMock);
      failing = false;

      await fireEvent.press(retry);

      // Solo la consulta de esa fuente se repite (una vez) y solo sus tarjetas vuelven a cargar
      expect(counts(fetchMock)).toEqual({ ...before, [kind]: before[kind] + 1 });
      loading.forEach((label) => expect(screen.getByLabelText(label)).toBeOnTheScreen());
      Object.values(LOADING)
        .filter((label) => !(loading as readonly string[]).includes(label))
        .forEach((label) => expect(screen.queryByLabelText(label)).toBeNull());
      await act(async () => second.release());
      for (const text of shown) expect(await screen.findByText(text)).toBeOnTheScreen();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(counts(fetchMock)).toEqual({ ...before, [kind]: before[kind] + 1 });
    },
  );

  it('CA-RF20-48 sin conexión, cada tarjeta lo dice y lo demás se puede usar', async () => {
    homeBackend(fetchMock, everything(OFFLINE));
    await openHome(MOBILE);

    await waitFor(() => expect(screen.getAllByText(NETWORK_FAILURE)).toHaveLength(5));
    expect(screen.getAllByRole('alert')).toHaveLength(5);
    Object.values(RETRY).forEach((name) =>
      expect(screen.getByRole('button', { name })).toBeOnTheScreen(),
    );
    // La línea del mes anterior no se muestra ni cuenta como error
    expect(screen.queryByText(/^Agosto/)).toBeNull();
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Egreso' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('link', { name: 'Ver reportes detallados →' }));

    expect(route.path()).toBe('/reports');
  });

  it('CA-RF20-49 si el backend responde 401, la sesión se cierra y se ve el login', async () => {
    homeBackend(fetchMock, { indicators: unauthorized() });
    await openHome(MOBILE);

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByText('Balance del mes')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(barTabs()).toHaveLength(0);
  });

  it('CA-RF20-50 sin ningún movimiento, en móvil, se ve el texto de ayuda y los botones de registro', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody([]) });
    await openHome(MOBILE);

    expect(await screen.findByText('Aún no tienes movimientos')).toBeOnTheScreen();
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Registra tu primer ingreso o egreso y aquí verás tu balance, tu ahorro y cómo va tu mes.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Egreso' })).toBeOnTheScreen();
    expect(screen.getByText(/^\+ ?Ingreso$/)).toBeOnTheScreen();
    expect(screen.getByText(/^[−-] ?Egreso$/)).toBeOnTheScreen();
    // Ni selector, ni pestañas, ni tarjetas, ni lista, ni enlace a reportes
    expect(screen.queryByRole('tab', { name: 'Mes' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Rango' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
    expect(screen.queryByText('Septiembre 2026')).toBeNull();
    [
      'Balance del mes',
      'Ingresos',
      'Egresos',
      'Deuda pendiente',
      'Ahorro del mes',
      'Últimos movimientos',
      'Ver reportes detallados →',
    ].forEach((text) => expect(screen.queryByText(text)).toBeNull());
  });

  it('CA-RF20-50 el botón de ingreso del estado vacío abre el registro de ingreso', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody([]) });
    await openHome(MOBILE);
    await screen.findByText('Aún no tienes movimientos');

    await fireEvent.press(screen.getByRole('button', { name: 'Ingreso' }));

    expect(route.path()).toBe('/new-transaction');
    expect(route.params().type).toBe('INCOME');
  });

  it('CA-RF20-51 sin ningún movimiento, en escritorio, se ve el texto sin botones en el contenido', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody([]) });
    await openHome(DESKTOP);

    expect(await screen.findByText('Aún no tienes movimientos')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Registra tu primer ingreso o egreso y aquí verás tu balance, tu ahorro y cómo va tu mes.',
      ),
    ).toBeOnTheScreen();
    // Los únicos botones de registro son los de la barra lateral
    expect(screen.getAllByRole('button', { name: /Ingreso/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Egreso/ })).toHaveLength(1);
    expect(screen.queryByRole('tab', { name: 'Mes' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Rango' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
    expect(screen.queryByText('Balance del mes')).toBeNull();
  });

  it('CA-RF20-52 un mes sin movimientos de quien sí tiene historia no es vacío: tarjetas en $ 0, sin errores', async () => {
    homeBackend(fetchMock, {
      period: periodBody('2026-09', { income: 0, expenses: 0, balance: 0 }),
      indicators: indicatorsBody('2026-09', {
        ownIncome: 0,
        netOwnIncome: 0,
        expenses: 0,
        savings: 0,
        committedPercentage: null,
        savedPercentage: null,
      }),
      savings: savingsBody('2026-09', {
        ownIncome: 0,
        expenses: 0,
        monthSavings: 0,
        goal: null,
        available: 0,
        progressPercentage: null,
      }),
      comparison: { type: 'balance', from: '2026-08', to: '2026-08', periods: [] },
    });
    await openHome(MOBILE);

    expect(await screen.findByText('Balance del mes')).toBeOnTheScreen();
    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.getAllByText('$ 0').length).toBeGreaterThanOrEqual(4);
    expect(amountBetween('Balance del mes', '$ 0', 'Ingresos')).toBe(true);
    expect(screen.getByText('Sin ingresos para calcular el porcentaje')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Definir mi meta de ahorro' })).toBeOnTheScreen();
    expect(screen.queryByText(/NaN|undefined|null|-\$ 0/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Aún no tienes movimientos')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
  });

  it('CA-RF20-53 un valor entre -0,5 y 0 se ve «$ 0» y nunca «-$ 0»', async () => {
    homeBackend(fetchMock, {
      period: periodBody('2026-09', { balance: -0.3 }),
      indicators: indicatorsBody('2026-09', { expenses: 0.4 }),
      savings: savingsBody('2026-09', { monthSavings: -0.2 }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('Balance del mes')).toBeOnTheScreen();
    await waitFor(() => expect(amountBetween('Balance del mes', '$ 0', 'Ingresos')).toBe(true));
    expect(amountBetween('Egresos', '$ 0', 'Deuda pendiente')).toBe(true);
    expect(amountBetween('Ahorro del mes', '$ 0', 'Ver reportes detallados →')).toBe(true);
    expect(screen.queryByText(/-\$ 0/)).toBeNull();
  });

  it('CA-RF20-53 un decimal se redondea al peso y un monto grande no se corta', async () => {
    homeBackend(fetchMock, {
      period: periodBody('2026-09', { balance: 1250000.6 }),
      indicators: indicatorsBody('2026-09', { ownIncome: 1234567890 }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('$ 1.250.001')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.234.567.890')).toBeOnTheScreen();
    expect(screen.queryByText(/e\+|\d,\d/)).toBeNull();
  });

  it('CA-RF20-59 las tarjetas tienen título o se leen como frase y la barra de avance tiene nombre y valor', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.245.000');

    [
      'Balance del mes',
      'Ingresos',
      'Egresos',
      'Deuda pendiente',
      'Ahorro del mes',
      'Últimos movimientos',
    ].forEach((title) => {
      const asHeader = screen.queryByRole('header', { name: title });
      const asSentence = screen.queryByLabelText(new RegExp(`^${title}, `));
      expect(asHeader ?? asSentence).not.toBeNull();
    });
    expect(
      screen.getByRole('progressbar', { name: 'Avance de tu meta de ahorro' }),
    ).toHaveAccessibilityValue({
      min: 0,
      max: 100,
      now: 83,
    });
  });

  it('CA-RF20-60 ningún aviso muestra nombres de campo, códigos ni mensajes del servidor', async () => {
    homeBackend(fetchMock, {
      period: serverError(),
      indicators: serverError(),
      savings: serverError(),
      transactions: serverError(),
    });
    await openHome(MOBILE);
    await screen.findByText(SERVER_FAILURE.savings);

    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(4);
    expect(
      screen.queryByText(
        /ownIncome|netOwnIncome|INTERNAL_ERROR|Fallo interno|\b500\b|flujo de caja|balance neto/i,
      ),
    ).toBeNull();
  });

  it('CA-RF20-61 sin nombre, el saludo es «Hola» a secas', async () => {
    await openHome(MOBILE, { ...user, name: '' });

    expect(await screen.findByText('Hola')).toBeOnTheScreen();
    expect(screen.queryByText(/Hola,/)).toBeNull();
    expect(screen.queryByText(/undefined|ana@correo\.com/)).toBeNull();
  });
});

// Una guarda de la prueba: las rutas pedidas son solo las del Inicio
describe('Inicio: lo que pide', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  // CAMBIA con el paquete #134 (D1): la deuda pendiente suma una sexta consulta conocida, `GET /debt-summary`.
  it('CA-RF20-12 el Inicio no pide nada que no sea de sus seis consultas', async () => {
    await openHome(MOBILE);
    await screen.findByText('Mercado');
    await screen.findByText('$ 1.250.000');

    const known =
      /^\/(reports\/period|indicators|savings\/progress|reports\/comparison|transactions|debt-summary)(\?|$)/;
    expect(allPaths(fetchMock).filter((path) => !known.test(path))).toEqual([]);
    expect(paths(fetchMock, 'transactions')).toEqual(['/transactions']);
  });
});
