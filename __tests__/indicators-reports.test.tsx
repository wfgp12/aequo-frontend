import Reports from '@/app/reports';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange, type Indicators } from '@/lib/api/indicators';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { getSavingsProgress } from '@/lib/api/savings';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK, pending, textsInOrder } from './helpers/cards';
import {
  EMPTY_MONTH,
  FAILED,
  TITLE,
  WITH_CONTRIBUTIONS,
  indicatorsAt,
  rangeAt,
} from './helpers/indicators-data';
import { dismissWindow } from './helpers/feedback';

// El bloque "Indicadores del mes" dentro de la pantalla Reportes (criteria/07-indicators.md, CA-RF43-F01 a F05, F08
// y F14). El backend se simula en el borde de los adaptadores y la librería de gráficas en el suyo. Hoy es el 18 de
// diciembre de 2026 (reloj simulado): el mes actual es "Diciembre 2026".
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
  const chart = (props: any) => (
    <>
      {props.data.map((d: any, i: number) => (
        <View key={i}>
          {d.topLabelComponent ? d.topLabelComponent() : null}
          <Text>{d.label}</Text>
        </View>
      ))}
    </>
  );
  return { BarChart: chart, LineChart: chart };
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
jest.mock('@/lib/api/indicators', () => ({
  getIndicators: jest.fn(),
  getIndicatorsRange: jest.fn(),
}));
jest.mock('@/lib/api/savings', () => ({ getSavingsProgress: jest.fn() }));

const indicators = jest.mocked(getIndicators);
const rangeIndicators = jest.mocked(getIndicatorsRange);
const period = getPeriodReport as jest.Mock;
const categories = getCategoryReport as jest.Mock;
const trend = getTrendReport as jest.Mock;
const comparison = getComparisonReport as jest.Mock;
const savingsProgress = jest.mocked(getSavingsProgress);

const EMPTY_PERIOD = {
  from: '',
  to: '',
  income: 0,
  expenses: 0,
  cardPayments: 0,
  debtPayments: 0,
  borrowedMoney: 0,
  balance: 0,
};
const NO_MOVEMENTS = 'No hay movimientos en este periodo.';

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
  jest.useFakeTimers({ now: new Date(2026, 11, 18, 12), doNotFake: [...NO_FAKE] });
  mockBack.mockClear();
  indicators.mockReset().mockImplementation(async (month) => indicatorsAt(month ?? '2026-12'));
  rangeIndicators.mockReset().mockImplementation(async (from, to) => rangeAt(from, to));
  period.mockReset().mockResolvedValue(EMPTY_PERIOD);
  categories.mockReset().mockResolvedValue({ from: '', to: '', total: 0, categories: [] });
  trend.mockReset().mockResolvedValue({ from: null, to: null, points: [] });
  comparison
    .mockReset()
    .mockImplementation(async (type: string) => ({ type, from: null, to: null, periods: [] }));
  savingsProgress.mockReset();
});
afterEach(() => jest.useRealTimers());

const previous = () => screen.getByRole('button', { name: 'Mes anterior' });
const next = () => screen.getByRole('button', { name: 'Mes siguiente' });
const tab = (name: 'Mes' | 'Rango') => screen.getByRole('tab', { name });
const rowOf = (label: string, value: string) => screen.findByLabelText(`${label}, ${value}`);

async function show() {
  await render(<Reports />);
  await screen.findByLabelText('Ingreso propio, $ 3.000.000');
}

describe('Indicadores del mes en Reportes: dónde y qué mes pide', () => {
  it('CA-RF43-F01 en modo "Mes" ve el bloque encima de "Ingresos vs egresos" y pide el mes del selector una sola vez', async () => {
    await show();

    expect(screen.getByText('Diciembre 2026')).toBeOnTheScreen();
    expect(indicators).toHaveBeenCalledTimes(1);
    expect(indicators).toHaveBeenCalledWith('2026-12');
    const order = textsInOrder();
    expect(order.indexOf(TITLE)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(TITLE)).toBeLessThan(order.indexOf('Ingresos vs egresos'));
  });

  it('CA-RF43-F01 las otras tarjetas siguen pidiendo lo mismo que antes', async () => {
    await show();

    expect(period).toHaveBeenCalledTimes(1);
    expect(period).toHaveBeenCalledWith({ month: '2026-12' });
    expect(categories).toHaveBeenCalledTimes(1);
    expect(categories).toHaveBeenCalledWith({ month: '2026-12' });
    expect(trend).toHaveBeenCalledTimes(1);
    expect(comparison).toHaveBeenCalledTimes(1);
  });

  // CAMBIA con el paquete #123 (criteria/07-indicators-rango.md): antes el bloque desaparecía en «Rango» y no se pedía
  // nada; ahora en «Rango» el bloque es el del periodo y no se piden indicadores del mes.
  it('CA-RF43-F02 al pasar a "Rango" no se vuelven a pedir los indicadores del mes: se piden los del rango', async () => {
    await show();
    indicators.mockClear();

    await fireEvent.press(tab('Rango'));
    await rowOf('Ingreso propio', '$ 3.000.000');

    expect(indicators).not.toHaveBeenCalled();
    expect(rangeIndicators).toHaveBeenCalledTimes(1);
    expect(rangeIndicators).toHaveBeenCalledWith('2026-12-01', '2026-12-18');
  });

  it('CA-RF43-F02 al volver a "Mes" ve el mes que había elegido y el bloque se vuelve a pedir con su carga', async () => {
    await show();
    await fireEvent.press(previous());
    await rowOf('Ingreso propio', '$ 3.000.000');
    await fireEvent.press(tab('Rango'));
    indicators.mockClear();
    const again = pending<Indicators>();
    indicators.mockReturnValueOnce(again.promise);

    await fireEvent.press(tab('Mes'));

    expect(screen.getByText('Noviembre 2026')).toBeOnTheScreen();
    expect(indicators).toHaveBeenCalledTimes(1);
    expect(indicators).toHaveBeenCalledWith('2026-11');
    expect(screen.getByLabelText('Cargando tus indicadores')).toBeOnTheScreen();
    await act(async () => again.resolvePromise(indicatorsAt('2026-11')));
    expect(await rowOf('Ingreso propio', '$ 3.000.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F03 al tocar "Mes anterior" pide el mes nuevo y no deja ver las cifras del anterior', async () => {
    await show();
    const november = pending<Indicators>();
    indicators.mockReturnValueOnce(november.promise);

    await fireEvent.press(previous());

    expect(indicators).toHaveBeenLastCalledWith('2026-11');
    expect(screen.getByLabelText('Cargando tus indicadores')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    await act(async () => november.resolvePromise(indicatorsAt('2026-11', { ownIncome: 1234000 })));
    expect(await rowOf('Ingreso propio', '$ 1.234.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F03 en el mes actual "Mes siguiente" está deshabilitado: nunca se pide un mes futuro', async () => {
    await show();

    expect(next()).toBeDisabled();
    await fireEvent.press(next());
    await act(async () => {});

    expect(indicators).toHaveBeenCalledTimes(1);
    expect(indicators).not.toHaveBeenCalledWith('2027-01');
  });

  it('CA-RF43-F04 una respuesta tardía de un mes anterior no pisa a la más reciente', async () => {
    await show();
    const slow = pending<Indicators>();
    indicators
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(indicatorsAt('2026-10', { ownIncome: 2222000 }));

    await fireEvent.press(previous());
    await fireEvent.press(previous());
    await rowOf('Ingreso propio', '$ 2.222.000');
    await act(async () => slow.resolvePromise(indicatorsAt('2026-11', { ownIncome: 1111000 })));

    expect(screen.getByText('Octubre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ingreso propio, $ 2.222.000')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Ingreso propio, $ 1.111.000')).toBeNull();
  });

  it('CA-RF43-F04 el error de una petición vieja tampoco reemplaza lo que se ve', async () => {
    await show();
    const slow = pending<Indicators>();
    indicators
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(indicatorsAt('2026-10', { ownIncome: 2222000 }));

    await fireEvent.press(previous());
    await fireEvent.press(previous());
    await rowOf('Ingreso propio', '$ 2.222.000');
    await act(async () => slow.rejectPromise(new NetworkError()));
    await dismissWindow();

    expect(screen.getByLabelText('Ingreso propio, $ 2.222.000')).toBeOnTheScreen();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF43-F04 una respuesta vieja no pisa un error vigente', async () => {
    await show();
    const slow = pending<Indicators>();
    indicators.mockReturnValueOnce(slow.promise).mockRejectedValueOnce(new ApiError(500, 'x'));

    await fireEvent.press(previous());
    await fireEvent.press(previous());
    await screen.findByText(FAILED);
    await act(async () => slow.resolvePromise(indicatorsAt('2026-11', { ownIncome: 1111000 })));

    expect(screen.getByText(FAILED)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Ingreso propio, $ 1.111.000')).toBeNull();
  });
});

describe('Indicadores del mes en Reportes: independiente de las otras tarjetas', () => {
  it('CA-RF43-F05 "Ingresos vs egresos" sigue sin mostrar el dinero recibido: solo lo dice el bloque, una vez', async () => {
    period.mockResolvedValue({ ...EMPTY_PERIOD, income: 100, expenses: 50, borrowedMoney: 500000 });
    indicators.mockResolvedValue(WITH_CONTRIBUTIONS);
    await render(<Reports />);

    expect(
      await screen.findByRole('image', { name: 'Ingresos de $100 y egresos de $50' }),
    ).toBeOnTheScreen();
    await rowOf('Dinero recibido', '$ 1.000.000');
    expect(screen.getAllByText('Dinero recibido')).toHaveLength(1);
    expect(screen.queryByText('$ 500.000')).toBeNull();
  });

  it('CA-RF43-F05 si el bloque falla, las otras tarjetas se ven con sus datos', async () => {
    indicators.mockRejectedValue(new ApiError(500, 'x'));
    await render(<Reports />);

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(await screen.findAllByText(NO_MOVEMENTS)).not.toHaveLength(0);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText('Ingresos vs egresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos por categoría')).toBeOnTheScreen();
  });

  it('CA-RF43-F05 si otra tarjeta falla, el bloque se ve con sus datos', async () => {
    period.mockRejectedValue(new ApiError(500, 'x'));
    await render(<Reports />);

    expect(
      await screen.findByText(
        'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.',
      ),
    ).toBeOnTheScreen();
    expect(await rowOf('Ingreso propio', '$ 3.000.000')).toBeOnTheScreen();
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it('CA-RF43-F05 "Reintentar" de otra tarjeta no vuelve a pedir los indicadores', async () => {
    period.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<Reports />);
    await rowOf('Ingreso propio', '$ 3.000.000');

    await fireEvent.press(await screen.findByText('Reintentar'));
    await act(async () => {});

    expect(period).toHaveBeenCalledTimes(2);
    expect(indicators).toHaveBeenCalledTimes(1);
  });

  it('CA-RF43-F08 "Reintentar" del bloque pide solo los indicadores, con el mes que muestra el selector', async () => {
    indicators.mockRejectedValue(new NetworkError());
    await render(<Reports />);
    await screen.findByText(NETWORK);
    await fireEvent.press(previous());
    await screen.findByText(NETWORK);
    const callsOfPeriod = period.mock.calls.length;
    const callsOfCategories = categories.mock.calls.length;
    indicators.mockClear();
    indicators.mockResolvedValue(indicatorsAt('2026-11', { ownIncome: 1500000 }));

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(indicators).toHaveBeenCalledTimes(1);
    expect(indicators).toHaveBeenCalledWith('2026-11');
    expect(await rowOf('Ingreso propio', '$ 1.500.000')).toBeOnTheScreen();
    expect(period).toHaveBeenCalledTimes(callsOfPeriod);
    expect(categories).toHaveBeenCalledTimes(callsOfCategories);
  });

  it('CA-RF43-F14 Reportes no pide el progreso del ahorro ni muestra otra cifra de "ahorro del mes"', async () => {
    indicators.mockResolvedValue(WITH_CONTRIBUTIONS);
    await render(<Reports />);
    await rowOf('Te quedó este mes', '$ 1.244.340');

    expect(savingsProgress).not.toHaveBeenCalled();
    expect(screen.queryByText(/Ahorro de este mes|Ahorro del mes/i)).toBeNull();
  });

  it('CA-RF43-F09 un mes vacío en el bloque no vacía a las otras tarjetas ni al revés', async () => {
    indicators.mockResolvedValue(EMPTY_MONTH);
    period.mockResolvedValue({ ...EMPTY_PERIOD, income: 100, expenses: 50 });
    await render(<Reports />);

    expect(
      await screen.findByRole('image', { name: 'Ingresos de $100 y egresos de $50' }),
    ).toBeOnTheScreen();
    // El único aviso de "No hay movimientos en este periodo." es el del bloque
    expect(await screen.findByText(NO_MOVEMENTS)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
  });
});
