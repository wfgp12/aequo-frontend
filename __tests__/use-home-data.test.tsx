import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { getComparisonReport, getPeriodReport } from '@/lib/api/reports';
import { getSavingsProgress } from '@/lib/api/savings';
import { listTransactions } from '@/lib/api/transactions';
import {
  useLatestTransactions,
  useMonthIndicators,
  useMonthReport,
  useMonthSavings,
  usePreviousBalance,
  useRangeIndicators,
  useRangeReport,
} from '@/lib/hooks/use-home-data';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { pending } from './helpers/cards';
import { returnOnFocus } from './helpers/router-mock';

// Los datos del Inicio, hook por hook (criteria/03-inicio.md y criteria/07-indicators-rango.md): qué piden a cada
// adaptador, qué devuelven mientras cargan, cuando fallan y al cambiar de periodo, y que se vuelven a pedir al
// recuperar el foco. El backend se simula en el borde de los adaptadores; `expo-router` es el simulado de las demás
// pruebas (`returnOnFocus` hace volver a la pantalla).
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/reports', () => ({
  ...jest.requireActual('@/lib/api/reports'),
  getPeriodReport: jest.fn(),
  getComparisonReport: jest.fn(),
}));
jest.mock('@/lib/api/indicators', () => ({
  ...jest.requireActual('@/lib/api/indicators'),
  getIndicators: jest.fn(),
  getIndicatorsRange: jest.fn(),
}));
jest.mock('@/lib/api/savings', () => ({
  ...jest.requireActual('@/lib/api/savings'),
  getSavingsProgress: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
}));

type Args = string[];
type Case = {
  name: string;
  use: (...args: Args) => {
    data: unknown;
    loading: boolean;
    failure: unknown;
    reload: () => void;
  };
  adapter: jest.Mock;
  first: Args;
  second: Args;
  /** Lo que recibe el adaptador con cada juego de argumentos. */
  called: (args: Args) => unknown[];
};

const period = jest.mocked(getPeriodReport) as jest.Mock;
const indicators = jest.mocked(getIndicators) as jest.Mock;
const indicatorsRange = jest.mocked(getIndicatorsRange) as jest.Mock;
const savings = jest.mocked(getSavingsProgress) as jest.Mock;
const transactions = jest.mocked(listTransactions) as jest.Mock;
const comparison = jest.mocked(getComparisonReport) as jest.Mock;

const SEPTEMBER = '2026-09';
const AUGUST = '2026-08';

// Los seis hooks que piden un solo recurso y tienen `{ data, loading, failure, reload }`
const CASES: Case[] = [
  {
    name: 'useMonthReport',
    use: useMonthReport as Case['use'],
    adapter: period,
    first: [SEPTEMBER],
    second: [AUGUST],
    called: ([month]) => [{ month }],
  },
  {
    name: 'useRangeReport',
    use: useRangeReport as Case['use'],
    adapter: period,
    first: ['2026-07-01', '2026-09-17'],
    second: ['2026-04-01', '2026-09-17'],
    called: ([from, to]) => [{ from, to }],
  },
  {
    name: 'useMonthIndicators',
    use: useMonthIndicators as Case['use'],
    adapter: indicators,
    first: [SEPTEMBER],
    second: [AUGUST],
    called: ([month]) => [month],
  },
  {
    name: 'useRangeIndicators',
    use: useRangeIndicators as Case['use'],
    adapter: indicatorsRange,
    first: ['2026-07-01', '2026-09-17'],
    second: ['2026-04-01', '2026-09-17'],
    called: ([from, to]) => [from, to],
  },
  {
    name: 'useMonthSavings',
    use: useMonthSavings as Case['use'],
    adapter: savings,
    first: [SEPTEMBER],
    second: [AUGUST],
    called: ([month]) => [month],
  },
  {
    name: 'useLatestTransactions',
    use: (() => useLatestTransactions()) as Case['use'],
    adapter: transactions,
    first: [],
    second: [],
    called: () => [],
  },
];
// El de movimientos no tiene parámetros: no se le prueba el cambio de periodo
const WITH_PARAMETER = CASES.filter((c) => c.first.length > 0);

/** Lo que responde el adaptador para unos argumentos: distinto en cada juego, para ver si se mezclan. */
const bodyOf = (name: string, args: Args) => ({ source: name, args });

beforeEach(() => {
  for (const c of CASES) c.adapter.mockReset();
  comparison.mockReset();
});

/** Cada hook se prueba con su respuesta por defecto (los hooks de periodo y de rango comparten adaptador). */
const answerByDefault = (c: Case) =>
  c.adapter.mockImplementation(async () => bodyOf(c.name, c.first));

const mount = (c: Case, args: Args = c.first) =>
  renderHook((props: { args: Args }) => c.use(...props.args), { initialProps: { args } });

describe.each(CASES)('$name', (c) => {
  beforeEach(() => answerByDefault(c));

  it('pide al adaptador con los valores exactos, carga y luego trae los datos', async () => {
    const response = pending<unknown>();
    c.adapter.mockReset().mockReturnValueOnce(response.promise);
    const { result } = await mount(c);

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeFalsy();
    expect(result.current.failure).toBeFalsy();
    expect(c.adapter).toHaveBeenCalledTimes(1);
    expect(c.adapter).toHaveBeenCalledWith(...c.called(c.first));

    await act(async () => response.resolvePromise(bodyOf(c.name, c.first)));

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual(bodyOf(c.name, c.first));
    expect(result.current.failure).toBeFalsy();
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'Error interno')],
    ['sin conexión', new NetworkError()],
  ])('si falla por %s avisa con «Reintentar» y deja de cargar', async (_case, error) => {
    c.adapter.mockReset().mockRejectedValue(error);
    const { result } = await mount(c);

    await waitFor(() => expect(result.current.failure).toBeTruthy());
    expect(result.current.failure).toMatchObject({ retry: true });
    expect(result.current.loading).toBe(false);
    expect(result.current.data).toBeFalsy();
  });

  it('con un 401 no muestra un aviso propio y la pantalla queda cargando', async () => {
    c.adapter.mockReset().mockRejectedValue(new ApiError(401, 'No autorizado'));
    const { result } = await mount(c);
    await act(async () => {});

    expect(c.adapter).toHaveBeenCalledTimes(1);
    expect(result.current.failure).toBeFalsy();
    expect(result.current.loading).toBe(true);
  });

  it('«reload» vuelve a pedir una sola vez, con los mismos valores, y trae lo nuevo', async () => {
    const { result } = await mount(c);
    await waitFor(() => expect(result.current.loading).toBe(false));
    c.adapter.mockReset().mockResolvedValue({ source: c.name, again: true });

    await act(async () => result.current.reload());

    await waitFor(() => expect(result.current.data).toEqual({ source: c.name, again: true }));
    expect(c.adapter).toHaveBeenCalledTimes(1);
    expect(c.adapter).toHaveBeenCalledWith(...c.called(c.first));
  });

  it('al recuperar el foco la pantalla vuelve a pedir los datos', async () => {
    const { result } = await mount(c);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(c.adapter).toHaveBeenCalledTimes(1);

    await returnOnFocus();

    await waitFor(() => expect(c.adapter).toHaveBeenCalledTimes(2));
    expect(c.adapter).toHaveBeenLastCalledWith(...c.called(c.first));
  });
});

describe.each(WITH_PARAMETER)('$name: al cambiar de periodo', (c) => {
  beforeEach(() => answerByDefault(c));

  it('vuelve a pedir con el valor nuevo y no muestra los datos del periodo anterior mientras llegan los nuevos', async () => {
    const { result, rerender } = await mount(c);
    await waitFor(() => expect(result.current.data).toEqual(bodyOf(c.name, c.first)));
    const next = pending<unknown>();
    c.adapter.mockReset().mockReturnValueOnce(next.promise);

    await rerender({ args: c.second });

    expect(c.adapter).toHaveBeenCalledTimes(1);
    expect(c.adapter).toHaveBeenCalledWith(...c.called(c.second));
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeFalsy();
    await act(async () => next.resolvePromise(bodyOf(c.name, c.second)));
    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual(bodyOf(c.name, c.second));
  });

  it('una respuesta tardía del periodo anterior no pisa la última', async () => {
    const old = pending<unknown>();
    const latest = pending<unknown>();
    c.adapter.mockReset().mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    const { result, rerender } = await mount(c);
    await rerender({ args: c.second });

    await act(async () => latest.resolvePromise(bodyOf(c.name, c.second)));
    await act(async () => old.resolvePromise(bodyOf(c.name, c.first)));

    expect(result.current.data).toEqual(bodyOf(c.name, c.second));
    expect(result.current.loading).toBe(false);
  });

  it('un error tardío del periodo anterior no tapa la última respuesta', async () => {
    const old = pending<unknown>();
    const latest = pending<unknown>();
    c.adapter.mockReset().mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    const { result, rerender } = await mount(c);
    await rerender({ args: c.second });

    await act(async () => latest.resolvePromise(bodyOf(c.name, c.second)));
    await act(async () => old.rejectPromise(new NetworkError()));

    expect(result.current.failure).toBeFalsy();
    expect(result.current.data).toEqual(bodyOf(c.name, c.second));
  });

  it('una respuesta tardía del periodo anterior no deja de «cargar» el periodo nuevo', async () => {
    const old = pending<unknown>();
    const latest = pending<unknown>();
    c.adapter.mockReset().mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    const { result, rerender } = await mount(c);
    await rerender({ args: c.second });

    await act(async () => old.resolvePromise(bodyOf(c.name, c.first)));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeFalsy();
    await act(async () => latest.resolvePromise(bodyOf(c.name, c.second)));
    expect(result.current.data).toEqual(bodyOf(c.name, c.second));
  });
});

describe('periodos que se parecen en la cadena no se confunden', () => {
  beforeEach(() => {
    period.mockResolvedValue({ source: 'period' });
    indicatorsRange.mockResolvedValue({ source: 'indicators' });
  });

  it('useRangeReport: «desde» y «hasta» que juntos dan la misma cadena son otra consulta', async () => {
    const { result, rerender } = await renderHook(
      (props: { from: string; to: string }) => useRangeReport(props.from, props.to),
      { initialProps: { from: '2026-09-01', to: '2026-09-30' } },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    period.mockClear();

    await rerender({ from: '2026-09-0', to: '12026-09-30' });

    expect(period).toHaveBeenCalledTimes(1);
    expect(period).toHaveBeenCalledWith({ from: '2026-09-0', to: '12026-09-30' });
  });

  it('useRangeIndicators: «desde» y «hasta» que juntos dan la misma cadena son otra consulta', async () => {
    const { result, rerender } = await renderHook(
      (props: { from: string; to: string }) => useRangeIndicators(props.from, props.to),
      { initialProps: { from: '2026-09-01', to: '2026-09-30' } },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    indicatorsRange.mockClear();

    await rerender({ from: '2026-09-0', to: '12026-09-30' });

    expect(indicatorsRange).toHaveBeenCalledTimes(1);
    expect(indicatorsRange).toHaveBeenCalledWith('2026-09-0', '12026-09-30');
  });

  it('un mes y un rango del mismo mes son consultas distintas, cada una a su adaptador', async () => {
    const { result } = await renderHook(() => ({
      month: useMonthReport(SEPTEMBER),
      range: useRangeReport('2026-09-01', '2026-09-30'),
    }));
    await waitFor(() => expect(result.current.month.loading).toBe(false));
    await waitFor(() => expect(result.current.range.loading).toBe(false));

    expect(period).toHaveBeenCalledTimes(2);
    expect(period).toHaveBeenCalledWith({ month: SEPTEMBER });
    expect(period).toHaveBeenCalledWith({ from: '2026-09-01', to: '2026-09-30' });
  });
});

describe('usePreviousBalance', () => {
  const periodsWith = (balance: unknown) => ({
    type: 'balance',
    from: '2025-12-01',
    to: '2025-12-31',
    periods: [{ label: 'diciembre', balance }],
  });

  it('pide el balance del mes anterior y devuelve ese mes con el balance del primer periodo', async () => {
    comparison.mockResolvedValue({
      type: 'balance',
      from: '2025-12-01',
      to: '2025-12-31',
      periods: [
        { label: 'diciembre', balance: 1850000 },
        { label: 'otro', balance: 999 },
      ],
    });

    const { result } = await renderHook(() => usePreviousBalance('2026-01'));

    await waitFor(() => expect(result.current).toEqual({ month: '2025-12', balance: 1850000 }));
    expect(comparison).toHaveBeenCalledTimes(1);
    expect(comparison).toHaveBeenCalledWith('balance', { from: '2025-12', to: '2025-12' });
  });

  it('un balance de cero es un balance, no la falta de él', async () => {
    comparison.mockResolvedValue(periodsWith(0));

    const { result } = await renderHook(() => usePreviousBalance(SEPTEMBER));

    await waitFor(() => expect(result.current).toEqual({ month: AUGUST, balance: 0 }));
  });

  it('un balance negativo se devuelve tal cual', async () => {
    comparison.mockResolvedValue(periodsWith(-320000));

    const { result } = await renderHook(() => usePreviousBalance(SEPTEMBER));

    await waitFor(() => expect(result.current).toEqual({ month: AUGUST, balance: -320000 }));
  });

  it.each([
    ['no hay periodos', { type: 'balance', from: null, to: null, periods: [] }],
    ['el periodo no trae balance', { type: 'balance', from: 'a', to: 'b', periods: [{}] }],
    ['el balance viene vacío', periodsWith(null)],
  ])('es null si %s', async (_case, response) => {
    comparison.mockResolvedValue(response);

    const { result } = await renderHook(() => usePreviousBalance(SEPTEMBER));

    await waitFor(() => expect(comparison).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(result.current).toEqual({ month: AUGUST, balance: null });
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'Error interno')],
    ['sin conexión', new NetworkError()],
    ['una sesión vencida', new ApiError(401, 'No autorizado')],
  ])('si la petición falla por %s devuelve null sin lanzar error', async (_case, error) => {
    comparison.mockRejectedValue(error);

    const { result } = await renderHook(() => usePreviousBalance(SEPTEMBER));

    await waitFor(() => expect(comparison).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(result.current).toEqual({ month: AUGUST, balance: null });
  });

  it('al cambiar de mes pide el nuevo mes anterior y una respuesta tardía del anterior no pisa la última', async () => {
    const old = pending<ReturnType<typeof periodsWith>>();
    const latest = pending<ReturnType<typeof periodsWith>>();
    comparison.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
    const { result, rerender } = await renderHook(
      (props: { month: string }) => usePreviousBalance(props.month),
      {
        initialProps: { month: '2026-01' },
      },
    );

    await rerender({ month: SEPTEMBER });
    expect(comparison).toHaveBeenCalledTimes(2);
    expect(comparison).toHaveBeenLastCalledWith('balance', { from: AUGUST, to: AUGUST });
    await act(async () => latest.resolvePromise(periodsWith(700)));
    await act(async () => old.resolvePromise(periodsWith(111)));

    expect(result.current).toEqual({ month: AUGUST, balance: 700 });
  });

  it('al cambiar de mes no muestra el balance del mes anterior de antes', async () => {
    comparison.mockResolvedValueOnce(periodsWith(111));
    const { result, rerender } = await renderHook(
      (props: { month: string }) => usePreviousBalance(props.month),
      {
        initialProps: { month: '2026-01' },
      },
    );
    await waitFor(() => expect(result.current).toEqual({ month: '2025-12', balance: 111 }));
    const next = pending<ReturnType<typeof periodsWith>>();
    comparison.mockReturnValueOnce(next.promise);

    await rerender({ month: SEPTEMBER });

    expect(result.current.balance).not.toBe(111);
    await act(async () => next.resolvePromise(periodsWith(222)));
    expect(result.current).toEqual({ month: AUGUST, balance: 222 });
  });

  it('al recuperar el foco la pantalla vuelve a pedir el balance anterior', async () => {
    comparison.mockResolvedValue(periodsWith(5));
    const { result } = await renderHook(() => usePreviousBalance(SEPTEMBER));
    await waitFor(() => expect(result.current.balance).toBe(5));
    expect(comparison).toHaveBeenCalledTimes(1);

    await returnOnFocus();

    await waitFor(() => expect(comparison).toHaveBeenCalledTimes(2));
    expect(comparison).toHaveBeenLastCalledWith('balance', { from: AUGUST, to: AUGUST });
  });
});
