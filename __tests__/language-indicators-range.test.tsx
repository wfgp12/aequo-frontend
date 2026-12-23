import Reports from '@/app/reports';
import { ApiError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SPANISH_MARKS } from './helpers/english';
import { pending, textsInOrder } from './helpers/cards';
import {
  emptyRange,
  rangeAt,
  textsOfBlock,
  WITHOUT_CONTRIBUTIONS,
  type RangeBody,
} from './helpers/indicators-data';

// Los indicadores del rango en inglés (criteria/07-indicators-rango.md, CA-RF43-F44, paquete #123). El dispositivo
// está en inglés y el backend se simula en el borde de los adaptadores. Hoy es el 18 de diciembre de 2026.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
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

const range = jest.mocked(getIndicatorsRange);
const FROM = '2026-12-01';
const TO = '2026-12-18';

const SPANISH_EXACT = [
  'Indicadores del periodo',
  'Indicadores del mes',
  'Te quedó en el periodo',
  'Te quedó este mes',
  'Lo que salió',
  'Ingreso propio',
  'Reintentar',
  'Cargando tus indicadores',
];

/** Ningún texto del bloque con letras o signos del español, ni uno que sea justo un texto de la lista. */
function noSpanishInPanel() {
  expect(textsInOrder().filter((text) => SPANISH_EXACT.includes(text.trim()))).toEqual([]);
  expect(textsInOrder().filter((text) => /indicadores|periodo|te quedó/i.test(text))).toEqual([]);
  expect(textsInOrder().filter((text) => SPANISH_MARKS.test(text))).toEqual([]);
}

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 18, 12),
    doNotFake: [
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
    ],
  });
  jest.mocked(getIndicators).mockReset().mockResolvedValue(WITHOUT_CONTRIBUTIONS);
  range.mockReset().mockImplementation(async (from, to) => rangeAt(from, to));
  jest.mocked(getPeriodReport).mockReset().mockResolvedValue({
    from: '',
    to: '',
    income: 0,
    expenses: 0,
    cardPayments: 0,
    debtPayments: 0,
    borrowedMoney: 0,
    balance: 0,
  });
  jest
    .mocked(getCategoryReport)
    .mockReset()
    .mockResolvedValue({ from: '', to: '', total: 0, categories: [] });
  jest.mocked(getTrendReport).mockReset().mockResolvedValue({ from: null, to: null, points: [] });
  jest
    .mocked(getComparisonReport)
    .mockReset()
    .mockImplementation(async (type) => ({ type, from: null, to: null, periods: [] }) as never);
});
afterEach(() => jest.useRealTimers());

async function showRange(data?: RangeBody) {
  if (data) range.mockResolvedValue(data);
  await render(<Reports />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Range' }));
  await act(async () => {});
}

const row = (label: string, value: string) =>
  expect(screen.getByLabelText(`${label}, ${value}`)).toBeOnTheScreen();

describe('Indicadores del rango en inglés', () => {
  it('CA-RF43-F44 el título del periodo y las filas salen en inglés, con «Left this period»', async () => {
    await showRange(
      rangeAt(FROM, TO, {
        deductedContributions: 255660,
        netOwnIncome: 2744340,
        borrowedMoney: 1000000,
      }),
    );

    expect(screen.getByText("This period's indicators")).toBeOnTheScreen();
    expect(screen.queryByText("This month's indicators")).toBeNull();
    row('Own income', '$ 3.000.000');
    row('Money out', '$ 2.550.000');
    row('Left this period', '$ 450.000');
    row('Spent of your income', '85%');
    row('Saved of your income', '15%');
    row('Money received', '$ 1.000.000');
    expect(screen.queryByLabelText(/^Left this month,/)).toBeNull();
    expect(screen.queryByText('Left this month')).toBeNull();
    expect(
      screen.getByText('Includes what you paid on cards and toward your debts.'),
    ).toBeOnTheScreen();
  });

  it('CA-RF43-F44 sin ingreso en el periodo y gastando de más las frases salen en inglés y hablan del periodo', async () => {
    await showRange(
      rangeAt(FROM, TO, { expenses: 4000000, savings: -1000000, committedPercentage: 133.333 }),
    );

    expect(screen.getByText('This period you spent more than you earned.')).toBeOnTheScreen();
    expect(screen.queryByText('This month you spent more than you earned.')).toBeNull();
    await screen.unmount();

    await showRange(
      rangeAt(FROM, TO, {
        ownIncome: 0,
        netOwnIncome: 0,
        expenses: 500000,
        savings: -500000,
        committedPercentage: null,
        savedPercentage: null,
      }),
    );
    expect(
      screen.getByText("With no income this period, we can't calculate the percentages."),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText("With no income this month, we can't calculate the percentages."),
    ).toBeNull();
  });

  it('CA-RF43-F44 el estado de carga, el vacío y el aviso de fallo salen en inglés', async () => {
    range.mockReturnValueOnce(pending<RangeBody>().promise);
    await render(<Reports />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Range' }));
    expect(screen.getByText("This period's indicators")).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your indicators')).toBeOnTheScreen();
    await screen.unmount();

    range.mockResolvedValue(emptyRange(FROM, TO));
    await showRange();
    expect(
      textsOfBlock(textsInOrder(), "This period's indicators", 'Income vs expenses'),
    ).toContain('No transactions in this period.');
    await screen.unmount();

    range.mockRejectedValue(new ApiError(500, 'Error interno del servidor', 'INTERNAL_ERROR'));
    await showRange();
    expect(await screen.findByText('Try again')).toBeOnTheScreen();
    expect(screen.queryByText(/Error interno|INTERNAL_ERROR/)).toBeNull();
  });

  it('CA-RF43-F44 el bloque del rango no deja textos en español', async () => {
    await showRange(rangeAt(FROM, TO, { deductedContributions: 255660, borrowedMoney: 1000000 }));

    expect(screen.getByText("This period's indicators")).toBeOnTheScreen();
    noSpanishInPanel();
  });
});
