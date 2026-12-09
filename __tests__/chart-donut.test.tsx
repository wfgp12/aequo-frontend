import { ChartDonut } from '@/components/charts/chart-donut';
import { render, screen } from '@testing-library/react-native';

// La librería de gráficas se simula en el borde del módulo. El mock dibuja el texto del centro,
// igual que lo haría la librería, para poder verificar lo que ve la persona.
const mockPieChart = jest.fn((_props: any) => null);
let mockMode: 'light' | 'dark' = 'light';

jest.mock('react-native-gifted-charts', () => ({
  PieChart: (props: any) => {
    mockPieChart(props);
    return props.centerLabelComponent ? props.centerLabelComponent() : null;
  },
}));
jest.mock('nativewind', () => ({
  ...jest.requireActual('nativewind'),
  useColorScheme: () => ({ colorScheme: mockMode }),
}));

const DESCRIPTION = 'Egresos por categoría del mes';
const CATEGORIES = [
  { label: 'Comida', value: 650000 },
  { label: 'Transporte', value: 320000 },
  { label: 'Arriendo', value: 1200000 },
  { label: 'Otros', value: 180000 },
];

const props = () => mockPieChart.mock.calls[mockPieChart.mock.calls.length - 1][0];

async function show(data = CATEGORIES, center?: string) {
  await render(<ChartDonut data={data} description={DESCRIPTION} center={center} />);
}

/** Colores de fondo de los elementos dibujados por el componente (los puntos de la leyenda), en orden. */
function colorsOfThePoints(): string[] {
  const colors: string[] = [];
  const goThrough = (node: any) => {
    if (!node || typeof node === 'string') return;
    if (Array.isArray(node)) return node.forEach(goThrough);
    const style = ([] as any[]).concat(node.props?.style ?? []).flat(Infinity);
    const background = style.find((e) => e && e.backgroundColor)?.backgroundColor;
    if (background) colors.push(background);
    goThrough(node.children);
  };
  goThrough(screen.toJSON());
  return colors;
}

const colorsOfTheSegments = () => props().data.map((d: any) => d.color);

beforeEach(() => {
  mockPieChart.mockClear();
  mockMode = 'light';
});

describe('GraficaDona', () => {
  it('CA-RF18-01 se anuncia con su descripción', async () => {
    await show();
    expect(screen.getByLabelText(DESCRIPTION)).toBeOnTheScreen();
  });

  it('CA-RF18-02 la leyenda repite cada etiqueta con su valor en pesos, en orden', async () => {
    await show();
    const texts = screen
      .getAllByText(/^(Comida|Transporte|Arriendo|Otros|\$[\d.]+)$/)
      .map((t) => t.props.children);
    expect(texts).toEqual([
      'Comida',
      '$650.000',
      'Transporte',
      '$320.000',
      'Arriendo',
      '$1.200.000',
      'Otros',
      '$180.000',
    ]);
  });

  it('CA-RF18-03 entrega un segmento por punto, con el valor sin cambiar y como dona', async () => {
    await show();
    expect(props().data.map((d: any) => d.value)).toEqual([650000, 320000, 1200000, 180000]);
    expect(props().donut).toBe(true);
    expect(props().innerRadius).toBeGreaterThan(0);
  });

  it('CA-RF18-04 muestra en el centro el texto recibido tal como se pasó', async () => {
    await show(CATEGORIES, '$2.350.000');
    expect(screen.getByText('$2.350.000')).toBeOnTheScreen();
  });

  it('CA-RF18-04 sin centro el centro queda vacío y no aparece undefined', async () => {
    await show();
    expect(screen.queryByText(/undefined|null/)).toBeNull();
  });

  it('CA-RF18-05 el color de cada segmento coincide con el de su fila de la leyenda', async () => {
    await show(CATEGORIES.slice(0, 3));
    expect(colorsOfThePoints()).toEqual(colorsOfTheSegments());
    expect(colorsOfTheSegments()).toHaveLength(3);
  });

  it('CA-RF18-06 la paleta se repite a partir del cuarto segmento', async () => {
    const seven = Array.from({ length: 7 }, (_, i) => ({ label: `Cat ${i + 1}`, value: 100 }));
    await show(seven);
    const c = colorsOfTheSegments();
    expect(c).toHaveLength(7);
    expect(c[3]).toBe(c[0]);
    expect(c[4]).toBe(c[1]);
    expect(c[5]).toBe(c[2]);
    expect(c[6]).toBe(c[0]);
    expect(colorsOfThePoints()).toEqual(c);
  });

  it('CA-RF18-07 los colores cambian con el modo claro y el oscuro', async () => {
    await show(CATEGORIES.slice(0, 3));
    expect(colorsOfTheSegments()).toEqual(['#FFD300', '#262B32', '#757B81']);
    expect(props().innerCircleColor).toBe('#FFFFFF');

    mockMode = 'dark';
    await show(CATEGORIES.slice(0, 3));
    expect(colorsOfTheSegments()).toEqual(['#FFD300', '#FFFFFF', '#757B81']);
    expect(props().innerCircleColor).toBe('#090C11');
  });

  it('CA-RF18-08 con una sola categoría muestra un segmento y una fila', async () => {
    await show([{ label: 'Comida', value: 650000 }]);
    expect(props().data).toHaveLength(1);
    expect(screen.getByText('Comida')).toBeOnTheScreen();
    expect(screen.getByText('$650.000')).toBeOnTheScreen();
    expect(colorsOfThePoints()).toHaveLength(1);
  });

  it('CA-RF18-09 una categoría en cero aparece con $0 y sin NaN', async () => {
    await show([
      { label: 'Comida', value: 650000 },
      { label: 'Otros', value: 0 },
    ]);
    expect(screen.getByText('Otros')).toBeOnTheScreen();
    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  it('CA-RF18-10 sin datos no se rompe, la leyenda queda sin filas y conserva la etiqueta', async () => {
    await show([]);
    expect(screen.getByLabelText(DESCRIPTION)).toBeOnTheScreen();
    expect(props().data).toEqual([]);
    expect(colorsOfThePoints()).toHaveLength(0);
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });
});
