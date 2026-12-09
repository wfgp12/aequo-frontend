import { BalanceTrendPanel } from '@/components/reports/balance-trend-panel';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getTrendReport, type TrendReport } from '@/lib/api/reports';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// Tarjeta "Evolución del balance" (criterios/03-reportes-evolucion.md, CA-RF19-18 a 42). El backend se simula en el
// borde del adaptador y la librería de gráficas en el suyo: cada punto que recibe se dibuja con su etiqueta.
const mockLineChart = jest.fn((_props: any) => null);
let mockMode: 'light' | 'dark' = 'light';
let mockWidthScreen = 360;

jest.mock('react-native-gifted-charts', () => {
  const { Text, View } = require('react-native');
  return {
    LineChart: (props: any) => {
      mockLineChart(props);
      return (
        <>
          {props.data.map((d: any, i: number) => (
            <View key={i}>
              <Text>{d.label}</Text>
            </View>
          ))}
        </>
      );
    },
  };
});
jest.mock('nativewind', () => ({
  ...jest.requireActual('nativewind'),
  useColorScheme: () => ({ colorScheme: mockMode }),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: mockWidthScreen, height: 800, scale: 1, fontScale: 1 }),
}));
jest.mock('@/lib/api/reports', () => ({ getTrendReport: jest.fn() }));

const getMock = jest.mocked(getTrendReport);

const TITLE = 'Evolución del balance';
const TEXT_SERVER =
  'No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXT_EMPTY = 'No hay movimientos en estos meses.';

/** Seis meses consecutivos que terminan en `hasta` (YYYY-MM), con los balances dados. */
function sixMonths(to: string, balances: number[]): TrendReport {
  const [year, month] = to.split('-').map(Number);
  const points = balances.map((balance, i) => {
    const index = year * 12 + (month - 1) - (balances.length - 1 - i);
    return {
      period: `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`,
      balance,
    };
  });
  return { from: points[0].period, to, points };
}

const SEPTEMBER = () => sixMonths('2026-09', [1200000, 0, -300000, 450000, 800000, 1500000]);
const EMPTY: TrendReport = { from: '2026-04', to: '2026-09', points: [] };

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

const props = () => mockLineChart.mock.calls[mockLineChart.mock.calls.length - 1][0];
const chart = () => screen.queryByRole('image');
const loading = () => screen.queryByLabelText('Cargando evolución del balance');
const values = () => props().data.map((d: any) => d.value);
const labels = () => props().data.map((d: any) => d.label);

async function show(month: string | undefined = '2026-09') {
  await render(<BalanceTrendPanel month={month} />);
}

beforeEach(() => {
  getMock.mockReset().mockResolvedValue(SEPTEMBER());
  mockLineChart.mockClear();
  mockMode = 'light';
  mockWidthScreen = 360;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TarjetaEvolucionBalance: carga y errores', () => {
  it('CA-RF19-18 mientras carga muestra el título y el indicador, sin gráfica, vacío ni error', async () => {
    getMock.mockReturnValue(pending<TrendReport>().promise);

    await show();

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(loading()).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF19-19 si el servidor falla avisa en lenguaje sencillo, con título y botón Reintentar, sin gráfica', async () => {
    getMock.mockRejectedValue(new ApiError(500, 'Internal server error'));

    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF19-19 un 400 tampoco muestra el texto técnico del backend', async () => {
    getMock.mockRejectedValue(new ApiError(400, 'desde no puede ser posterior a hasta'));

    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.queryByText(/posterior/)).toBeNull();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('CA-RF19-19 un 401 no muestra aviso propio (la app vuelve al login)', async () => {
    getMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await show();

    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(screen.queryByText('Sesión inválida o vencida')).toBeNull();
    expect(chart()).toBeNull();
  });

  it('CA-RF19-20 sin conexión lo dice y permite reintentar', async () => {
    getMock.mockRejectedValue(new NetworkError());

    await show();

    expect(await screen.findByText(TEXT_NETWORK)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(chart()).toBeNull();
  });

  it('CA-RF19-21 "Reintentar" quita el aviso, muestra la carga, vuelve a consultar el mismo rango y muestra la gráfica', async () => {
    getMock.mockRejectedValueOnce(new NetworkError());
    const second = pending<TrendReport>();
    getMock.mockReturnValueOnce(second.promise);

    await show('2026-09');
    await fireEvent.press(await screen.findByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(loading()).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-04', to: '2026-09' });

    await act(async () => second.resolvePromise(SEPTEMBER()));

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(loading()).toBeNull();
  });

  it('CA-RF19-22 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    getMock.mockReturnValueOnce(pending<TrendReport>().promise);

    await show();
    const button = await screen.findByText('Reintentar');
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(getMock).toHaveBeenCalledTimes(2); // la inicial y un solo reintento
  });
});

describe('TarjetaEvolucionBalance: qué muestra', () => {
  it('CA-RF19-23 muestra el título y el subtítulo con el mes final', async () => {
    await show('2026-09');

    await screen.findByRole('image');
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText('Últimos 6 meses hasta septiembre')).toBeOnTheScreen();
  });

  it('CA-RF19-23 con febrero el subtítulo dice febrero, sin año', async () => {
    await show('2026-02');

    await screen.findByRole('image');
    expect(screen.getByText('Últimos 6 meses hasta febrero')).toBeOnTheScreen();
  });

  it('CA-RF19-23 el subtítulo se ve también cargando, con error y sin movimientos', async () => {
    getMock.mockReturnValueOnce(pending<TrendReport>().promise);
    const { unmount } = await render(<BalanceTrendPanel month="2026-09" />);
    expect(screen.getByText('Últimos 6 meses hasta septiembre')).toBeOnTheScreen();
    await unmount();

    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    const second = await render(<BalanceTrendPanel month="2026-09" />);
    await screen.findByRole('alert');
    expect(screen.getByText('Últimos 6 meses hasta septiembre')).toBeOnTheScreen();
    await second.unmount();

    getMock.mockResolvedValueOnce(EMPTY);
    await render(<BalanceTrendPanel month="2026-09" />);
    await screen.findByText(TEXT_EMPTY);
    expect(screen.getByText('Últimos 6 meses hasta septiembre')).toBeOnTheScreen();
  });

  it('CA-RF19-24 la gráfica recibe un punto por mes, en orden, con los valores y las etiquetas tal como llegaron', async () => {
    await show();

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(props().data).toHaveLength(6);
    expect(values()).toEqual([1200000, 0, -300000, 450000, 800000, 1500000]);
    expect(labels()).toEqual(['abr', 'may', 'jun', 'jul', 'ago', 'sep']);
    expect(screen.getByText('abr')).toBeOnTheScreen();
    expect(screen.getByText('sep')).toBeOnTheScreen();
    expect(loading()).toBeNull();
  });

  it('CA-RF19-25 las etiquetas de los doce meses son la abreviatura en minúscula', async () => {
    getMock.mockResolvedValue({
      from: '2026-01',
      to: '2026-12',
      points: Array.from({ length: 12 }, (_, i) => ({
        period: `2026-${String(i + 1).padStart(2, '0')}`,
        balance: i,
      })),
    });

    await show('2026-12');

    await screen.findByRole('image');
    expect(labels()).toEqual([
      'ene',
      'feb',
      'mar',
      'abr',
      'may',
      'jun',
      'jul',
      'ago',
      'sep',
      'oct',
      'nov',
      'dic',
    ]);
  });

  it('CA-RF19-25 si la serie cruza el año, las etiquetas siguen el orden y no llevan año', async () => {
    getMock.mockResolvedValue(sixMonths('2026-02', [1, 2, 3, 4, 5, 6]));

    await show('2026-02');

    await screen.findByRole('image');
    expect(labels()).toEqual(['sep', 'oct', 'nov', 'dic', 'ene', 'feb']);
    expect(screen.queryByText(/2025|2026/)).toBeNull();
  });

  it('CA-RF19-26 los meses sin movimientos se dibujan en cero con su etiqueta', async () => {
    getMock.mockResolvedValue(sixMonths('2026-09', [500000, 0, 700000, 800000, 0, 900000]));

    await show();

    await screen.findByRole('image');
    expect(props().data).toHaveLength(6);
    expect(values()).toEqual([500000, 0, 700000, 800000, 0, 900000]);
    expect(labels()[1]).toBe('may');
    expect(labels()[4]).toBe('ago');
  });

  it('CA-RF19-27 el eje se lee en pesos, redondeado al peso solo al mostrar', async () => {
    await show();

    await screen.findByRole('image');
    expect(props().formatYLabel(1500000)).toBe('$1.500.000');
    expect(props().formatYLabel(0)).toBe('$0');
    expect(props().formatYLabel(1234.6)).toBe('$1.235');
  });

  it('CA-RF19-28 un balance negativo llega a la gráfica sin cambiarlo y el eje lo escribe con el signo delante', async () => {
    getMock.mockResolvedValue(
      sixMonths('2026-09', [800000, 600000, -250000, 400000, 500000, 700000]),
    );

    await show();

    await screen.findByRole('image');
    expect(values()[2]).toBe(-250000);
    expect(props().formatYLabel(-250000)).toBe('-$250.000');
    expect(props().formatYLabel(-1234.6)).toBe('-$1.235');
  });

  it('CA-RF19-30 en modo claro la línea y los puntos son grafito y los ejes conservan sus grises', async () => {
    await show();

    await screen.findByRole('image');
    expect(props().color).toBe('#262B32');
    expect(props().dataPointsColor).toBe('#262B32');
    expect(props().xAxisLabelTextStyle.color).toBe('#757B81');
    expect(props().yAxisTextStyle.color).toBe('#757B81');
    expect(props().rulesColor).toBe('#E3E4E6');
  });

  it('CA-RF19-30 en modo oscuro la línea y los puntos son blancos y los ejes usan los grises del modo oscuro', async () => {
    mockMode = 'dark';

    await show();

    await screen.findByRole('image');
    expect(props().color).toBe('#FFFFFF');
    expect(props().dataPointsColor).toBe('#FFFFFF');
    expect(props().xAxisLabelTextStyle.color).toBe('#A6A9AE');
    expect(props().yAxisTextStyle.color).toBe('#A6A9AE');
    expect(props().rulesColor).toBe('#262B32');
  });

  it('CA-RF19-31 la gráfica se anuncia como imagen con el rango de meses', async () => {
    await show('2026-09');

    expect(
      await screen.findByRole('image', { name: 'Evolución del balance de abril a septiembre' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF19-31 si el rango cruza el año, el anuncio lleva los años', async () => {
    getMock.mockResolvedValue(sixMonths('2026-02', [1, 2, 3, 4, 5, 6]));

    await show('2026-02');

    expect(
      await screen.findByRole('image', {
        name: 'Evolución del balance de septiembre de 2025 a febrero de 2026',
      }),
    ).toBeOnTheScreen();
  });

  it('CA-RF19-32 solo habla del balance: ningún monto aparte del eje ni otros conceptos', async () => {
    await show();

    await screen.findByRole('image');
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(
      screen.queryByText(/Ingresos|Egresos|Pagos de tarjeta|Abonos|Dinero recibido/i),
    ).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF19-33 con los seis meses en cero muestra la gráfica con $0, sin vacío, sin error y sin NaN', async () => {
    getMock.mockResolvedValue(sixMonths('2026-09', [0, 0, 0, 0, 0, 0]));

    await show();

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(props().data).toHaveLength(6);
    expect(values()).toEqual([0, 0, 0, 0, 0, 0]);
    expect(labels()).toEqual(['abr', 'may', 'jun', 'jul', 'ago', 'sep']);
    expect(props().formatYLabel(0)).toBe('$0');
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF19-34 con un solo punto lo muestra con su etiqueta y no inventa los demás', async () => {
    getMock.mockResolvedValue({
      from: '2026-09',
      to: '2026-09',
      points: [{ period: '2026-09', balance: 450000 }],
    });

    await show();

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(props().data).toHaveLength(1);
    expect(labels()).toEqual(['sep']);
    expect(values()).toEqual([450000]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF19-35 con valores muy distintos los entrega sin cambiarlos y el eje escribe las marcas completas', async () => {
    getMock.mockResolvedValue(sixMonths('2026-09', [-12000000, 500, 9900000, 0, 100, -50]));

    await show();

    await screen.findByRole('image');
    expect(values()).toEqual([-12000000, 500, 9900000, 0, 100, -50]);
    expect(props().formatYLabel(-12000000)).toBe('-$12.000.000');
    expect(props().formatYLabel(9900000)).toBe('$9.900.000');
    expect(props().width + props().yAxisLabelWidth).toBeLessThanOrEqual(360 - 48 - 34);
  });

  it('CA-RF19-36 en 360 px la gráfica mide 206 y no se sale de la tarjeta', async () => {
    await show();

    await screen.findByRole('image');
    expect(props().width).toBe(206);
    expect(props().yAxisLabelWidth).toBe(72);
  });

  it('CA-RF19-36 en 1280 px no pasa del tope de las gráficas', async () => {
    mockWidthScreen = 1280;

    await show();

    await screen.findByRole('image');
    expect(props().width + props().yAxisLabelWidth).toBe(640);
  });

  it('CA-RF19-37 con puntos vacíos muestra el aviso sencillo y no la gráfica', async () => {
    getMock.mockResolvedValue(EMPTY);

    await show();

    expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText('Últimos 6 meses hasta septiembre')).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(mockLineChart).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(loading()).toBeNull();
  });
});

describe('TarjetaEvolucionBalance: el rango de meses', () => {
  it('CA-RF19-38 con mes pide los seis meses que terminan en él y hace una sola consulta', async () => {
    await show('2026-09');

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-04', to: '2026-09' });
  });

  it('CA-RF19-38 con junio pide de enero a junio', async () => {
    await show('2026-06');

    await screen.findByRole('image');
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-01', to: '2026-06' });
  });

  it('CA-RF19-38 con diciembre pide de julio a diciembre', async () => {
    await show('2026-12');

    await screen.findByRole('image');
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-07', to: '2026-12' });
  });

  it.each([
    ['2026-02', '2025-09'],
    ['2026-01', '2025-08'],
    ['2026-05', '2025-12'],
  ])('CA-RF19-39 con mes %s el rango empieza en %s, del año anterior', async (month, from) => {
    await show(month);

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ from, to: month });
  });

  it('CA-RF19-40 sin mes la ventana termina en el mes actual del dispositivo', async () => {
    // Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
    jest.useFakeTimers({
      now: new Date(2026, 10, 15, 12),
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

    await render(<BalanceTrendPanel />);

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-06', to: '2026-11' });
    expect(screen.getByText('Últimos 6 meses hasta noviembre')).toBeOnTheScreen();
  });

  it('CA-RF19-41 al cambiar el mes pide el nuevo, muestra la carga (no los datos viejos) y luego los nuevos', async () => {
    getMock.mockResolvedValueOnce(sixMonths('2026-09', [1, 2, 3, 4, 5, 6]));
    const october = pending<TrendReport>();
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<BalanceTrendPanel month="2026-09" />);
    await screen.findByRole('image');
    expect(values()).toEqual([1, 2, 3, 4, 5, 6]);

    await rerender(<BalanceTrendPanel month="2026-10" />);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-05', to: '2026-10' });
    expect(screen.getByText('Últimos 6 meses hasta octubre')).toBeOnTheScreen();
    expect(loading()).toBeOnTheScreen();
    expect(chart()).toBeNull();

    await act(async () => october.resolvePromise(sixMonths('2026-10', [10, 20, 30, 40, 50, 60])));

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(values()).toEqual([10, 20, 30, 40, 50, 60]);
    expect(labels()).toEqual(['may', 'jun', 'jul', 'ago', 'sep', 'oct']);
    expect(loading()).toBeNull();
  });

  it('CA-RF19-42 si la respuesta de septiembre llega después que la de octubre, se ignora', async () => {
    const september = pending<TrendReport>();
    const october = pending<TrendReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<BalanceTrendPanel month="2026-09" />);
    await rerender(<BalanceTrendPanel month="2026-10" />);

    await act(async () => october.resolvePromise(sixMonths('2026-10', [10, 20, 30, 40, 50, 60])));
    await act(async () => september.resolvePromise(sixMonths('2026-09', [1, 2, 3, 4, 5, 6])));

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(values()).toEqual([10, 20, 30, 40, 50, 60]);
    expect(labels()).toEqual(['may', 'jun', 'jul', 'ago', 'sep', 'oct']);
  });

  it('CA-RF19-42 si la respuesta de septiembre llega antes de que octubre responda, no se muestra', async () => {
    const september = pending<TrendReport>();
    const october = pending<TrendReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<BalanceTrendPanel month="2026-09" />);
    await rerender(<BalanceTrendPanel month="2026-10" />);
    await act(async () => september.resolvePromise(sixMonths('2026-09', [1, 2, 3, 4, 5, 6])));

    expect(chart()).toBeNull();
    expect(mockLineChart).not.toHaveBeenCalled();
    expect(loading()).toBeOnTheScreen();
  });

  it('CA-RF19-42 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    const september = pending<TrendReport>();
    const october = pending<TrendReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<BalanceTrendPanel month="2026-09" />);
    await rerender(<BalanceTrendPanel month="2026-10" />);
    await act(async () => october.resolvePromise(sixMonths('2026-10', [10, 20, 30, 40, 50, 60])));
    await act(async () => september.rejectPromise(new ApiError(500, 'x')));

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});
