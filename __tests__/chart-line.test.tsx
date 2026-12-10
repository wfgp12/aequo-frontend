import { ChartLine } from '@/components/charts/chart-line';
import { render, screen } from '@testing-library/react-native';

// La librería de gráficas se simula en el borde del módulo: se verifica lo que el componente le entrega.
const mockLineChart = jest.fn((_props: any) => null);
let mockMode: 'light' | 'dark' = 'light';
let mockWidthScreen = 360;

jest.mock('react-native-gifted-charts', () => ({
  LineChart: (props: any) => mockLineChart(props),
}));
jest.mock('nativewind', () => ({
  ...jest.requireActual('nativewind'),
  useColorScheme: () => ({ colorScheme: mockMode }),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidthScreen, height: 800, scale: 1, fontScale: 1 }),
}));

const DESCRIPTION = 'Egresos por mes, de enero a junio';
const MONTHS = [
  { label: 'Ene', value: 1200000 },
  { label: 'Feb', value: 950000 },
  { label: 'Mar', value: 1800000 },
];

const props = () => mockLineChart.mock.calls[mockLineChart.mock.calls.length - 1][0];

async function show(data = MONTHS) {
  await render(<ChartLine data={data} description={DESCRIPTION} />);
}

beforeEach(() => {
  mockLineChart.mockClear();
  mockMode = 'light';
  mockWidthScreen = 360;
});

describe('GraficaLinea', () => {
  it('CA-RF19-01 se anuncia como imagen con su descripción', async () => {
    await show();
    expect(screen.getByRole('image', { name: DESCRIPTION })).toBeOnTheScreen();
  });

  it('CA-RF19-02 entrega un punto por dato, en orden, con su etiqueta y su valor', async () => {
    await show();
    expect(props().data).toEqual([
      expect.objectContaining({ label: 'Ene', value: 1200000 }),
      expect.objectContaining({ label: 'Feb', value: 950000 }),
      expect.objectContaining({ label: 'Mar', value: 1800000 }),
    ]);
  });

  it('CA-RF19-03 escribe el eje vertical en pesos con puntos y sin decimales', async () => {
    await show();
    expect(props().formatYLabel(2100000)).toBe('$2.100.000');
    expect(props().formatYLabel('2100000')).toBe('$2.100.000');
    expect(props().formatYLabel(1234.6)).toBe('$1.235');
  });

  it('CA-RF19-04 cabe en una pantalla de celular y no pasa de 640 px en escritorio', async () => {
    mockWidthScreen = 360;
    await show();
    expect(props().width + props().yAxisLabelWidth).toBe(360 - 48);

    mockWidthScreen = 1280;
    await show();
    expect(props().width + props().yAxisLabelWidth).toBe(640);
  });

  it('CA-RF19-05 usa los colores del modo claro y del oscuro', async () => {
    await show();
    expect(props().color).toBe('#FFD300');
    expect(props().dataPointsColor).toBe('#FFD300');
    expect(props().xAxisLabelTextStyle.color).toBe('#757B81');
    expect(props().yAxisTextStyle.color).toBe('#757B81');
    expect(props().rulesColor).toBe('#E3E4E6');

    mockMode = 'dark';
    await show();
    expect(props().color).toBe('#FFD300');
    expect(props().dataPointsColor).toBe('#FFD300');
    expect(props().xAxisLabelTextStyle.color).toBe('#A6A9AE');
    expect(props().yAxisTextStyle.color).toBe('#A6A9AE');
    expect(props().rulesColor).toBe('#262B32');
  });

  it('CA-RF19-06 con un solo punto lo muestra con su etiqueta y su valor', async () => {
    await show([{ label: 'Ene', value: 1200000 }]);
    expect(props().data).toEqual([expect.objectContaining({ label: 'Ene', value: 1200000 })]);
    expect(screen.getByRole('image', { name: DESCRIPTION })).toBeOnTheScreen();
  });

  it('CA-RF19-07 con todos los valores en cero muestra etiquetas y $0 sin NaN', async () => {
    await show([
      { label: 'Ene', value: 0 },
      { label: 'Feb', value: 0 },
    ]);
    expect(props().data.map((d: any) => d.label)).toEqual(['Ene', 'Feb']);
    expect(props().formatYLabel(0)).toBe('$0');
    expect(props().formatYLabel('0')).toBe('$0');
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF19-08 sin datos no se rompe y conserva la etiqueta de accesibilidad', async () => {
    await show([]);
    expect(screen.getByRole('image', { name: DESCRIPTION })).toBeOnTheScreen();
    expect(props().data).toEqual([]);
    const numbers = Object.values(props()).filter((v) => typeof v === 'number') as number[];
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });
});
