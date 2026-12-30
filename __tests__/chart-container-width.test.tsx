import { ChartBars } from '@/components/charts/chart-bars';
import { ChartLine } from '@/components/charts/chart-line';
import { act, render, screen } from '@testing-library/react-native';

// Las gráficas dentro de su tarjeta (criteria/18-qa-findings.md, CA-RF17-39, CA-RF17-40 y CA-RF19-43, issue #160).
// Jest no dibuja: se simula la librería en su borde y la medida del contenedor con su evento de disposición.
const mockChart = jest.fn((_props: any) => null);

jest.mock('react-native-gifted-charts', () => ({
  BarChart: (props: any) => mockChart(props),
  LineChart: (props: any) => mockChart(props),
}));
jest.mock('nativewind', () => ({
  ...jest.requireActual('nativewind'),
  useColorScheme: () => ({ colorScheme: 'light' }),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 800, scale: 1, fontScale: 1 }),
}));

const DATA = [
  { label: 'Ingresos', value: 356801 },
  { label: 'Egresos', value: 213400 },
];

const props = () => mockChart.mock.calls[mockChart.mock.calls.length - 1][0];

/** El navegador avisa cuánto mide el contenedor de la gráfica. */
async function measure(width: number) {
  const measured = screen.container.queryAll((node) => typeof node.props.onLayout === 'function');
  expect(measured.length).toBeGreaterThan(0);
  await act(async () => {
    measured.forEach((node) =>
      node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width, height: 240 } } }),
    );
  });
}

const fits = (width: number) => {
  const total = props().width + props().yAxisLabelWidth;
  expect(total).toBeLessThanOrEqual(width);
  expect(total).toBeGreaterThanOrEqual(width - 48);
};

beforeEach(() => mockChart.mockClear());

describe.each([
  ['CA-RF17-39', 'barras', ChartBars],
  ['CA-RF19-43', 'línea', ChartLine],
] as const)('Gráfica de %s', (id, name, Chart) => {
  it.each([440, 286])(
    `${id} la gráfica de ${name} cabe en una tarjeta que deja %s px, aunque la ventana sea más ancha`,
    async (width) => {
      await render(<Chart data={DATA} description="Gráfica" />);

      await measure(width);

      fits(width);
    },
  );

  it(`${id} si la tarjeta cambia de ancho, la gráfica de ${name} se ajusta`, async () => {
    await render(<Chart data={DATA} description="Gráfica" />);
    await measure(300);

    await measure(500);

    fits(500);
  });
});

describe('Gráfica de barras: valor de la barra más alta', () => {
  it('CA-RF17-40 queda al menos 20 px libres sobre la barra más alta para su valor', async () => {
    await render(<ChartBars data={DATA} description="Gráfica" />);

    const { height = 200, maxValue, overflowTop = 0 } = props();
    const top = Math.max(...DATA.map((d) => d.value));
    const free = overflowTop + (maxValue ? height * (1 - top / maxValue) : 0);

    expect(free).toBeGreaterThanOrEqual(20);
  });
});
