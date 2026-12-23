import Reports from '@/app/reports';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import { ApiError } from '@/lib/api/client';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { WITHOUT_CONTRIBUTIONS as INDICATORS, rangeAt } from './helpers/indicators-data';
import { inOrder } from './helpers/recurring';

// Escritorio de «Reportes»: cabecera con título, pestañas y mes, y las tarjetas en su orden de escritorio
// (criteria/03-reportes-escritorio.md, CA-RNF05-127 a 134, issue #122). El backend se simula en el borde de los
// adaptadores y la librería de gráficas en el suyo, como en reports-screen.test.tsx; el ancho de la ventana se
// cambia con `Dimensions` (aquí NO se simula `useWindowDimensions`). Hoy es el 17 de septiembre de 2026. No se
// prueban medidas ni colores: solo el orden en que aparecen las cosas.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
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

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const period = jest.mocked(getPeriodReport);
const categories = jest.mocked(getCategoryReport);
const trend = jest.mocked(getTrendReport);
const comparison = jest.mocked(getComparisonReport);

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

const TEXT = {
  period: 'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.',
  loading: [
    'Cargando ingresos y egresos',
    'Cargando egresos por categoría',
    'Cargando evolución del balance',
    'Cargando comparación de meses',
  ],
  missingDates: 'Elige las dos fechas para ver tu reporte.',
};
const TITLES = [
  'Indicadores del mes',
  'Ingresos vs egresos',
  'Evolución del balance',
  'Egresos por categoría',
  'Comparar meses',
];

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

async function show() {
  await render(<Reports />);
  await screen.findByText('Comparar meses');
  await screen.findByLabelText(/^Agosto 2026, balance/);
}

beforeEach(() => {
  setWidth(DESKTOP);
  jest.useFakeTimers({ now: new Date(2026, 8, 17, 12), doNotFake: [...NO_FAKE] });
  jest.mocked(getIndicators).mockReset().mockResolvedValue(INDICATORS);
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

describe('Reportes en escritorio: la pantalla', () => {
  it('CA-RNF05-127 en «Mes» la cabecera trae el título, las pestañas y el mes, y las tarjetas van en el orden de escritorio', async () => {
    await show();

    const expected = ['Reportes', 'Mes', 'Rango', 'Septiembre 2026', ...TITLES];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getAllByText('Reportes')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();
  });

  // CAMBIA con el paquete #123 (criteria/07-indicators-rango.md): antes «Rango» no traía indicadores; ahora trae
  // «Indicadores del periodo», primero, con los indicadores del rango elegido.
  it('CA-RNF05-128 en «Rango» la cabecera trae el título y las pestañas, los filtros de fechas van debajo y los indicadores del periodo van primero', async () => {
    await show();

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await screen.findByLabelText(/^Hasta: /);

    const header = ['Reportes', 'Mes', 'Rango', 'Desde', 'Hasta'];
    expect(inOrder(header)).toEqual(header);
    expect(screen.getByLabelText('Desde: 01/09/2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hasta: 17/09/2026')).toBeOnTheScreen();
    expect(screen.queryByText('Indicadores del mes')).toBeNull();
    expect(await screen.findByText('Indicadores del periodo')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mes siguiente' })).toBeNull();
    const panels = [
      'Indicadores del periodo',
      'Ingresos vs egresos',
      'Evolución del balance',
      'Egresos por categoría',
    ];
    expect(inOrder([...header, ...panels, 'Comparar meses'])).toEqual([
      ...header,
      ...panels,
      'Comparar meses',
    ]);
  });

  it('CA-RNF05-129 cada tarjeta carga por separado, con su propio indicador', async () => {
    const never = () => new Promise<never>(() => {});
    period.mockImplementation(never);
    categories.mockImplementation(never);
    trend.mockImplementation(never);
    comparison.mockImplementation(never);
    await render(<Reports />);

    expect(screen.getByText('Reportes')).toBeOnTheScreen();
    for (const label of TEXT.loading) expect(screen.getByLabelText(label)).toBeOnTheScreen();
  });

  it('CA-RNF05-130 si una tarjeta falla, las demás se ven y su «Reintentar» pide solo esa', async () => {
    period.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<Reports />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.period);
    expect(await screen.findByText('Comparar meses')).toBeOnTheScreen();
    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Reintentar' })).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('image', {
        name: 'Ingresos de $3.400.000 y egresos de $2.150.000',
      }),
    ).toBeOnTheScreen();
    expect(period).toHaveBeenCalledTimes(2);
    expect(categories).toHaveBeenCalledTimes(1);
    expect(trend).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-131 el aviso de las fechas reemplaza las tarjetas, y las pestañas siguen a la vista', async () => {
    await show();
    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await fireEvent.press(await screen.findByLabelText('Hasta: 17/09/2026'));
    await fireEvent.press(screen.getByText('Quitar esta fecha'));

    expect(await screen.findByText(TEXT.missingDates)).toBeOnTheScreen();
    expect(screen.queryByText('Ingresos vs egresos')).toBeNull();
    expect(screen.queryByText('Comparar meses')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Mes' })).toBeOnTheScreen();
  });

  it('CA-RNF05-132 cambiar de mes en la cabecera pide ese mes y cambiar de pestaña conserva lo elegido', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    await act(async () => {});
    expect(period).toHaveBeenLastCalledWith({ month: '2026-08' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Mes' }));

    await act(async () => {});
    expect(period).toHaveBeenLastCalledWith({ month: '2026-08' });
    expect(screen.getByText('Indicadores del mes')).toBeOnTheScreen();
  });
});

describe('Reportes en móvil: no cambia', () => {
  it('CA-RNF05-133 en móvil las tarjetas siguen en su orden de hoy', async () => {
    setWidth(MOBILE);
    await show();

    const expected = [
      'Reportes',
      'Mes',
      'Rango',
      'Septiembre 2026',
      'Indicadores del mes',
      'Ingresos vs egresos',
      'Egresos por categoría',
      'Evolución del balance',
      'Comparar meses',
    ];
    expect(inOrder(expected)).toEqual(expected);
  });

  // CAMBIA con el paquete #123 (criteria/07-indicators-rango.md): en «Rango» ya hay indicadores, antes de «Ingresos vs egresos».
  it('CA-RNF05-134 en móvil «Rango» trae los indicadores del periodo y los filtros bajo las pestañas', async () => {
    setWidth(MOBILE);
    await show();

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await screen.findByLabelText('Hasta: 17/09/2026');

    const expected = [
      'Reportes',
      'Mes',
      'Rango',
      'Desde',
      'Hasta',
      'Indicadores del periodo',
      'Ingresos vs egresos',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.queryByText('Indicadores del mes')).toBeNull();
  });
});
