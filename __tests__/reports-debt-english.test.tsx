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
import { act, render, screen } from '@testing-library/react-native';
import { DEBT, SHOWN, TEXT_DEBT, TEXT_DEBT_EN } from './helpers/debt-summary';
import { pending } from './helpers/cards';
import { WITHOUT_CONTRIBUTIONS as INDICATORS, rangeAt } from './helpers/indicators-data';

// La deuda total de Reportes en inglés (criteria/11-deuda-inicio-reportes.md, CA-RF48-G21): el dispositivo está en
// inglés y el backend se simula en el borde de los adaptadores. Solo se miran los textos de la tarjeta de deuda.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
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
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: jest.fn() }));

const debtMock = jest.mocked(getDebtSummary);
const NETWORK_EN = "We can't reach the server. Check your internet connection and try again.";

const SPANISH = [
  TEXT_DEBT.title,
  TEXT_DEBT.asOfToday,
  TEXT_DEBT.note,
  TEXT_DEBT.loading,
  TEXT_DEBT.failed,
  TEXT_DEBT.retry,
];

beforeEach(() => {
  debtMock.mockReset().mockResolvedValue(DEBT);
  jest.mocked(getIndicators).mockReset().mockResolvedValue(INDICATORS);
  jest
    .mocked(getIndicatorsRange)
    .mockReset()
    .mockImplementation(async (from, to) => rangeAt(from, to));
  jest.mocked(getPeriodReport).mockReset().mockResolvedValue({
    from: '',
    to: '',
    income: 3400000,
    expenses: 2150000,
    cardPayments: 0,
    debtPayments: 0,
    borrowedMoney: 0,
    balance: 1250000,
  });
  jest
    .mocked(getCategoryReport)
    .mockReset()
    .mockResolvedValue({ from: '', to: '', total: 0, categories: [] });
  jest.mocked(getTrendReport).mockReset().mockResolvedValue({ from: null, to: null, points: [] });
  jest
    .mocked(getComparisonReport)
    .mockReset()
    .mockResolvedValue({ type: 'balance', from: null, to: null, periods: [] });
});

const noSpanish = () =>
  SPANISH.forEach((text) => {
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByLabelText(text)).toBeNull();
  });

describe('Reportes, deuda total en inglés', () => {
  it('CA-RF48-G21 la tarjeta con cifras sale en inglés', async () => {
    await render(<Reports />);

    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: TEXT_DEBT_EN.title })).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT_EN.asOfToday)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT_EN.note)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Cards, ${SHOWN.cards}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Loans, ${SHOWN.loans}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Total, ${SHOWN.total}`)).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF48-G21 el indicador de carga sale en inglés', async () => {
    debtMock.mockReturnValue(pending<DebtSummary>().promise);
    await render(<Reports />);

    expect(await screen.findByLabelText(TEXT_DEBT_EN.loading)).toBeOnTheScreen();
    noSpanish();
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'x'), TEXT_DEBT_EN.failed],
    ['falta de conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF48-G21 el aviso por %s y «Retry debt» salen en inglés',
    async (_case, error, message) => {
      debtMock.mockRejectedValue(error);
      await render(<Reports />);
      await act(async () => {});

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: TEXT_DEBT_EN.retry })).toBeOnTheScreen();
      noSpanish();
    },
  );
});
