import Reports from '@/app/reports';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getDebtSummary, type DebtSummary } from '@/lib/api/debt-summary';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { DEBT, SHOWN, TECHNICAL_DEBT, TEXT_DEBT } from './helpers/debt-summary';
import { WITHOUT_CONTRIBUTIONS as INDICATORS, rangeAt } from './helpers/indicators-data';
import { pending, textOfScreen } from './helpers/cards';
import { inOrder } from './helpers/recurring';
import { returnOnFocus } from './helpers/router-mock';

// La deuda total en Reportes (criteria/11-deuda-inicio-reportes.md, CA-RF48-G15 a G20 y G22): la tarjeta «Deuda total»
// de la pestaña «Mes», en móvil y en escritorio. El backend se simula en el borde de los adaptadores y la librería de
// gráficas en el suyo, como en reports-desktop.test.tsx; `useFocusEffect` es el simulado de las demás pruebas
// (`returnOnFocus` hace volver a la pantalla). Hoy es el 17 de septiembre de 2026.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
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
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: jest.fn() }));

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const debtMock = jest.mocked(getDebtSummary);
const period = jest.mocked(getPeriodReport);
const categories = jest.mocked(getCategoryReport);
const trend = jest.mocked(getTrendReport);
const comparison = jest.mocked(getComparisonReport);
const indicators = jest.mocked(getIndicators);

const PERIOD = {
  from: '',
  to: '',
  income: 3400000,
  expenses: 2150000,
  cardPayments: 0,
  debtPayments: 0,
  borrowedMoney: 0,
  balance: 1250000,
};
const CATEGORIES = {
  from: '',
  to: '',
  total: 780000,
  categories: [{ categoryId: 'c1', name: 'Alimentación', total: 780000, percentage: 100 }],
};
const TREND = {
  from: null,
  to: null,
  points: Array.from({ length: 6 }, (_, i) => ({
    period: `2026-0${4 + i}`,
    balance: 1000000 + i * 1000,
  })),
};
const COMPARISON = {
  type: 'balance' as const,
  from: '2026-04',
  to: '2026-09',
  periods: [{ period: '2026-08', balance: 63000 }],
};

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

const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const OTHER_CARDS = [period, categories, trend, comparison, indicators];
const callsOfOthers = () => OTHER_CARDS.map((mock) => mock.mock.calls.length);
const retryButton = () => screen.getByRole('button', { name: TEXT_DEBT.retry });
const labelOf = (label: string, value: string) => screen.getByLabelText(`${label}, ${value}`);

/** Reportes con las otras tarjetas ya cargadas (la deuda carga o falla según lo que se haya simulado). */
async function show() {
  await render(<Reports />);
  await screen.findByText('Comparar meses');
  await screen.findByLabelText(/^Agosto 2026, balance/);
}
async function showWithDebt() {
  await show();
  await screen.findByText(SHOWN.total);
}

beforeEach(() => {
  setWidth(MOBILE);
  jest.useFakeTimers({ now: new Date(2026, 8, 17, 12), doNotFake: [...NO_FAKE] });
  debtMock.mockReset().mockResolvedValue(DEBT);
  indicators.mockReset().mockResolvedValue(INDICATORS);
  jest
    .mocked(getIndicatorsRange)
    .mockReset()
    .mockImplementation(async (from, to) => rangeAt(from, to));
  period.mockReset().mockResolvedValue(PERIOD);
  categories.mockReset().mockResolvedValue(CATEGORIES);
  trend.mockReset().mockResolvedValue(TREND);
  comparison.mockReset().mockResolvedValue(COMPARISON);
});
afterEach(() => jest.useRealTimers());
afterAll(() => setWidth(MOBILE));

describe.each([
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
])('Reportes, deuda total: en %s', (_name, width) => {
  beforeEach(() => setWidth(width));

  it('CA-RF48-G15 la tarjeta «Deuda total» trae su subtítulo, «Tarjetas», «Préstamos» y «Total», después de las demás', async () => {
    await showWithDebt();

    expect(screen.getByRole('header', { name: TEXT_DEBT.title })).toBeOnTheScreen();
    const expected = [
      'Comparar meses',
      TEXT_DEBT.title,
      TEXT_DEBT.asOfToday,
      'Tarjetas',
      SHOWN.cards,
      'Préstamos',
      SHOWN.loans,
      'Total',
      SHOWN.total,
      TEXT_DEBT.note,
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getAllByText(TEXT_DEBT.title)).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByText(TEXT_DEBT.note)).toHaveLength(1);
  });

  it('CA-RF48-G15 cada cifra se lee «etiqueta, valor»', async () => {
    await showWithDebt();

    expect(labelOf('Tarjetas', SHOWN.cards)).toBeOnTheScreen();
    expect(labelOf('Préstamos', SHOWN.loans)).toBeOnTheScreen();
    expect(labelOf('Total', SHOWN.total)).toBeOnTheScreen();
  });

  it('CA-RF48-G15 el total es el del backend, no una suma: cada cifra se redondea sola', async () => {
    debtMock.mockResolvedValue({ cards: 1000000.4, loans: 2000000.4, total: 3000005 });
    await show();

    expect(await screen.findByLabelText('Total, $ 3.000.005')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tarjetas, $ 1.000.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 2.000.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 3.000.000')).toBeNull();
  });

  it('CA-RF48-G15 se pide una sola vez y sin parámetros', async () => {
    await showWithDebt();

    expect(debtMock).toHaveBeenCalledTimes(1);
    expect(debtMock).toHaveBeenCalledWith();
  });

  it('CA-RF48-G16 al cambiar de mes la deuda no se vuelve a pedir, no muestra su indicador y no cambia; las demás tarjetas sí', async () => {
    await showWithDebt();

    // Hoy es septiembre: «Mes siguiente» está deshabilitado en el mes actual, así que se va a meses pasados y se vuelve
    for (const month of ['2026-08', '2026-07']) {
      await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
      await act(async () => {});
      expect(period).toHaveBeenLastCalledWith({ month });
    }
    for (const month of ['2026-08', '2026-09']) {
      await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
      await act(async () => {});
      expect(period).toHaveBeenLastCalledWith({ month });
    }

    expect(debtMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
    expect(labelOf('Total', SHOWN.total)).toBeOnTheScreen();
    expect(labelOf('Tarjetas', SHOWN.cards)).toBeOnTheScreen();
    expect(labelOf('Préstamos', SHOWN.loans)).toBeOnTheScreen();
  });

  it('CA-RF48-G17 en «Rango» no hay tarjeta de deuda ni se pide; al volver a «Mes» está otra vez', async () => {
    await showWithDebt();
    const before = debtMock.mock.calls.length;

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await screen.findByLabelText(/^Hasta: /);
    await act(async () => {});

    [
      TEXT_DEBT.title,
      TEXT_DEBT.asOfToday,
      TEXT_DEBT.note,
      SHOWN.total,
      SHOWN.cards,
      SHOWN.loans,
    ].forEach((text) => expect(screen.queryByText(text)).toBeNull());
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
    expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(before);

    await fireEvent.press(screen.getByRole('tab', { name: 'Mes' }));

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT.title)).toBeOnTheScreen();
  });

  it('CA-RF48-G18 mientras la deuda carga, su tarjeta muestra el indicador y su subtítulo, y las demás ya se ven', async () => {
    const answer = pending<DebtSummary>();
    debtMock.mockReturnValue(answer.promise);
    await show();

    expect(await screen.findByLabelText(TEXT_DEBT.loading)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT.title)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT.asOfToday)).toBeOnTheScreen();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
    expect(screen.queryByText(TEXT_DEBT.note)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();

    await act(async () => answer.resolvePromise(DEBT));

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
  });

  it.each([
    ['un error del servidor (500)', new ApiError(500, 'Fallo interno 8841'), TEXT_DEBT.failed],
    [
      'un rechazo del backend (400)',
      new ApiError(400, 'cards must be a number', 'VALIDATION_ERROR'),
      TEXT_DEBT.failed,
    ],
    ['falta de conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF48-G18 si la deuda falla por %s, solo su tarjeta lo dice y lo demás sigue',
    async (_case, error, message) => {
      debtMock.mockRejectedValue(error);

      await show();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(retryButton()).toBeOnTheScreen();
      expect(screen.queryByText(/Fallo interno|VALIDATION_ERROR|must be a number/)).toBeNull();
      expect(screen.queryByText(SHOWN.total)).toBeNull();
      expect(screen.getByText(TEXT_DEBT.title)).toBeOnTheScreen();
      expect(screen.getByText('Alimentación')).toBeOnTheScreen();
      expect(screen.getByText('Comparar meses')).toBeOnTheScreen();
    },
  );

  it('CA-RF48-G18 con un 401 su tarjeta no da aviso propio y las demás se ven', async () => {
    debtMock.mockRejectedValue(new ApiError(401, 'Sesión inválida', 'INVALID_SESSION'));

    await show();
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_DEBT.failed)).toBeNull();
    expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
  });

  it('CA-RF48-G18 «Reintentar deuda», aunque se toque dos veces, hace una sola consulta nueva y ninguna de las otras tarjetas', async () => {
    debtMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show();
    const retry = await screen.findByRole('button', { name: TEXT_DEBT.retry });
    const othersBefore = callsOfOthers();
    const second = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(second.promise);

    await fireEvent.press(retry);
    await fireEvent.press(retry);

    expect(debtMock).toHaveBeenCalledTimes(2);
    await act(async () => second.resolvePromise(DEBT));
    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(callsOfOthers()).toEqual(othersBefore);
  });

  it('CA-RF48-G18 si falla otra tarjeta, la deuda se sigue viendo y no cambia el «Reintentar» de la otra', async () => {
    period.mockRejectedValueOnce(new ApiError(500, 'x'));

    await show();

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Reintentar' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
  });

  it('CA-RF48-G19 al volver a la pantalla se pide otra vez, se siguen viendo las cifras anteriores y al llegar se reemplazan', async () => {
    await showWithDebt();
    const second = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(second.promise);

    await returnOnFocus();

    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();

    await act(async () => second.resolvePromise({ cards: 500000, loans: 250000, total: 750000 }));

    expect(await screen.findByText('$ 750.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 500.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 250.000')).toBeOnTheScreen();
    expect(screen.queryByText(SHOWN.total)).toBeNull();
  });

  it('CA-RF48-G20 con deuda 0 se ve «$ 0» en las tres cifras, no un estado vacío', async () => {
    debtMock.mockResolvedValue({ cards: 0, loans: 0, total: 0 });

    await show();

    expect(await screen.findByLabelText('Total, $ 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tarjetas, $ 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT.title)).toBeOnTheScreen();
    expect(screen.queryByText(/Sin deuda|No debes|no debt/i)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF48-G20 una cifra grande con decimales se ve redondeada, sin notación científica ni coma', async () => {
    debtMock.mockResolvedValue({ cards: 1234567890123.4, loans: 0.4, total: 1234567890123.8 });

    await show();

    expect(await screen.findByLabelText('Tarjetas, $ 1.234.567.890.123')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total, $ 1.234.567.890.124')).toBeOnTheScreen();
    expect(screen.getByLabelText('Préstamos, $ 0')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(/e\+|NaN|undefined/);
  });

  it.each([
    ['con cifras', () => debtMock.mockResolvedValue(DEBT)],
    ['con falla', () => debtMock.mockRejectedValue(new ApiError(500, 'Fallo interno 8841'))],
    ['sin conexión', () => debtMock.mockRejectedValue(new NetworkError())],
  ])('CA-RF48-G22 %s no se lee ningún nombre técnico en la tarjeta', async (_case, setUp) => {
    setUp();

    await show();
    await screen.findByText(TEXT_DEBT.title);
    await act(async () => {});

    const text = textOfScreen();
    expect(text).not.toMatch(TECHNICAL_DEBT);
    expect(text).not.toMatch(/Fallo interno|INTERNAL_ERROR/);
  });
});
