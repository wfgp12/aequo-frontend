import type { Indicators } from '@/lib/api/indicators';
import type { PeriodReport } from '@/lib/api/reports';
import type { SavingsProgress } from '@/lib/api/savings';
import type { ListedTransaction } from '@/lib/api/transactions';
import { DEBT } from './debt-summary';
import { GENERATION } from './generation-fetch';
import { openApp, reply, textsInOrder, type TestUser } from './navigation';

// Ayuda de las pruebas del Inicio (criteria/03-inicio.md). No es una prueba: Jest solo corre los archivos *.test.ts(x).
// Se prueba con la app real (`renderRouter('app')`) y se simula solo `fetch`, ruta por ruta: el Inicio hace cinco
// consultas (reports/period, indicators, savings/progress, reports/comparison y transactions) y cada prueba decide
// qué responde cada una. Desde el paquete #134 la tarjeta «Deuda pendiente» pide además `GET /debt-summary` (clase
// `debt`; no entra en `counts`, que sigue siendo de las cinco consultas de siempre). Hoy es el 17 de septiembre de 2026 (reloj simulado).
//
// Cada prueba abre una app nueva: el mes compartido con Reportes (D8) vive en esa app y no puede filtrarse a la
// prueba siguiente.

/** Hoy es el jueves 17 de septiembre de 2026: el mes actual es el «Septiembre 2026» del Figma. */
export const useSeptember = () => {
  // Igual que `renderRouter`: temporizadores falsos con la hora de hoy fijada después
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 8, 17, 12));
};

export const SESSION_MS = 3_600_000;

// --- Cómo responde el backend simulado ---

/** La consulta no termina nunca (el backend sigue arrancando). */
export const PENDING = Symbol('pending');
/** Sin conexión: la llamada falla. */
export const OFFLINE = Symbol('offline');

export class Http {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {}
}

/** Un 500 con un mensaje técnico que la pantalla nunca debe mostrar. */
export const serverError = () =>
  new Http(500, {
    statusCode: 500,
    message: 'Fallo interno 8841 en ownIncome',
    error: 'Internal Server Error',
    code: 'INTERNAL_ERROR',
  });

export const unauthorized = () =>
  new Http(401, { statusCode: 401, message: 'Sesión inválida o vencida', error: 'Unauthorized' });

type Answer = Record<string, unknown> | unknown[] | typeof PENDING | typeof OFFLINE | Http;
export type Handler = Answer | ((path: string) => Answer | Promise<Answer>);

/** Una respuesta que se libera a mano: para ver el estado de carga y para respuestas que llegan tarde. */
export function gate<T>(value: T) {
  let release = () => {};
  const promise = new Promise<T>((resolve) => {
    release = () => resolve(value);
  });
  return { promise, release };
}

export type Kind =
  | 'period'
  | 'indicators'
  | 'savings'
  | 'comparison'
  | 'transactions'
  | 'categories'
  | 'trend'
  | 'debt';

const ROUTES: Record<Kind, RegExp> = {
  period: /^\/reports\/period(\?|$)/,
  indicators: /^\/indicators(\?|$)/,
  savings: /^\/savings\/progress(\?|$)/,
  comparison: /^\/reports\/comparison(\?|$)/,
  transactions: /^\/transactions(\?|$)/,
  categories: /^\/reports\/categories(\?|$)/,
  trend: /^\/reports\/trend(\?|$)/,
  debt: /^\/debt-summary(\?|$)/,
};

const pathOf = (url: string) => url.replace(/^https?:\/\/[^/]+/, '');
const paramsOf = (path: string) => new URLSearchParams(path.split('?')[1] ?? '');
const monthNumber = (month: string) => Number(month.slice(5, 7));

// --- Datos de ejemplo (los de septiembre de 2026 son los del Figma; los demás meses salen de una fórmula, para
// distinguir en pantalla de qué mes son las cifras) ---

export const periodBody = (month: string, changes: Partial<PeriodReport> = {}): PeriodReport => {
  const n = monthNumber(month);
  const base: PeriodReport =
    month === '2026-09'
      ? {
          from: '2026-09-01',
          to: '2026-09-30',
          income: 3400000,
          expenses: 2150000,
          cardPayments: 0,
          debtPayments: 0,
          borrowedMoney: 0,
          balance: 1250000,
        }
      : {
          from: `${month}-01`,
          to: `${month}-28`,
          income: 3000000 + n * 1000,
          expenses: 2000000 + n * 1000,
          cardPayments: 0,
          debtPayments: 0,
          borrowedMoney: 0,
          balance: 1000000 + n * 10000,
        };
  return { ...base, ...changes };
};

export const indicatorsBody = (month: string, changes: Partial<Indicators> = {}): Indicators => {
  const n = monthNumber(month);
  const base: Indicators =
    month === '2026-09'
      ? {
          period: month,
          ownIncome: 3400000,
          deductedContributions: 0,
          netOwnIncome: 3400000,
          borrowedMoney: 0,
          expenses: 2150000,
          savings: 1250000,
          committedPercentage: 63.2353,
          savedPercentage: 36.7647,
        }
      : {
          period: month,
          ownIncome: 2000000 + n * 10000,
          deductedContributions: 0,
          netOwnIncome: 2000000 + n * 10000,
          borrowedMoney: 0,
          expenses: 1500000 + n * 10000,
          savings: 500000,
          committedPercentage: 70,
          savedPercentage: 20 + n,
        };
  return { ...base, ...changes };
};

export const GOAL = {
  id: 'g1',
  goalType: 'FIXED_AMOUNT' as const,
  targetValue: 1500000,
  goalAmount: 1500000,
};

export const savingsBody = (
  month: string,
  changes: Partial<SavingsProgress> = {},
): SavingsProgress => {
  const n = monthNumber(month);
  const base: SavingsProgress =
    month === '2026-09'
      ? {
          period: month,
          ownIncome: 3400000,
          expenses: 2150000,
          monthSavings: 1245000,
          goal: GOAL,
          available: -255000,
          progressPercentage: 83,
        }
      : {
          period: month,
          ownIncome: 2000000,
          expenses: 1500000,
          monthSavings: 400000 + n * 5000,
          goal: GOAL,
          available: -1000000,
          progressPercentage: 30 + n,
        };
  return { ...base, ...changes };
};

/** El balance de un mes, como lo entrega la comparación (septiembre pide agosto: 1.116.071,4). */
export const comparisonBody = (month: string, balance?: number) => ({
  type: 'balance',
  from: month,
  to: month,
  periods: [
    {
      period: month,
      balance: balance ?? (month === '2026-08' ? 1116071.4 : 900000 + monthNumber(month) * 1000),
    },
  ],
});

const category = (id: string, name: string) => ({
  id,
  name,
  type: 'EXPENSE' as const,
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
});

export const tx = (
  id: string,
  changes: Partial<ListedTransaction> & Pick<ListedTransaction, 'amount' | 'date'>,
): ListedTransaction => ({
  id,
  type: 'EXPENSE',
  categoryId: 'c-alimentacion',
  paymentMethod: 'CASH',
  description: '',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
  category: category('c-alimentacion', 'Alimentación'),
  ...changes,
});

/** Siete movimientos, el más reciente primero: el Inicio solo muestra los cinco primeros. */
export const SEVEN: ListedTransaction[] = [
  tx('t1', { description: 'Mercado', amount: 45000, date: '2026-09-17' }),
  tx('t2', {
    description: 'Salario',
    type: 'INCOME',
    amount: 3400000,
    date: '2026-09-16',
    category: { ...category('c-salario', 'Salario'), type: 'INCOME' },
  }),
  tx('t3', {
    description: '',
    amount: 12500,
    date: '2026-09-12',
    category: category('c-transporte', 'Transporte'),
  }),
  tx('t4', { description: 'Cine', amount: 30000, date: '2026-09-10' }),
  tx('t5', { description: 'Arriendo', amount: 900000, date: '2026-09-05' }),
  tx('t6', { description: 'Regalo', type: 'INCOME', amount: 50000, date: '2026-09-03' }),
  tx('t7', { description: 'Taxi', amount: 8000, date: '2026-09-01' }),
];

export const transactionsBody = (items: ListedTransaction[] = SEVEN) => ({
  items,
  nextCursor: null,
});

/** Lo que responde el Rango de 3, 6 y 12 meses (de ahí salen las cifras del periodo). */
export const RANGE_3 = periodBody('2026-09', {
  from: '2026-07-01',
  to: '2026-09-17',
  income: 10200000,
  expenses: 7020000,
  balance: 3180000,
});
export const RANGE_6 = periodBody('2026-09', {
  from: '2026-04-01',
  to: '2026-09-17',
  income: 20400000,
  expenses: 14040000,
  balance: 6360000,
});
export const RANGE_12 = periodBody('2026-09', {
  from: '2025-10-01',
  to: '2026-09-17',
  income: 40800000,
  expenses: 28080000,
  balance: 12720000,
});

/**
 * Lo que responde `GET /indicators?from&to` en los rangos de 3, 6 y 12 meses: cifras distintas de las del reporte del
 * periodo (que son de `RANGE_3`, `RANGE_6` y `RANGE_12`) para ver de dónde sale cada tarjeta.
 */
export const indicatorsRange = (
  from: string,
  to: string,
  changes: Record<string, unknown> = {},
) => ({
  from,
  to,
  ownIncome: 10500000,
  deductedContributions: 0,
  netOwnIncome: 10500000,
  borrowedMoney: 0,
  expenses: 7300000,
  savings: 3200000,
  committedPercentage: 69.5238,
  savedPercentage: 30.4762,
  ...changes,
});

const rangeIndicatorsDefault = (path: string) => {
  const params = paramsOf(path);
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  if (from === '2026-04-01')
    return indicatorsRange(from, to, { ownIncome: 21000000, expenses: 14600000 });
  if (from === '2025-10-01')
    return indicatorsRange(from, to, { ownIncome: 42000000, expenses: 29200000 });
  return indicatorsRange(from, to);
};

const DEFAULTS: Record<Kind, (path: string) => unknown> = {
  period: (path) => {
    const params = paramsOf(path);
    const from = params.get('from');
    if (from === '2026-07-01') return RANGE_3;
    if (from === '2026-04-01') return RANGE_6;
    if (from === '2025-10-01') return RANGE_12;
    return periodBody(params.get('month') ?? '2026-09');
  },
  indicators: (path) =>
    paramsOf(path).has('from')
      ? rangeIndicatorsDefault(path)
      : indicatorsBody(paramsOf(path).get('month') ?? '2026-09'),
  savings: (path) => savingsBody(paramsOf(path).get('month') ?? '2026-09'),
  comparison: (path) => {
    const params = paramsOf(path);
    const from = params.get('from') ?? '';
    const single = params.get('type') === 'balance' && from === params.get('to');
    return single
      ? comparisonBody(from)
      : { type: params.get('type'), from, to: params.get('to'), periods: [] };
  },
  transactions: () => transactionsBody(),
  categories: () => ({ from: '2026-09-01', to: '2026-09-30', total: 0, categories: [] }),
  trend: () => ({ from: null, to: null, points: [] }),
  debt: () => DEBT,
};

type Routes = Partial<Record<Kind, Handler>>;

function kindOf(path: string) {
  return (Object.keys(ROUTES) as Kind[]).find((kind) => ROUTES[kind].test(path));
}

/**
 * `fetch` del Inicio, ruta por ruta. Lo que no se indica responde los datos de ejemplo del mes pedido; las rutas que
 * el Inicio no usa (otras pantallas) responden un 500. Con `login`, `POST /auth/login` (volver a entrar con Google)
 * responde a ese usuario.
 */
export function homeBackend(fetchMock: jest.Mock, routes: Routes = {}, login?: TestUser) {
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => {
    const address = String(url);
    if (GENERATION.test(address)) return reply(201, { items: [] });
    const path = pathOf(address);
    if (login && /\/auth\/login$/.test(path)) {
      return reply(200, { accessToken: 'jwt-propio', expiresIn: 86400, user: login });
    }
    const kind = kindOf(path);
    if (!kind) return reply(500, { statusCode: 500, message: 'Error', error: 'Error' });
    const handler = routes[kind] ?? DEFAULTS[kind];
    const answer = typeof handler === 'function' ? await handler(path) : handler;
    if (answer === PENDING) return new Promise(() => undefined);
    if (answer === OFFLINE) throw new TypeError('Network request failed');
    if (answer instanceof Http) return reply(answer.status, answer.body);
    return reply(200, answer);
  });
}

// --- Lo que pidió la app ---

/** Las rutas (con su consulta) que se pidieron de cada clase, en orden. */
export const paths = (fetchMock: jest.Mock, kind: Kind) =>
  fetchMock.mock.calls
    .map(([url]) => pathOf(String(url)))
    .filter((path) => ROUTES[kind].test(path));

export const allPaths = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.map(([url]) => pathOf(String(url))).filter((p) => !GENERATION.test(p));

/** Cuántas consultas de cada clase se hicieron: sirve para ver cuáles se repitieron. */
export const counts = (fetchMock: jest.Mock) =>
  Object.fromEntries(
    (['period', 'indicators', 'savings', 'comparison', 'transactions'] as const).map((kind) => [
      kind,
      paths(fetchMock, kind).length,
    ]),
  );

// --- Abrir el Inicio y leerlo ---

export const openHome = (width: number, as?: TestUser) =>
  openApp('/', { width, as, validForMs: SESSION_MS });

/** La posición de un texto (exacto) entre todos los de la pantalla, de arriba abajo; -1 si no está. */
export const position = (text: string | RegExp, from = 0) =>
  textsInOrder().findIndex(
    (t, i) => i >= from && (typeof text === 'string' ? t === text : text.test(t)),
  );

/** Los textos que hay entre dos textos (sin incluirlos). */
export function textsBetween(start: string, end: string) {
  const texts = textsInOrder();
  const a = texts.indexOf(start);
  const b = texts.indexOf(end, a + 1);
  return a < 0 || b < 0 ? null : texts.slice(a + 1, b);
}

/** El monto está en la tarjeta que empieza en `start` y termina donde empieza `end`. */
export const amountBetween = (start: string, amount: string, end: string) =>
  textsBetween(start, end)?.includes(amount) ?? false;

// Los textos del Inicio (D13 y D14 de criteria/03-inicio.md)
export const SERVER_FAILURE = {
  balance: 'No pudimos cargar tu balance. Inténtalo de nuevo en unos minutos.',
  income: 'No pudimos cargar tus ingresos. Inténtalo de nuevo en unos minutos.',
  expenses: 'No pudimos cargar tus egresos. Inténtalo de nuevo en unos minutos.',
  savings: 'No pudimos cargar tu ahorro. Inténtalo de nuevo en unos minutos.',
  transactions: 'No pudimos cargar tus últimos movimientos. Inténtalo de nuevo en unos minutos.',
};
export const NETWORK_FAILURE =
  'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
export const LOADING = {
  balance: 'Cargando tu balance',
  income: 'Cargando tus ingresos',
  expenses: 'Cargando tus egresos',
  savings: 'Cargando tu ahorro',
  transactions: 'Cargando tus últimos movimientos',
};
/** El esqueleto de la primera carga, hasta que responden los movimientos (D18). */
export const SUMMARY_LOADING = 'Cargando tu resumen';
export const RETRY = {
  balance: 'Reintentar balance',
  income: 'Reintentar ingresos',
  expenses: 'Reintentar egresos',
  savings: 'Reintentar ahorro',
  transactions: 'Reintentar movimientos',
};

/** Los textos de los botones de registro (el nombre accesible es «Ingreso» / «Egreso», D13). */
export const INCOME_TEXT = /^\+ ?Ingreso$/;
export const EXPENSE_TEXT = /^[−-] ?Egreso$/;
