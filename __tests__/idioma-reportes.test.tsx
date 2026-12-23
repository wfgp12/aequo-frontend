import Reports from '@/app/reports';
import { NetworkError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { WITHOUT_CONTRIBUTIONS as INDICATORS, rangeAt } from './helpers/indicators-data';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK_EN, SPANISH_MARKS, useSeptemberClock } from './helpers/english';
import { button, textOfScreen } from './helpers/cards';
import { unknown } from './helpers/errors';

// Reportes en inglés (criteria/08-languages-part-2.md). Hoy es el 17 de septiembre de 2026; el backend se simula en
// el borde del adaptador y la librería de gráficas en el suyo.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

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
  const chart = (props: { data: { label: string }[] }) => (
    <View>
      {props.data.map((d, i) => (
        <Text key={i}>{d.label}</Text>
      ))}
    </View>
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
// El bloque "Indicadores del mes" (criteria/07-indicators.md) tiene su adaptador: aquí responde un mes cualquiera (el ejemplo B), sin
// cambiar nada de lo que esperan estas pruebas.
jest.mock('@/lib/api/indicators', () => ({
  getIndicators: jest.fn(),
  getIndicatorsRange: jest.fn(),
}));

const period = getPeriodReport as jest.Mock;
const byCategory = getCategoryReport as jest.Mock;
const trend = getTrendReport as jest.Mock;
const comparison = getComparisonReport as jest.Mock;
const ALL_MOCKS = [period, byCategory, trend, comparison];

// --- Lo que responde el backend. `systemKey` es el campo nuevo del contrato (D11); "Comida" llega sin él ---

const CATEGORIES = [
  { categoryId: 'c-food', name: 'Alimentación', systemKey: 'FOOD', total: 500000, percentage: 40 },
  { categoryId: 'u-pets', name: 'Mascotas', systemKey: null, total: 300000, percentage: 24 },
  { categoryId: 'c-old', name: 'Comida', total: 250000, percentage: 20 },
  { categoryId: null, name: 'Sin categoría', systemKey: null, total: 200000, percentage: 16 },
  // Propias que se llaman como una general
  { categoryId: 'u-salud', name: 'Salud', systemKey: null, total: 30000, percentage: 2 },
  { categoryId: 'u-hogar', name: 'Hogar', total: 20000, percentage: 2 },
];

const PERIOD = {
  from: '2026-09-01',
  to: '2026-09-30',
  income: 3400000,
  expenses: 1250000.4,
  cardPayments: 0,
  debtPayments: 0,
  borrowedMoney: 0,
  balance: 2149999.6,
};
const BY_CATEGORY = { from: '', to: '', total: 1250000, categories: CATEGORIES };
const TREND = {
  from: '2026-04',
  to: '2026-09',
  points: ['04', '05', '06', '07', '08', '09'].map((m) => ({
    period: `2026-${m}`,
    balance: 1000,
  })),
};
const COMPARISON = {
  balance: [{ period: '2026-08', balance: 1200000 }],
  'income-expenses': [{ period: '2026-08', income: 3000000, expenses: 1800000 }],
  category: [
    { period: '2026-08', total: 1250000, categories: CATEGORIES },
    { period: '2026-09', total: 0, categories: [] },
  ],
};
const answerComparison = async (type: keyof typeof COMPARISON) => ({
  type,
  from: null,
  to: null,
  periods: COMPARISON[type],
});

beforeEach(() => {
  useSeptemberClock();
  mockBack.mockClear();
  jest.mocked(getIndicators).mockReset().mockResolvedValue(INDICATORS);
  jest
    .mocked(getIndicatorsRange)
    .mockReset()
    .mockImplementation(async (from, to) => rangeAt(from, to));
  period.mockReset().mockResolvedValue(PERIOD);
  byCategory.mockReset().mockResolvedValue(BY_CATEGORY);
  trend.mockReset().mockResolvedValue(TREND);
  comparison.mockReset().mockImplementation(answerComparison);
});

afterEach(() => {
  jest.useRealTimers();
});

/** Las cuatro tarjetas cargadas (se espera por algo de cada una que no depende del idioma). */
async function show() {
  await render(<Reports />);
  await screen.findByText('Mascotas');
  await screen.findByText(/\$1\.200\.000/);
}
const tab = (name: string) => screen.getByRole('tab', { name });
const failEverything = (error: unknown) => ALL_MOCKS.forEach((m) => m.mockRejectedValue(error));

describe('Encabezado y periodo', () => {
  it('CA-RF47-47 muestra "Reports", las pestañas, el mes y las flechas en inglés', async () => {
    await show();

    expect(screen.getByText('Reports')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Month', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Range', selected: false })).toBeOnTheScreen();
    expect(screen.getByText('Month')).toBeOnTheScreen();
    expect(screen.getByText('Range')).toBeOnTheScreen();
    expect(screen.getByText('September 2026')).toBeOnTheScreen();
    expect(button('Previous month')).toBeOnTheScreen();
    expect(button('Next month')).toBeOnTheScreen();
  });

  // CA-RF47-45 (el botón de volver se anuncia «Back» y regresa) ya no aplica a Reportes: la pantalla no trae flecha de
  // volver ni en móvil (barra inferior) ni en escritorio (barra lateral), criteria/03-navegacion.md CA-RNF05-40. Que
  // la flecha se anuncia «Back» y regresa se sigue probando en las pantallas que la conservan (idioma-perfil,
  // idioma-tarjetas, idioma-ahorro...).

  it('CA-RF47-47 sin una de las fechas pide elegir las dos', async () => {
    await show();
    await fireEvent.press(tab('Range'));

    await fireEvent.press(screen.getByLabelText('From: Sep 1, 2026'));
    await fireEvent.press(screen.getByText('Clear this date'));

    expect(screen.getByText('Choose both dates to see your report.')).toBeOnTheScreen();
  });

  it('CA-RF47-47 con "From" posterior a "To" lo explica en inglés', async () => {
    await show();
    await fireEvent.press(tab('Range'));
    await fireEvent.press(screen.getByLabelText('From: Sep 1, 2026'));
    await fireEvent.press(screen.getByLabelText('Thursday, September 10, 2026'));

    await fireEvent.press(screen.getByLabelText('To: Sep 17, 2026'));
    await fireEvent.press(screen.getByLabelText('Saturday, September 5, 2026'));

    expect(screen.getByText("The From date can't be after the To date.")).toBeOnTheScreen();
  });
});

describe('Ingresos frente a egresos', () => {
  it('CA-RF47-48 título, etiquetas de las barras y descripción de la gráfica en inglés', async () => {
    await show();

    expect(screen.getByText('Income vs expenses')).toBeOnTheScreen();
    expect(screen.getByText('Income')).toBeOnTheScreen();
    expect(screen.getByText('Expenses')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Income of $3.400.000 and expenses of $1.250.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-48 sin movimientos lo dice en inglés', async () => {
    period.mockResolvedValue({ ...PERIOD, income: 0, expenses: 0 });
    await show();

    expect(screen.getByText('No transactions in this period.')).toBeOnTheScreen();
  });
});

describe('Egresos por categoría', () => {
  it('CA-RF47-49 traduce las generales, deja las propias y nombra "No category", también en cada fila accesible', async () => {
    await show();

    expect(screen.getByText('Expenses by category')).toBeOnTheScreen();
    expect(screen.getByText('Food')).toBeOnTheScreen();
    expect(screen.getByText('No category')).toBeOnTheScreen();
    expect(screen.getByLabelText('Food, $500.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Mascotas, $300.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('No category, $200.000')).toBeOnTheScreen();
    expect(screen.queryByText('Alimentación')).toBeNull();
    expect(screen.queryByText('Sin categoría')).toBeNull();
  });

  it('CA-RF47-49 si una categoría llega sin systemKey se ve el nombre del backend', async () => {
    await show();

    expect(screen.getByLabelText('Comida, $250.000')).toBeOnTheScreen();
    expect(screen.getByText('Expenses by category')).toBeOnTheScreen();
  });

  it('CA-RF47-49 una categoría propia con el nombre de una general se ve tal cual', async () => {
    await show();

    expect(screen.getByText('Salud')).toBeOnTheScreen();
    expect(screen.getByText('Hogar')).toBeOnTheScreen();
    expect(screen.getByLabelText('Salud, $30.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hogar, $20.000')).toBeOnTheScreen();
    expect(screen.queryByText('Health')).toBeNull();
    expect(screen.queryByText('Home')).toBeNull();
  });

  it('CA-RF47-49 sin egresos lo dice en inglés', async () => {
    byCategory.mockResolvedValue({ ...BY_CATEGORY, total: 0, categories: [] });
    await render(<Reports />);

    expect(await screen.findByText('No expenses in this period.')).toBeOnTheScreen();
  });
});

describe('Evolución del balance', () => {
  it('CA-RF47-50 título, subtítulo, meses del eje y descripción en inglés', async () => {
    await show();

    expect(screen.getByText('Balance trend')).toBeOnTheScreen();
    // La tarjeta de comparación repite el subtítulo
    expect(screen.getAllByText('Last 6 months up to September')).toHaveLength(2);
    for (const month of ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']) {
      expect(screen.getByText(month)).toBeOnTheScreen();
    }
    expect(screen.getByLabelText('Balance trend from April to September')).toBeOnTheScreen();
  });

  it('CA-RF47-50 si cruza de año nombra los dos años', async () => {
    await show();

    for (let i = 0; i < 6; i++) await fireEvent.press(button('Previous month'));

    expect(
      await screen.findByLabelText('Balance trend from October 2025 to March 2026'),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-50 sin movimientos lo dice en inglés', async () => {
    trend.mockResolvedValue({ from: null, to: null, points: [] });
    await show();

    expect(screen.getByText('No transactions in these months.')).toBeOnTheScreen();
  });
});

describe('Comparar meses', () => {
  it('CA-RF47-51 título, pestañas y la fila del balance, visible y accesible', async () => {
    await show();

    expect(screen.getByText('Compare months')).toBeOnTheScreen();
    expect(screen.getByLabelText('Comparison type')).toBeOnTheScreen();
    for (const name of ['Balance', 'Income and expenses', 'By category']) {
      expect(tab(name)).toBeOnTheScreen();
      expect(screen.getByText(name)).toBeOnTheScreen();
    }
    expect(screen.getByLabelText('August 2026, balance $1.200.000')).toBeOnTheScreen();
  });

  it('CA-RF47-51 la comparación de ingresos y egresos, en inglés', async () => {
    await show();

    await fireEvent.press(tab('Income and expenses'));

    expect(
      await screen.findByLabelText('August 2026, income $3.000.000, expenses $1.800.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-51 un mes por categoría: total, categorías traducidas y mes sin gastos', async () => {
    await show();
    await fireEvent.press(tab('By category'));

    await fireEvent.press(await screen.findByLabelText('August 2026, total $1.250.000'));
    await fireEvent.press(button('September 2026, total $0'));

    // Cada categoría está dos veces: en la tarjeta de egresos y en el mes abierto
    expect(screen.getAllByLabelText('Food, $500.000')).toHaveLength(2);
    expect(screen.getAllByLabelText('Mascotas, $300.000')).toHaveLength(2);
    expect(screen.getAllByLabelText('No category, $200.000')).toHaveLength(2);
    expect(screen.getByText('No expenses this month.')).toBeOnTheScreen();
  });

  it('CA-RF47-51 en un mes abierto, una categoría sin systemKey se ve con el nombre del backend', async () => {
    await show();
    await fireEvent.press(tab('By category'));

    await fireEvent.press(await screen.findByLabelText('August 2026, total $1.250.000'));

    expect(screen.getAllByLabelText('Comida, $250.000')).toHaveLength(2);
  });

  it('CA-RF47-51 en un mes abierto, una categoría propia con nombre de general se ve tal cual', async () => {
    await show();
    await fireEvent.press(tab('By category'));

    await fireEvent.press(await screen.findByLabelText('August 2026, total $1.250.000'));

    // Cada una está dos veces: en la tarjeta de egresos y en el mes abierto
    expect(screen.getAllByText('Salud')).toHaveLength(2);
    expect(screen.getAllByText('Hogar')).toHaveLength(2);
    expect(screen.getAllByLabelText('Salud, $30.000')).toHaveLength(2);
    expect(screen.getAllByLabelText('Hogar, $20.000')).toHaveLength(2);
    expect(screen.queryByText('Health')).toBeNull();
    expect(screen.queryByText('Home')).toBeNull();
  });

  it('CA-RF47-51 sin meses con movimientos lo dice en inglés', async () => {
    comparison.mockResolvedValue({ type: 'balance', from: null, to: null, periods: [] });
    await render(<Reports />);

    expect(await screen.findByText('No transactions in these months.')).toBeOnTheScreen();
  });
});

describe('Carga y fallos', () => {
  it('CA-RF47-48 / 49 / 50 / 51 los cuatro indicadores de carga se anuncian en inglés', async () => {
    ALL_MOCKS.forEach((m) => m.mockReturnValue(new Promise(() => {})));
    await render(<Reports />);

    for (const label of [
      'Loading income and expenses',
      'Loading expenses by category',
      'Loading balance trend',
      'Loading month comparison',
    ]) {
      expect(screen.getByLabelText(label)).toBeOnTheScreen();
    }
  });

  it.each([
    [
      'ingresos y egresos',
      period,
      "We couldn't load your income and expenses. Please try again in a few minutes.",
    ],
    [
      'egresos por categoría',
      byCategory,
      "We couldn't load your expenses by category. Please try again in a few minutes.",
    ],
    [
      'evolución del balance',
      trend,
      "We couldn't load your balance trend. Please try again in a few minutes.",
    ],
    [
      'comparación',
      comparison,
      "We couldn't load the month comparison. Please try again in a few minutes.",
    ],
  ])(
    'CA-RF47-52 el fallo de %s se explica en inglés y "Try again" lo vuelve a pedir',
    async (_card, mock, notice) => {
      mock.mockRejectedValue(unknown());
      await render(<Reports />);
      expect(await screen.findByText(notice)).toBeOnTheScreen();

      await fireEvent.press(button('Try again'));

      expect(mock).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF47-45 sin conexión las cuatro tarjetas muestran el mensaje de red en inglés', async () => {
    failEverything(new NetworkError());
    await render(<Reports />);

    expect(await screen.findAllByText(NETWORK_EN)).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Try again' })).toHaveLength(4);
    expect(textOfScreen()).not.toMatch(SPANISH_MARKS);
  });
});
