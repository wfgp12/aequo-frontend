import Reports from '@/app/reports';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  getCategoryReport,
  getComparisonReport,
  getTrendReport,
  getPeriodReport,
} from '@/lib/api/reports';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { WITHOUT_CONTRIBUTIONS as INDICATORS, rangeAt } from './helpers/indicators-data';
import { longDate, monthName, subtractMonths } from '@/lib/utils/dates';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// Pantalla "Reportes" (criteria/03-reportes-dashboard.md, CA-RF14-01 a 15 y CA-RF20-03 a 11; con la cuarta tarjeta,
// "Comparar meses", de criteria/03-reportes-comparacion.md, CA-RF15-23 a 30 y CA-RF16-20). El backend se simula en el
// borde de los cuatro adaptadores y la librería de gráficas en el suyo, como en las pruebas de las tarjetas.
// Hoy es el 17 de septiembre de 2026 (reloj simulado): el mes actual es el "Septiembre 2026" del diseño.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
// CAMBIA con #134 (criteria/11-deuda-inicio-reportes.md): Reportes trae la tarjeta «Deuda total» (usa `useFocusEffect`
// y `GET /debt-summary`); aquí solo se simula para que la pantalla no falle. Su comportamiento está en reports-debt.test.tsx.
jest.mock('@/lib/api/debt-summary', () => ({
  getDebtSummary: jest.fn().mockResolvedValue(require('./helpers/debt-summary').DEBT),
}));
jest.mock('react-native-gifted-charts', () => {
  const { Text, View } = require('react-native');
  return {
    BarChart: (props: any) => (
      <>
        {props.data.map((d: any, i: number) => (
          <View key={i}>
            {d.topLabelComponent ? d.topLabelComponent() : null}
            <Text>{d.label}</Text>
          </View>
        ))}
      </>
    ),
    LineChart: (props: any) => (
      <>
        {props.data.map((d: any, i: number) => (
          <View key={i}>
            <Text>{d.label}</Text>
          </View>
        ))}
      </>
    ),
  };
});
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 1, fontScale: 1 }),
}));
jest.mock('@/lib/api/reports', () => ({
  getPeriodReport: jest.fn(),
  getCategoryReport: jest.fn(),
  getTrendReport: jest.fn(),
  getComparisonReport: jest.fn(),
}));
// El bloque "Indicadores del mes" (criteria/07-indicators.md) tiene su adaptador: aquí responde un mes cualquiera (el ejemplo B), sin
// cambiar nada de lo que esperan estas pruebas.
jest.mock('@/lib/api/indicators', () => ({
  getIndicators: jest.fn(),
  getIndicatorsRange: jest.fn(),
}));

const period = getPeriodReport as jest.Mock;
const categories = getCategoryReport as jest.Mock;
const trend = getTrendReport as jest.Mock;
const comparison = getComparisonReport as jest.Mock;

type Arg = { month?: string; from?: string; to?: string } | undefined;

const TEXT_SERVER = {
  period: 'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.',
  categories: 'No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos.',
  trend: 'No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos.',
  comparison: 'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.',
};
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const NOTICE_MISSING = 'Elige las dos fechas para ver tu reporte.';
const NOTICE_INVERTED = 'La fecha Desde no puede ser posterior a la fecha Hasta.';
const EMPTY = {
  period: 'No hay movimientos en este periodo.',
  categories: 'No hay egresos en este periodo.',
  trend: 'No hay movimientos en estos meses.',
  comparison: 'No hay movimientos en estos meses.',
};
const LOADING = {
  period: 'Cargando ingresos y egresos',
  categories: 'Cargando egresos por categoría',
  trend: 'Cargando evolución del balance',
  comparison: 'Cargando comparación de meses',
};

// Datos distintos por mes (n = número del mes), para saber de qué mes son las tarjetas que se ven
const numberOfMonth = (a: Arg) => Number((a?.month ?? a?.to ?? '2026-10').slice(5, 7));
const money = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
const keyOfMonth = (a: Arg) => (a?.month ?? a?.to ?? '').slice(0, 7);

const periodOf = (a: Arg) => {
  const n = numberOfMonth(a);
  return {
    from: '',
    to: '',
    income: n * 100000,
    expenses: n * 50000,
    cardPayments: 0,
    debtPayments: 0,
    borrowedMoney: 0,
    balance: n * 50000,
  };
};
const categoriesOf = (a: Arg) => {
  const n = numberOfMonth(a);
  return {
    from: '',
    to: '',
    total: n * 50000,
    categories: [
      {
        categoryId: `c${n}`,
        name: `Gastos de ${monthName(n - 1)}`,
        total: n * 50000,
        percentage: 100,
      },
    ],
  };
};
const trendOf = (a: Arg) => {
  const n = numberOfMonth(a);
  return {
    from: null,
    to: null,
    points: Array.from({ length: 6 }, (_, i) => ({
      period: `2026-${String(n - 5 + i).padStart(2, '0')}`,
      balance: n * 1000 + i,
    })),
  };
};

// La comparación responde, para el mes final n, una sola fila: la del mes anterior (así su nombre no choca con el del
// selector). Cada tipo trae cifras distintas para saber qué tipo y qué mes se están viendo.
type ComparisonType = 'balance' | 'income-expenses' | 'category';
type ArgComp = { from?: string; to?: string } | undefined;
const endMonth = (a: ArgComp) => a?.to ?? '2026-10';
const rowMonth = (a: ArgComp) => subtractMonths(endMonth(a), 1);
const comparisonOf = (type: ComparisonType, a: ArgComp) => {
  const n = Number(endMonth(a).slice(5, 7));
  const period = rowMonth(a);
  const base = { type, from: a?.from ?? null, to: a?.to ?? null };
  if (type === 'balance') return { ...base, periods: [{ period, balance: n * 7000 }] };
  if (type === 'income-expenses')
    return { ...base, periods: [{ period, income: n * 11000, expenses: n * 3000 }] };
  return {
    ...base,
    periods: [
      {
        period,
        total: n * 13000,
        categories: [
          { categoryId: `k${n}`, name: `Rubro de ${n}`, total: n * 13000, percentage: 100 },
        ],
      },
    ],
  };
};

// Lo que se ve de un mes de 2026 (de abril a diciembre, para que los 6 meses de la evolución no cambien de año)
const barsOf = (n: number) => `Ingresos de ${money(n * 100000)} y egresos de ${money(n * 50000)}`;
const rowOf = (n: number) => `Gastos de ${monthName(n - 1)}`;
const lineOf = (n: number) => `Evolución del balance de ${monthName(n - 6)} a ${monthName(n - 1)}`;

// Cómo lee la comparación (tipo Balance) el mes final n: la fila del mes anterior, con año
const nameWithYear = (period: string) => {
  const name = monthName(Number(period.slice(5, 7)) - 1);
  return `${name[0].toUpperCase()}${name.slice(1)} ${period.slice(0, 4)}`;
};
const comparisonOfN = (n: number) =>
  `${nameWithYear(subtractMonths(`2026-${String(n).padStart(2, '0')}`, 1))}, balance ${money(n * 7000)}`;
async function seesTheComparison(n: number) {
  expect(await screen.findByLabelText(comparisonOfN(n))).toBeOnTheScreen();
}
function noSeesTheComparison(n: number) {
  expect(screen.queryByLabelText(comparisonOfN(n))).toBeNull();
}

async function seesTheMonth(n: number) {
  expect(await screen.findByRole('image', { name: barsOf(n) })).toBeOnTheScreen();
  expect(await screen.findByText(rowOf(n))).toBeOnTheScreen();
  expect(await screen.findByRole('image', { name: lineOf(n) })).toBeOnTheScreen();
}
function noSeesTheMonth(n: number) {
  expect(screen.queryByRole('image', { name: barsOf(n) })).toBeNull();
  expect(screen.queryByText(rowOf(n))).toBeNull();
  expect(screen.queryByRole('image', { name: lineOf(n) })).toBeNull();
}

// Respuestas que el test resuelve cuando quiere, para simular al backend tardando
type Wait = { key: string; resolvePromise: () => void };
let waits: Wait[] = [];
function withResponsesManual() {
  const put = (mock: jest.Mock, data: (a: Arg) => unknown) =>
    mock.mockImplementation(
      (a: Arg) =>
        new Promise((res) =>
          waits.push({ key: keyOfMonth(a), resolvePromise: () => res(data(a)) }),
        ),
    );
  put(period, periodOf);
  put(categories, categoriesOf);
  put(trend, trendOf);
  comparison.mockImplementation(
    (type: ComparisonType, a: ArgComp) =>
      new Promise((res) =>
        waits.push({ key: endMonth(a), resolvePromise: () => res(comparisonOf(type, a)) }),
      ),
  );
}
/** Responde las consultas pendientes de un mes (YYYY-MM). */
async function respond(month: string) {
  const mine = waits.filter((e) => e.key === month);
  waits = waits.filter((e) => e.key !== month);
  await act(async () => mine.forEach((e) => e.resolvePromise()));
}

const calls = (mock: jest.Mock) => mock.mock.calls.map((c) => c[0]);
/** La comparación se llama con (tipo, { desde, hasta }): se devuelven los dos argumentos. */
const callsComparison = () => comparison.mock.calls.map(([type, range]) => [type, range]);
const clearCalls = () => [period, categories, trend, comparison].forEach((m) => m.mockClear());

const previous = () => screen.getByRole('button', { name: 'Mes anterior' });
const next = () => screen.getByRole('button', { name: 'Mes siguiente' });
const tab = (name: 'Mes' | 'Rango') => screen.getByRole('tab', { name: name });
const loading = (card: keyof typeof LOADING) => screen.queryByLabelText(LOADING[card]);

async function goOnMonthPrevious(times = 1) {
  for (let i = 0; i < times; i++) await fireEvent.press(previous());
}
async function selectDate(field: 'Desde' | 'Hasta', actual: string, iso: string, monthsBack = 0) {
  await fireEvent.press(screen.getByLabelText(`${field}: ${actual}`));
  for (let i = 0; i < monthsBack; i++) await fireEvent.press(screen.getByLabelText('Mes anterior'));
  await fireEvent.press(screen.getByLabelText(longDate(iso)));
}
async function removeDate(field: 'Desde' | 'Hasta', actual: string) {
  await fireEvent.press(screen.getByLabelText(`${field}: ${actual}`));
  await fireEvent.press(screen.getByText('Quitar esta fecha'));
}

async function show() {
  await render(<Reports />);
}
async function showLoaded() {
  await show();
  await seesTheMonth(9);
}
async function showInRange() {
  await showLoaded();
  await fireEvent.press(tab('Rango'));
  await screen.findByRole('image', { name: barsOf(9) });
}

// Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
const NO_FAKE = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 8, 17, 12), doNotFake: [...NO_FAKE] });
  waits = [];
  mockBack.mockClear();
  jest.mocked(getIndicators).mockReset().mockResolvedValue(INDICATORS);
  jest
    .mocked(getIndicatorsRange)
    .mockReset()
    .mockImplementation(async (from, to) => rangeAt(from, to));
  period.mockReset().mockImplementation(async (a: Arg) => periodOf(a));
  categories.mockReset().mockImplementation(async (a: Arg) => categoriesOf(a));
  trend.mockReset().mockImplementation(async (a: Arg) => trendOf(a));
  comparison
    .mockReset()
    .mockImplementation(async (type: ComparisonType, a: ArgComp) => comparisonOf(type, a));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Reportes: selector de periodo, modo "Mes"', () => {
  it('CA-RF14-01 al entrar muestra el título, las pestañas con "Mes" elegida y el mes actual', async () => {
    await showLoaded();

    expect(screen.getByText('Reportes')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango', selected: false })).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(previous()).toBeOnTheScreen();
    expect(next()).toBeOnTheScreen();
  });

  it('CA-RF14-01 y CA-RF15-24 las cuatro tarjetas piden el mes actual de forma explícita, una consulta cada una', async () => {
    await showLoaded();
    await seesTheComparison(9);

    expect(calls(period)).toEqual([{ month: '2026-09' }]);
    expect(calls(categories)).toEqual([{ month: '2026-09' }]);
    expect(calls(trend)).toEqual([{ from: '2026-04', to: '2026-09' }]);
    expect(callsComparison()).toEqual([['balance', { from: '2026-04', to: '2026-09' }]]);
  });

  it('CA-RF14-02 el mes se escribe con su nombre y su año, no como 2026-09', async () => {
    await showLoaded();

    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('2026-09')).toBeNull();
  });

  it('CA-RF14-02 las flechas se anuncian como botones "Mes anterior" y "Mes siguiente"', async () => {
    await showLoaded();

    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();
  });

  it('CA-RF14-03 "Mes anterior" muestra agosto y las cuatro tarjetas piden agosto, una consulta nueva cada una', async () => {
    await showLoaded();

    await goOnMonthPrevious();

    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ month: '2026-09' }, { month: '2026-08' }]);
    expect(calls(categories)).toEqual([{ month: '2026-09' }, { month: '2026-08' }]);
    expect(calls(trend)).toEqual([
      { from: '2026-04', to: '2026-09' },
      { from: '2026-03', to: '2026-08' },
    ]);
    expect(callsComparison()).toEqual([
      ['balance', { from: '2026-04', to: '2026-09' }],
      ['balance', { from: '2026-03', to: '2026-08' }],
    ]);
    // El subtítulo lo llevan dos tarjetas: la evolución y la comparación
    expect(screen.getAllByText('Últimos 6 meses hasta agosto')).toHaveLength(2);
    await seesTheMonth(8);
    await seesTheComparison(8);
  });

  it('CA-RF14-04 de enero se pasa a diciembre del año anterior', async () => {
    jest.setSystemTime(new Date(2026, 0, 15, 12));
    await show();
    expect(await screen.findByText('Enero 2026')).toBeOnTheScreen();

    await goOnMonthPrevious();

    expect(screen.getByText('Diciembre 2025')).toBeOnTheScreen();
    expect(calls(period)[1]).toEqual({ month: '2025-12' });
    expect(calls(categories)[1]).toEqual({ month: '2025-12' });
    expect(calls(trend)[1]).toEqual({ from: '2025-07', to: '2025-12' });
  });

  it('CA-RF14-05 "Mes siguiente" avanza hasta el mes actual y ahí queda deshabilitado', async () => {
    await showLoaded();
    await goOnMonthPrevious(2);
    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();
    expect(next()).not.toBeDisabled();

    await fireEvent.press(next());
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    await fireEvent.press(next());
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();

    expect(calls(period).map((a: any) => a.month)).toEqual([
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-08',
      '2026-09',
    ]);
    expect(calls(categories).map((a: any) => a.month)).toEqual([
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-08',
      '2026-09',
    ]);
    expect(calls(trend).map((a: any) => a.to)).toEqual([
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-08',
      '2026-09',
    ]);
    expect(next()).toBeDisabled();
  });

  it('CA-RF14-05 tocar "Mes siguiente" deshabilitado no cambia el mes ni consulta', async () => {
    await showLoaded();
    clearCalls();

    await fireEvent.press(next());

    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(period).not.toHaveBeenCalled();
    expect(categories).not.toHaveBeenCalled();
    expect(trend).not.toHaveBeenCalled();
  });

  it('CA-RF14-06 al cambiar de mes las cuatro tarjetas muestran su carga y luego, cada una, los datos del nuevo mes', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await seesTheMonth(9);
    await seesTheComparison(9);

    await goOnMonthPrevious();

    noSeesTheMonth(9);
    noSeesTheComparison(9);
    expect(loading('period')).toBeOnTheScreen();
    expect(loading('categories')).toBeOnTheScreen();
    expect(loading('trend')).toBeOnTheScreen();
    expect(loading('comparison')).toBeOnTheScreen();

    await respond('2026-08');

    await seesTheMonth(8);
    await seesTheComparison(8);
    noSeesTheMonth(9);
    noSeesTheComparison(9);
    expect(loading('period')).toBeNull();
    expect(loading('categories')).toBeNull();
    expect(loading('trend')).toBeNull();
    expect(loading('comparison')).toBeNull();
  });

  it('CA-RF14-07 con dos toques seguidos se ve julio y la respuesta tardía de agosto no lo pisa', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await seesTheMonth(9);

    await goOnMonthPrevious(2);
    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();

    await respond('2026-07');
    await respond('2026-08');

    await seesTheMonth(7);
    noSeesTheMonth(8);
    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();
  });

  it('CA-RF14-07 si agosto responde antes que julio, no se muestra: sigue la carga de julio', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await seesTheMonth(9);

    await goOnMonthPrevious(2);
    await respond('2026-08');

    noSeesTheMonth(8);
    expect(loading('period')).toBeOnTheScreen();
    expect(loading('categories')).toBeOnTheScreen();
    expect(loading('trend')).toBeOnTheScreen();

    await respond('2026-07');
    await seesTheMonth(7);
  });
});

describe('Reportes: selector de periodo, modo "Rango"', () => {
  it('CA-RF14-08 la pestaña "Rango" muestra Desde y Hasta del primero del mes a hoy, en lugar del selector de mes', async () => {
    await showLoaded();

    await fireEvent.press(tab('Rango'));

    expect(screen.getByRole('tab', { name: 'Rango', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: false })).toBeOnTheScreen();
    expect(screen.getByLabelText('Desde: 01/09/2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hasta: 17/09/2026')).toBeOnTheScreen();
    expect(screen.queryByText('Septiembre 2026')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes siguiente' })).toBeNull();
  });

  it('CA-RF14-08 los campos abren un calendario para elegir la fecha', async () => {
    await showInRange();

    await fireEvent.press(screen.getByLabelText('Desde: 01/09/2026'));

    expect(screen.getByLabelText(longDate('2026-09-10'))).toBeOnTheScreen();
  });

  it('CA-RF14-08 las tarjetas piden el rango inicial', async () => {
    await showInRange();

    expect(calls(period)[1]).toEqual({ from: '2026-09-01', to: '2026-09-17' });
    expect(calls(categories)[1]).toEqual({ from: '2026-09-01', to: '2026-09-17' });
  });

  it('CA-RF14-09 en "Rango" las dos primeras tarjetas piden desde y hasta, sin mes', async () => {
    await showInRange();

    const lastPeriod = calls(period).at(-1);
    const lastCategories = calls(categories).at(-1);
    expect(lastPeriod).toEqual({ from: '2026-09-01', to: '2026-09-17' });
    expect(lastCategories).toEqual({ from: '2026-09-01', to: '2026-09-17' });
    expect(lastPeriod).not.toHaveProperty('month');
    expect(lastCategories).not.toHaveProperty('month');
    expect(await screen.findByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos por categoría')).toBeOnTheScreen();
  });

  it('CA-RF14-10 en "Rango" la evolución pide los 6 meses hasta el mes de "Hasta"', async () => {
    await showInRange();

    await selectDate('Desde', '01/09/2026', '2026-07-10', 2);
    await selectDate('Hasta', '17/09/2026', '2026-08-20', 1);

    expect(screen.getByLabelText('Desde: 10/07/2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hasta: 20/08/2026')).toBeOnTheScreen();
    expect(calls(trend).at(-1)).toEqual({ from: '2026-03', to: '2026-08' });
    expect(calls(period).at(-1)).toEqual({ from: '2026-07-10', to: '2026-08-20' });
    // El subtítulo lo llevan dos tarjetas: la evolución y la comparación
    expect(await screen.findAllByText('Últimos 6 meses hasta agosto')).toHaveLength(2);
  });

  it('CA-RF14-11 al elegir otro "Hasta" las dos primeras tarjetas consultan el rango nuevo y muestran su carga', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await fireEvent.press(tab('Rango'));
    await respond('2026-09');
    await screen.findByRole('image', { name: barsOf(9) });
    clearCalls();

    await selectDate('Hasta', '17/09/2026', '2026-09-15');

    expect(screen.getByLabelText('Hasta: 15/09/2026')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ from: '2026-09-01', to: '2026-09-15' }]);
    expect(calls(categories)).toEqual([{ from: '2026-09-01', to: '2026-09-15' }]);
    expect(loading('period')).toBeOnTheScreen();
    expect(loading('categories')).toBeOnTheScreen();
  });

  it('CA-RF14-11 al elegir otro "Desde" las dos primeras tarjetas consultan el rango nuevo y muestran su carga', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await fireEvent.press(tab('Rango'));
    await respond('2026-09');
    await screen.findByRole('image', { name: barsOf(9) });
    clearCalls();

    await selectDate('Desde', '01/09/2026', '2026-09-05');

    expect(screen.getByLabelText('Desde: 05/09/2026')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ from: '2026-09-05', to: '2026-09-17' }]);
    expect(calls(categories)).toEqual([{ from: '2026-09-05', to: '2026-09-17' }]);
    expect(loading('period')).toBeOnTheScreen();
    expect(loading('categories')).toBeOnTheScreen();
  });

  it('CA-RF14-11 si "Hasta" cambia de mes, la evolución también consulta, con los 6 meses hasta ese mes', async () => {
    await showInRange();
    clearCalls();

    await selectDate('Desde', '01/09/2026', '2026-08-05', 1);
    await selectDate('Hasta', '17/09/2026', '2026-08-20', 1);

    expect(calls(period).at(-1)).toEqual({ from: '2026-08-05', to: '2026-08-20' });
    expect(calls(categories).at(-1)).toEqual({ from: '2026-08-05', to: '2026-08-20' });
    expect(calls(trend).at(-1)).toEqual({ from: '2026-03', to: '2026-08' });
  });

  it('CA-RF15-25 en "Rango" la comparación termina en el mes de "Hasta" y solo consulta de nuevo si ese mes cambia', async () => {
    await showInRange();
    await seesTheComparison(9);

    expect(callsComparison().at(-1)).toEqual(['balance', { from: '2026-04', to: '2026-09' }]);
    // El subtítulo lo llevan dos tarjetas: la evolución y la comparación
    expect(screen.getAllByText('Últimos 6 meses hasta septiembre')).toHaveLength(2);
    clearCalls();

    await selectDate('Hasta', '17/09/2026', '2026-09-15');
    expect(comparison).not.toHaveBeenCalled();

    await selectDate('Desde', '01/09/2026', '2026-07-10', 2);
    expect(comparison).not.toHaveBeenCalled();
    await selectDate('Hasta', '15/09/2026', '2026-08-20', 1);

    expect(callsComparison()).toEqual([['balance', { from: '2026-03', to: '2026-08' }]]);
    await seesTheComparison(8);
  });

  it.each([['Desde', '01/09/2026'] as const, ['Hasta', '17/09/2026'] as const])(
    'CA-RF14-12 si se quita la fecha %s avisa, quita las tarjetas y no consulta',
    async (field, actual) => {
      await showInRange();
      clearCalls();

      await removeDate(field, actual);

      expect(screen.getByText(NOTICE_MISSING)).toBeOnTheScreen();
      expect(screen.queryByText('Ingresos vs egresos')).toBeNull();
      expect(screen.queryByText('Egresos por categoría')).toBeNull();
      expect(screen.queryByText('Evolución del balance')).toBeNull();
      expect(period).not.toHaveBeenCalled();
      expect(categories).not.toHaveBeenCalled();
      expect(trend).not.toHaveBeenCalled();
      expect(screen.getByText('Reportes')).toBeOnTheScreen();
    },
  );

  it('CA-RF14-12 al volver a elegir "Desde" quita el aviso y las tarjetas consultan', async () => {
    await showInRange();
    await removeDate('Desde', '01/09/2026');
    clearCalls();

    await selectDate('Desde', 'sin fecha', '2026-09-01');

    expect(screen.queryByText(NOTICE_MISSING)).toBeNull();
    expect(await screen.findByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos por categoría')).toBeOnTheScreen();
    expect(screen.getByText('Evolución del balance')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ from: '2026-09-01', to: '2026-09-17' }]);
    expect(calls(categories)).toEqual([{ from: '2026-09-01', to: '2026-09-17' }]);
  });

  it('CA-RF14-12 al volver a elegir "Hasta" quita el aviso y las tarjetas consultan', async () => {
    await showInRange();
    await removeDate('Hasta', '17/09/2026');
    clearCalls();

    await selectDate('Hasta', 'sin fecha', '2026-09-17');

    expect(screen.queryByText(NOTICE_MISSING)).toBeNull();
    expect(await screen.findByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ from: '2026-09-01', to: '2026-09-17' }]);
    expect(calls(categories)).toEqual([{ from: '2026-09-01', to: '2026-09-17' }]);
  });

  it('CA-RF14-13 si "Desde" es posterior a "Hasta" avisa, quita las tarjetas y no consulta', async () => {
    await showInRange();
    clearCalls();

    await selectDate('Desde', '01/09/2026', '2026-09-20');

    expect(screen.getByText(NOTICE_INVERTED)).toBeOnTheScreen();
    expect(screen.queryByText('Ingresos vs egresos')).toBeNull();
    expect(screen.queryByText('Egresos por categoría')).toBeNull();
    expect(screen.queryByText('Evolución del balance')).toBeNull();
    expect(period).not.toHaveBeenCalled();
    expect(categories).not.toHaveBeenCalled();
    expect(trend).not.toHaveBeenCalled();
  });

  it('CA-RF14-13 al corregir la fecha quita el aviso y vuelve a consultar', async () => {
    await showInRange();
    await selectDate('Desde', '01/09/2026', '2026-09-20');
    clearCalls();

    await selectDate('Desde', '20/09/2026', '2026-09-10');

    expect(screen.queryByText(NOTICE_INVERTED)).toBeNull();
    expect(await screen.findByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(calls(period)).toEqual([{ from: '2026-09-10', to: '2026-09-17' }]);
    expect(calls(categories)).toEqual([{ from: '2026-09-10', to: '2026-09-17' }]);
  });

  it('CA-RF14-13 "Desde" igual a "Hasta" es un rango válido de un solo día', async () => {
    await showInRange();
    clearCalls();

    await selectDate('Desde', '01/09/2026', '2026-09-17');

    expect(screen.queryByText(NOTICE_INVERTED)).toBeNull();
    expect(calls(period)).toEqual([{ from: '2026-09-17', to: '2026-09-17' }]);
  });

  it('CA-RF14-14 al cambiar de pestaña se conserva lo elegido en cada una', async () => {
    await showLoaded();
    await goOnMonthPrevious(2);
    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();
    await fireEvent.press(tab('Rango'));
    await selectDate('Desde', '01/09/2026', '2026-09-05');

    await fireEvent.press(tab('Mes'));

    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();
    expect(calls(period).at(-1)).toEqual({ month: '2026-07' });
    expect(calls(categories).at(-1)).toEqual({ month: '2026-07' });
    expect(calls(trend).at(-1)).toEqual({ from: '2026-02', to: '2026-07' });

    await fireEvent.press(tab('Rango'));

    expect(screen.getByLabelText('Desde: 05/09/2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hasta: 17/09/2026')).toBeOnTheScreen();
    expect(calls(period).at(-1)).toEqual({ from: '2026-09-05', to: '2026-09-17' });
  });

  it('CA-RF14-14 al salir y volver a entrar vuelve al mes actual', async () => {
    const first = await render(<Reports />);
    await seesTheMonth(9);
    await goOnMonthPrevious(2);
    await fireEvent.press(tab('Rango'));
    await selectDate('Desde', '01/09/2026', '2026-09-05');
    await first.unmount();

    await render(<Reports />);

    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    await fireEvent.press(tab('Rango'));
    expect(screen.getByLabelText('Desde: 01/09/2026')).toBeOnTheScreen();
  });

  it('CA-RF14-15 "Mes" y "Rango" se anuncian como pestañas, con la elegida marcada', async () => {
    await showLoaded();

    // La comparación trae sus propias pestañas de tipo: aquí se cuentan solo las de periodo
    expect(screen.getAllByRole('tab', { name: /^(Mes|Rango)$/ })).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango', selected: false })).toBeOnTheScreen();

    await fireEvent.press(tab('Rango'));

    expect(screen.getByRole('tab', { name: 'Rango', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: false })).toBeOnTheScreen();
  });
});

describe('Reportes: la vista del reporte', () => {
  it('CA-RF20-03 y CA-RF15-23 muestra las cuatro tarjetas con sus datos, en el orden del diseño y bajo el selector', async () => {
    await showLoaded();
    await seesTheComparison(9);

    // El subtítulo lo llevan dos tarjetas: la evolución y la comparación
    expect(screen.getAllByText('Últimos 6 meses hasta septiembre')).toHaveLength(2);
    const tree = JSON.stringify(screen.toJSON());
    const position = (text: string) => tree.indexOf(`"${text}"`);
    expect(position('Septiembre 2026')).toBeGreaterThan(-1);
    expect(position('Ingresos vs egresos')).toBeGreaterThan(position('Septiembre 2026'));
    expect(position('Egresos por categoría')).toBeGreaterThan(position('Ingresos vs egresos'));
    expect(position('Evolución del balance')).toBeGreaterThan(position('Egresos por categoría'));
    expect(position('Comparar meses')).toBeGreaterThan(position('Evolución del balance'));
  });

  it('CA-RF20-03 no dibuja las tarjetas que aún no existen, ni espacios ni avisos de "próximamente"', async () => {
    await showLoaded();

    expect(screen.queryByText(/método de pago/i)).toBeNull();
    expect(screen.queryByText(/Presupuesto del mes/i)).toBeNull();
    // CAMBIA con #134: ya no se exige que falte «Deuda total»; la tarjeta existe (CA-RF48-G15, reports-debt.test.tsx)
    expect(screen.queryByText(/próximamente|pronto/i)).toBeNull();
  });

  it('CA-RF20-04 mientras no responde el backend muestra título, pestañas, selector y la carga de cada tarjeta', async () => {
    withResponsesManual();

    await show();

    expect(screen.getByText('Reportes')).toBeOnTheScreen();
    // La comparación trae sus propias pestañas de tipo: aquí se cuentan solo las de periodo
    expect(screen.getAllByRole('tab', { name: /^(Mes|Rango)$/ })).toHaveLength(2);
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos por categoría')).toBeOnTheScreen();
    expect(screen.getByText('Evolución del balance')).toBeOnTheScreen();
    expect(screen.getByText('Comparar meses')).toBeOnTheScreen();
    expect(loading('period')).toBeOnTheScreen();
    expect(loading('categories')).toBeOnTheScreen();
    expect(loading('trend')).toBeOnTheScreen();
    expect(loading('comparison')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(EMPTY.period)).toBeNull();
    expect(screen.queryByText(EMPTY.categories)).toBeNull();
    expect(screen.queryByText(EMPTY.trend)).toBeNull();
  });

  it('CA-RF20-04 se puede tocar "Mes anterior" sin esperar a que termine de cargar', async () => {
    withResponsesManual();
    await show();

    await goOnMonthPrevious();

    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(calls(period).at(-1)).toEqual({ month: '2026-08' });
  });

  it.each([
    ['period', 'Ingresos vs egresos'],
    ['categories', 'Egresos por categoría'],
    ['trend', 'Evolución del balance'],
    ['comparison', 'Comparar meses'],
  ] as const)(
    'CA-RF20-05 y CA-RF15-27 si falla "%s" el aviso sale solo en esa tarjeta (%s)',
    async (which, title) => {
      (({ period, categories, trend, comparison })[which] as jest.Mock).mockRejectedValue(
        new ApiError(500, 'Internal server error'),
      );

      await show();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER[which]);
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(screen.getAllByText('Reintentar')).toHaveLength(1);
      expect(screen.getByText(title)).toBeOnTheScreen();
      if (which !== 'period')
        expect(await screen.findByRole('image', { name: barsOf(9) })).toBeOnTheScreen();
      if (which !== 'categories') expect(await screen.findByText(rowOf(9))).toBeOnTheScreen();
      if (which !== 'trend')
        expect(await screen.findByRole('image', { name: lineOf(9) })).toBeOnTheScreen();
      if (which !== 'comparison') await seesTheComparison(9);
    },
  );

  it('CA-RF20-06 "Reintentar" repite solo la consulta de esa tarjeta, sin tocar a las otras', async () => {
    categories.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();
    await screen.findByRole('alert');
    await screen.findByRole('image', { name: barsOf(9) });
    await screen.findByRole('image', { name: lineOf(9) });
    await seesTheComparison(9);

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(calls(categories)).toEqual([{ month: '2026-09' }, { month: '2026-09' }]);
    expect(period).toHaveBeenCalledTimes(1);
    expect(trend).toHaveBeenCalledTimes(1);
    expect(comparison).toHaveBeenCalledTimes(1);
    expect(loading('period')).toBeNull();
    expect(loading('trend')).toBeNull();
    expect(loading('comparison')).toBeNull();
    expect(screen.getByRole('image', { name: barsOf(9) })).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: lineOf(9) })).toBeOnTheScreen();
    expect(await screen.findByText(rowOf(9))).toBeOnTheScreen();
  });

  it('CA-RF20-06 "Reintentar" consulta el periodo que tiene la pantalla en ese momento', async () => {
    categories.mockRejectedValue(new ApiError(500, 'x'));
    await show();
    await screen.findByRole('alert');

    await goOnMonthPrevious();
    await screen.findByRole('alert');
    clearCalls();
    await fireEvent.press(screen.getByText('Reintentar'));

    expect(calls(categories)).toEqual([{ month: '2026-08' }]);
    expect(period).not.toHaveBeenCalled();
    expect(trend).not.toHaveBeenCalled();
    expect(comparison).not.toHaveBeenCalled();
  });

  it('CA-RF15-28 "Reintentar" en la comparación repite solo esa consulta, sin tocar a las otras', async () => {
    comparison.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER.comparison);
    await screen.findByRole('image', { name: barsOf(9) });
    await screen.findByText(rowOf(9));
    await screen.findByRole('image', { name: lineOf(9) });

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(callsComparison()).toEqual([
      ['balance', { from: '2026-04', to: '2026-09' }],
      ['balance', { from: '2026-04', to: '2026-09' }],
    ]);
    expect(period).toHaveBeenCalledTimes(1);
    expect(categories).toHaveBeenCalledTimes(1);
    expect(trend).toHaveBeenCalledTimes(1);
    expect(loading('period')).toBeNull();
    expect(loading('categories')).toBeNull();
    expect(loading('trend')).toBeNull();
    await seesTheComparison(9);
  });

  it('CA-RF15-28 "Reintentar" consulta el periodo que tiene la pantalla y el tipo que tenía la comparación', async () => {
    comparison.mockRejectedValue(new ApiError(500, 'x'));
    await show();
    await screen.findByRole('alert');
    await fireEvent.press(screen.getByRole('tab', { name: 'Por categoría' }));
    await screen.findByRole('alert');
    await goOnMonthPrevious();
    await screen.findByRole('alert');
    clearCalls();

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(callsComparison()).toEqual([['category', { from: '2026-03', to: '2026-08' }]]);
    expect(period).not.toHaveBeenCalled();
    expect(categories).not.toHaveBeenCalled();
    expect(trend).not.toHaveBeenCalled();
  });

  it('CA-RF20-07 y CA-RF15-29 sin conexión cada tarjeta lo dice y tiene su "Reintentar", y el selector sigue usable', async () => {
    period.mockRejectedValue(new NetworkError());
    categories.mockRejectedValue(new NetworkError());
    trend.mockRejectedValue(new NetworkError());
    comparison.mockRejectedValue(new NetworkError());

    await show();

    expect(await screen.findAllByText(TEXT_NETWORK)).toHaveLength(4);
    expect(screen.getAllByText('Reintentar')).toHaveLength(4);
    expect(screen.queryByText(TEXT_SERVER.period)).toBeNull();
    expect(screen.getByText('Reportes')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();

    await goOnMonthPrevious();

    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(calls(period).at(-1)).toEqual({ month: '2026-08' });
    expect(callsComparison().at(-1)).toEqual(['balance', { from: '2026-03', to: '2026-08' }]);
  });

  it('CA-RF20-08 un mes sin movimientos muestra el aviso de vacío de cada tarjeta, sin gráficas ni errores', async () => {
    period.mockResolvedValue({ ...periodOf(undefined), income: 0, expenses: 0, balance: 0 });
    categories.mockResolvedValue({
      from: '2026-09-01',
      to: '2026-09-30',
      total: 0,
      categories: [],
    });
    trend.mockResolvedValue({ from: '2026-04', to: '2026-09', points: [] });
    comparison.mockResolvedValue({ type: 'balance', from: '2026-04', to: '2026-09', periods: [] });

    await show();

    expect(await screen.findByText(EMPTY.period)).toBeOnTheScreen();
    expect(await screen.findByText(EMPTY.categories)).toBeOnTheScreen();
    // La evolución y la comparación usan el mismo aviso: se ven dos
    expect(await screen.findAllByText(EMPTY.trend)).toHaveLength(2);
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(screen.queryByLabelText(/^Cargando/)).toBeNull();
  });

  it('CA-RF20-08 con todo vacío el selector sigue funcionando', async () => {
    period.mockResolvedValue({ ...periodOf(undefined), income: 0, expenses: 0, balance: 0 });
    categories.mockResolvedValue({
      from: '2026-09-01',
      to: '2026-09-30',
      total: 0,
      categories: [],
    });
    trend.mockResolvedValue({ from: '2026-04', to: '2026-09', points: [] });
    comparison.mockResolvedValue({ type: 'balance', from: '2026-04', to: '2026-09', periods: [] });
    await show();
    await screen.findAllByText(EMPTY.trend);

    await goOnMonthPrevious();

    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(calls(period).at(-1)).toEqual({ month: '2026-08' });
    expect(calls(categories).at(-1)).toEqual({ month: '2026-08' });
    expect(calls(trend).at(-1)).toEqual({ from: '2026-03', to: '2026-08' });
    expect(callsComparison().at(-1)).toEqual(['balance', { from: '2026-03', to: '2026-08' }]);
  });

  it('CA-RF20-09 si solo la evolución viene vacía, las otras tres muestran sus datos', async () => {
    trend.mockResolvedValue({ from: '2026-04', to: '2026-09', points: [] });

    await show();

    expect(await screen.findByText(EMPTY.trend)).toBeOnTheScreen();
    expect(await screen.findByRole('image', { name: barsOf(9) })).toBeOnTheScreen();
    expect(await screen.findByText(rowOf(9))).toBeOnTheScreen();
    await seesTheComparison(9);
    expect(screen.getAllByText(EMPTY.trend)).toHaveLength(1);
    expect(screen.queryByText(EMPTY.period)).toBeNull();
    expect(screen.queryByText(EMPTY.categories)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF15-30 si solo la comparación viene vacía, las otras tres muestran sus datos', async () => {
    comparison.mockResolvedValue({ type: 'balance', from: '2026-04', to: '2026-09', periods: [] });

    await show();

    expect(await screen.findByText(EMPTY.comparison)).toBeOnTheScreen();
    expect(screen.getByText('Comparar meses')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Balance', selected: true })).toBeOnTheScreen();
    expect(await screen.findByRole('image', { name: barsOf(9) })).toBeOnTheScreen();
    expect(await screen.findByText(rowOf(9))).toBeOnTheScreen();
    expect(await screen.findByRole('image', { name: lineOf(9) })).toBeOnTheScreen();
    expect(screen.getAllByText(EMPTY.comparison)).toHaveLength(1);
    expect(screen.queryByText(EMPTY.period)).toBeNull();
    expect(screen.queryByText(EMPTY.categories)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF20-10 las categorías se leen como texto: sin botones, sin ">" y sin la invitación a tocarlas', async () => {
    await showLoaded();

    expect(screen.getByText(rowOf(9))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: new RegExp(rowOf(9)) })).toBeNull();
    expect(screen.queryByText('>')).toBeNull();
    expect(screen.queryByText('Toca una categoría para ver sus movimientos')).toBeNull();
  });

  // CA-RF20-11 ("Volver" regresa a la pantalla anterior) ya no aplica: Reportes no trae flecha de volver ni en móvil
  // (barra inferior) ni en escritorio (barra lateral), criteria/03-navegacion.md CA-RNF05-40. Que «Volver» regresa se
  // sigue probando en las pantallas que la conservan (por ejemplo CA-RF21-F03 en savings-goal-screen.test.tsx y
  // CA-RNF05-44 con la app real).

  it('CA-RF15-26 al cambiar de mes la comparación pide de nuevo con el tipo elegido, con carga y luego los datos', async () => {
    withResponsesManual();
    await show();
    await respond('2026-09');
    await fireEvent.press(screen.getByRole('tab', { name: 'Ingresos y egresos' }));
    await respond('2026-09');
    clearCalls();

    await goOnMonthPrevious();

    expect(callsComparison()).toEqual([['income-expenses', { from: '2026-03', to: '2026-08' }]]);
    expect(calls(period)).toEqual([{ month: '2026-08' }]);
    expect(calls(categories)).toEqual([{ month: '2026-08' }]);
    expect(calls(trend)).toEqual([{ from: '2026-03', to: '2026-08' }]);
    expect(loading('comparison')).toBeOnTheScreen();

    await respond('2026-08');

    expect(
      await screen.findByLabelText('Julio 2026, ingresos $88.000, egresos $24.000'),
    ).toBeOnTheScreen();
    expect(loading('comparison')).toBeNull();
    expect(
      screen.getByRole('tab', { name: 'Ingresos y egresos', selected: true }),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-20 el tipo elegido no se recuerda al salir de la pantalla: al volver empieza en Balance', async () => {
    const first = await render(<Reports />);
    await seesTheMonth(9);
    await fireEvent.press(screen.getByRole('tab', { name: 'Por categoría' }));
    expect(await screen.findByLabelText('Agosto 2026, total $117.000')).toBeOnTheScreen();
    await first.unmount();
    clearCalls();

    await render(<Reports />);

    await seesTheMonth(9);
    await seesTheComparison(9);
    expect(screen.getByRole('tab', { name: 'Balance', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Por categoría', selected: false })).toBeOnTheScreen();
    expect(callsComparison()).toEqual([['balance', { from: '2026-04', to: '2026-09' }]]);
  });

  it('CA-RF16-20 mientras la pantalla sigue abierta, el tipo elegido se conserva al pasar a "Rango"', async () => {
    await showLoaded();
    await fireEvent.press(screen.getByRole('tab', { name: 'Ingresos y egresos' }));
    await screen.findByLabelText('Agosto 2026, ingresos $99.000, egresos $27.000');

    await fireEvent.press(tab('Rango'));

    expect(
      screen.getByRole('tab', { name: 'Ingresos y egresos', selected: true }),
    ).toBeOnTheScreen();
    expect(callsComparison().at(-1)?.[0]).toBe('income-expenses');
  });
});
