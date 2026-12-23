import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { MOBILE, resetApp, route, textsInOrder } from './helpers/navigation';
import {
  amountBetween,
  allPaths,
  comparisonBody,
  GOAL,
  type Handler,
  homeBackend,
  indicatorsBody,
  OFFLINE,
  openHome,
  paths,
  periodBody,
  position,
  savingsBody,
  serverError,
  tx,
  transactionsBody,
  useSeptember,
  SEVEN,
} from './helpers/home';

// El Inicio en modo Mes (criteria/03-inicio.md, CA-RF20-12 a 28): lo que se pide y lo que se ve en cada tarjeta.
// Móvil (360 px), con la app real; solo se simulan Firebase/Google, el almacenamiento y `fetch`, ruta por ruta.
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

describe('Inicio: modo Mes', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-12 al abrir se ve el saludo, el mes actual y se pide cada dato del mes una sola vez', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango', selected: false })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();

    await screen.findByText('$ 1.250.000');
    await waitFor(() => expect(paths(fetchMock, 'transactions')).toHaveLength(1));
    expect(paths(fetchMock, 'period')).toEqual(['/reports/period?month=2026-09']);
    expect(paths(fetchMock, 'indicators')).toEqual(['/indicators?month=2026-09']);
    expect(paths(fetchMock, 'savings')).toEqual(['/savings/progress?month=2026-09']);
    expect(paths(fetchMock, 'comparison')).toEqual([
      '/reports/comparison?type=balance&from=2026-08&to=2026-08',
    ]);
    expect(paths(fetchMock, 'transactions')).toEqual(['/transactions']);
    // Ni tarjetas ni deudas: el Inicio no suma deuda (D1)
    expect(allPaths(fetchMock).filter((path) => /^\/(cards|debts)/.test(path))).toEqual([]);
  });

  it('CA-RF20-13 los bloques del modo Mes salen en el orden del diseño y sin lo que el backend no da', async () => {
    await openHome(MOBILE);
    await screen.findByText('Mercado');

    const texts = textsInOrder();
    const at = (text: string) => texts.indexOf(text);
    const after = (text: RegExp, from: number) =>
      texts.findIndex((t, i) => i > from && text.test(t));
    const order = [
      at('Hola, Ana Prueba'),
      at('Mes'),
      at('Rango'),
      at('Septiembre 2026'),
      at('Balance del mes'),
      at('Ingresos'),
      at('Egresos'),
      at('Deuda pendiente'),
      at('Ahorro del mes'),
    ];
    order.push(after(/^\+ ?Ingreso$/, order[8]));
    order.push(after(/^[−-] ?Egreso$/, order[9]));
    order.push(at('Ver reportes detallados →'));
    order.push(at('Últimos movimientos'));

    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    ['Balance del periodo', 'Ahorro del periodo', 'Promedio mensual', 'Ver detalle ›'].forEach(
      (text) => expect(screen.queryByText(text)).toBeNull(),
    );
    expect(screen.queryByText(/ vs /)).toBeNull();
    expect(screen.queryByText(/[▲▼]/)).toBeNull();
  });

  it('CA-RF20-14 «Balance del mes» muestra el balance que da el backend, sin calcularlo', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
    expect(amountBetween('Balance del mes', '$ 1.250.000', 'Ingresos')).toBe(true);
  });

  it('CA-RF20-14 un balance negativo se muestra con su signo', async () => {
    homeBackend(fetchMock, { period: periodBody('2026-09', { balance: -250000 }) });
    await openHome(MOBILE);

    expect(await screen.findByText('-$ 250.000')).toBeOnTheScreen();
    expect(amountBetween('Balance del mes', '-$ 250.000', 'Ingresos')).toBe(true);
  });

  it('CA-RF20-15 bajo el balance se ve el balance del mes anterior como monto, sin porcentaje', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('Agosto: $ 1.116.071')).toBeOnTheScreen();
    expect(amountBetween('Balance del mes', 'Agosto: $ 1.116.071', 'Ingresos')).toBe(true);
    expect(screen.queryByText(/[▲▼]/)).toBeNull();
    expect(screen.queryByText(/ vs /)).toBeNull();
  });

  it('CA-RF20-15 un balance anterior negativo se ve con su signo', async () => {
    homeBackend(fetchMock, { comparison: comparisonBody('2026-08', -200000) });
    await openHome(MOBILE);

    expect(await screen.findByText('Agosto: -$ 200.000')).toBeOnTheScreen();
  });

  it.each([
    ['responde un error', serverError()],
    ['no tiene conexión', OFFLINE],
    [
      'responde sin movimientos de agosto',
      { type: 'balance', from: '2026-08', to: '2026-08', periods: [] },
    ],
  ])(
    'CA-RF20-16 si la comparación del mes anterior %s, la línea no se muestra y no hay error visible',
    async (_case, comparison) => {
      homeBackend(fetchMock, { comparison: comparison as Handler });
      await openHome(MOBILE);

      expect(await screen.findByText('$ 1.250.000')).toBeOnTheScreen();
      await screen.findByText('Mercado');
      expect(screen.queryByText(/^Agosto/)).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryAllByRole('button', { name: /^Reintentar/ })).toHaveLength(0);
    },
  );

  it('CA-RF20-17 «Ingresos» muestra el ingreso propio y sin dinero recibido no hay línea de más', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('$ 3.400.000')).toBeOnTheScreen();
    expect(amountBetween('Ingresos', '$ 3.400.000', 'Egresos')).toBe(true);
    expect(screen.queryByText(/dinero recibido/)).toBeNull();
  });

  it('CA-RF20-18 el dinero recibido va en una línea aparte y no se suma al ingreso propio', async () => {
    homeBackend(fetchMock, { indicators: indicatorsBody('2026-09', { borrowedMoney: 1000000 }) });
    await openHome(MOBILE);

    expect(await screen.findByText('+ $ 1.000.000 de dinero recibido')).toBeOnTheScreen();
    expect(amountBetween('Ingresos', '$ 3.400.000', 'Egresos')).toBe(true);
    expect(amountBetween('Ingresos', '+ $ 1.000.000 de dinero recibido', 'Egresos')).toBe(true);
    expect(screen.queryByText('$ 4.400.000')).toBeNull();
    // El dinero recibido nunca se llama ingreso (ADR-014)
    expect(screen.queryByText(/ingreso.*recibido|recibido.*ingreso/i)).toBeNull();
  });

  it('CA-RF20-19 «Egresos» muestra los egresos de los indicadores (con pagos de tarjeta y abonos)', async () => {
    homeBackend(fetchMock, {
      period: periodBody('2026-09', { expenses: 2100000, cardPayments: 50000 }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('$ 2.150.000')).toBeOnTheScreen();
    expect(amountBetween('Egresos', '$ 2.150.000', 'Deuda pendiente')).toBe(true);
    expect(screen.queryByText('$ 2.100.000')).toBeNull();
  });

  it('CA-RF20-22 «Ahorro del mes» con meta muestra el monto, la barra y el avance', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('$ 1.245.000')).toBeOnTheScreen();
    expect(amountBetween('Ahorro del mes', '$ 1.245.000', 'Ver reportes detallados →')).toBe(true);
    expect(await screen.findByText('37 % de ingresos')).toBeOnTheScreen();
    expect(screen.getByText('83 % de la meta de $ 1.500.000')).toBeOnTheScreen();
    expect(
      screen.getByRole('progressbar', { name: 'Avance de tu meta de ahorro' }),
    ).toHaveAccessibilityValue({
      now: 83,
    });
  });

  it('CA-RF20-22 el monto de la meta es el que entrega el backend en pesos, no el valor objetivo', async () => {
    homeBackend(fetchMock, {
      savings: savingsBody('2026-09', {
        goal: { ...GOAL, goalType: 'PERCENTAGE', targetValue: 20, goalAmount: 680000 },
        progressPercentage: 183,
      }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('183 % de la meta de $ 680.000')).toBeOnTheScreen();
  });

  it('CA-RF20-23 sin meta se ve el monto y un acceso a definirla, sin barra', async () => {
    homeBackend(fetchMock, {
      savings: savingsBody('2026-09', { goal: null, progressPercentage: null, available: 1245000 }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('$ 1.245.000')).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/de la meta de/)).toBeNull();
    await fireEvent.press(screen.getByRole('link', { name: 'Definir mi meta de ahorro' }));

    expect(route.path()).toBe('/savings-goal');
  });

  it('CA-RF20-24 con meta pero sin porcentaje de avance no se inventa ninguno', async () => {
    homeBackend(fetchMock, { savings: savingsBody('2026-09', { progressPercentage: null }) });
    await openHome(MOBILE);

    expect(await screen.findByText('$ 1.245.000')).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/de la meta de/)).toBeNull();
    expect(screen.queryByText(/^0 %/)).toBeNull();
    await fireEvent.press(screen.getByRole('link', { name: /meta de ahorro/i }));

    expect(route.path()).toBe('/savings-goal');
  });

  it('CA-RF20-25 un avance mayor a 100 muestra el porcentaje real y la barra llena', async () => {
    homeBackend(fetchMock, {
      savings: savingsBody('2026-09', {
        monthSavings: 450000,
        goal: { ...GOAL, targetValue: 300000, goalAmount: 300000 },
        progressPercentage: 150,
      }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('150 % de la meta de $ 300.000')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 100 });
  });

  it('CA-RF20-25 un ahorro negativo muestra su signo, el porcentaje real y la barra vacía', async () => {
    homeBackend(fetchMock, {
      savings: savingsBody('2026-09', {
        monthSavings: -250000,
        goal: { ...GOAL, targetValue: 200000, goalAmount: 200000 },
        progressPercentage: -125,
      }),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('-$ 250.000')).toBeOnTheScreen();
    expect(screen.getByText('-125 % de la meta de $ 200.000')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 0 });
  });

  it.each([
    ['tiene valor', indicatorsBody('2026-09'), '37 % de ingresos'],
    ['es negativo', indicatorsBody('2026-09', { savedPercentage: -12.4 }), '-12 % de ingresos'],
    [
      'es null (sin base)',
      indicatorsBody('2026-09', { savedPercentage: null, committedPercentage: null }),
      'Sin ingresos para calcular el porcentaje',
    ],
    ['falla (la línea no se ve)', serverError(), null],
  ])(
    'CA-RF20-26 cuando el porcentaje de ahorro de ingresos %s, el monto y la barra de la meta siguen',
    async (_case, indicators, expected) => {
      homeBackend(fetchMock, { indicators });
      await openHome(MOBILE);

      expect(await screen.findByText('$ 1.245.000')).toBeOnTheScreen();
      expect(screen.getByText('83 % de la meta de $ 1.500.000')).toBeOnTheScreen();
      expect(screen.getByRole('progressbar')).toBeOnTheScreen();
      if (expected) expect(screen.getByText(expected)).toBeOnTheScreen();
      else expect(screen.queryByText(/de ingresos/)).toBeNull();
      // Nunca se ve un 0 % inventado
      expect(screen.queryByText(/^0 % de ingresos/)).toBeNull();
    },
  );

  it('CA-RF20-27 «Últimos movimientos» muestra solo los cinco primeros, con su título, fecha y monto con signo', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText('Últimos movimientos')).toBeOnTheScreen();
    expect(screen.getByText('Ver todos')).toBeOnTheScreen();
    // Título: la nota o, sin ella, la categoría
    ['Salario', 'Transporte', 'Cine', 'Arriendo'].forEach((title) =>
      expect(screen.getByText(title)).toBeOnTheScreen(),
    );
    // Monto con signo, como en Movimientos
    ['− $ 45.000', '+ $ 3.400.000', '− $ 12.500', '− $ 30.000', '− $ 900.000'].forEach((amount) =>
      expect(screen.getByText(amount)).toBeOnTheScreen(),
    );
    // Fecha: «Hoy», «Ayer» o la fecha completa
    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.getByText('Ayer')).toBeOnTheScreen();
    expect(screen.getByText('12 de septiembre de 2026')).toBeOnTheScreen();
    // El sexto y el séptimo no se ven
    expect(screen.queryByText('Regalo')).toBeNull();
    expect(screen.queryByText('Taxi')).toBeNull();
    // En el orden en que llegan
    const order = ['Mercado', 'Salario', 'Transporte', 'Cine', 'Arriendo'].map((title) =>
      position(title),
    );
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Solo se leen: no se editan desde el Inicio
    expect(screen.queryByRole('button', { name: /Mercado/ })).toBeNull();
  });

  it('CA-RF20-27 con menos de cinco movimientos se ven los que hay', async () => {
    homeBackend(fetchMock, { transactions: transactionsBody(SEVEN.slice(0, 2)) });
    await openHome(MOBILE);

    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText('Salario')).toBeOnTheScreen();
    expect(screen.queryByText('Cine')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF20-28 «Ver todos» lleva a Movimientos', async () => {
    await openHome(MOBILE);

    await fireEvent.press(await screen.findByRole('link', { name: 'Ver todos' }));

    expect(route.path()).toBe('/transactions');
  });

  it('CA-RF20-28 al cambiar de mes la lista no se vuelve a pedir ni muestra su indicador de carga', async () => {
    await openHome(MOBILE);
    await screen.findByText('Mercado');

    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    await screen.findByText('$ 1.080.000');

    expect(paths(fetchMock, 'transactions')).toHaveLength(1);
    expect(screen.queryByLabelText('Cargando tus últimos movimientos')).toBeNull();
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
  });

  it('CA-RF20-28 la lista no pide un periodo: sin from ni to', async () => {
    await openHome(MOBILE);
    await screen.findByText('Mercado');

    expect(paths(fetchMock, 'transactions').every((path) => !/from=|to=/.test(path))).toBe(true);
  });
});

// Guarda para que un movimiento sin categoría no rompa el Inicio
describe('Inicio: movimientos con datos incompletos', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
  });

  it('CA-RF20-27 un movimiento sin descripción ni categoría se ve con su monto', async () => {
    homeBackend(fetchMock, {
      transactions: transactionsBody([
        tx('t1', { description: '', amount: 7000, date: '2026-09-17', category: null }),
      ]),
    });
    await openHome(MOBILE);

    expect(await screen.findByText('− $ 7.000')).toBeOnTheScreen();
    expect(screen.queryByText(/undefined|null/)).toBeNull();
  });
});
