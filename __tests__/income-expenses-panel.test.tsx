import { IncomeExpensesPanel } from '@/components/reports/income-expenses-panel';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getPeriodReport, type PeriodReport } from '@/lib/api/reports';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

// Tarjeta "Ingresos vs egresos" (criterios/03-reportes-ingresos-egresos.md, CA-RF17-22 a 38). El backend se simula en
// el borde del adaptador y la librería de gráficas en el suyo: cada punto que recibe se dibuja con su etiqueta
// y su rótulo superior (`topLabelComponent`), para ver lo que vería el usuario.
const mockBarChart = jest.fn((_props: any) => null);
let mockMode: 'light' | 'dark' = 'light';
let mockWidthScreen = 360;

jest.mock('react-native-gifted-charts', () => {
  const { Text, View } = require('react-native');
  return {
    BarChart: (props: any) => {
      mockBarChart(props);
      return (
        <>
          {props.data.map((d: any, i: number) => (
            <View key={i}>
              {d.topLabelComponent ? d.topLabelComponent() : null}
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
jest.mock('@/lib/api/reports', () => ({ getPeriodReport: jest.fn() }));

const getMock = jest.mocked(getPeriodReport);

const TITLE = 'Ingresos vs egresos';
const TEXT_SERVER = 'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXT_EMPTY = 'No hay movimientos en este periodo.';

const report = (
  income: number,
  expenses: number,
  rest: Partial<PeriodReport> = {},
): PeriodReport => ({
  from: '2026-10-01',
  to: '2026-10-31',
  income,
  expenses,
  cardPayments: 0,
  debtPayments: 0,
  borrowedMoney: 0,
  balance: income - expenses,
  ...rest,
});

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

const props = () => mockBarChart.mock.calls[mockBarChart.mock.calls.length - 1][0];
const chart = () => screen.queryByRole('image');
const loading = () => screen.queryByLabelText('Cargando ingresos y egresos');

async function show(period: { month?: string; from?: string; to?: string } = {}) {
  await render(<IncomeExpensesPanel {...period} />);
}

beforeEach(() => {
  getMock.mockReset().mockResolvedValue(report(3400000, 2150000));
  mockBarChart.mockClear();
  mockMode = 'light';
  mockWidthScreen = 360;
});

describe('TarjetaIngresosEgresos: carga y errores', () => {
  it('CA-RF17-22 mientras carga muestra el título y el indicador, sin gráfica, vacío ni error', async () => {
    getMock.mockReturnValue(pending<PeriodReport>().promise);

    await show();

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(loading()).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF17-23 si el servidor falla avisa en lenguaje sencillo, con título y botón Reintentar, sin gráfica', async () => {
    getMock.mockRejectedValue(new ApiError(500, 'Internal server error'));

    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF17-23 un 400 tampoco muestra el texto técnico del backend', async () => {
    getMock.mockRejectedValue(
      new ApiError(400, 'mes debe tener el formato YYYY-MM con un mes del 01 al 12'),
    );

    await show({ month: '2026-13' });

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.queryByText(/YYYY-MM/)).toBeNull();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('CA-RF17-23 un 401 no muestra aviso propio (la app vuelve al login)', async () => {
    getMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await show();

    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(screen.queryByText('Sesión inválida o vencida')).toBeNull();
    expect(chart()).toBeNull();
  });

  it('CA-RF17-24 sin conexión lo dice y permite reintentar', async () => {
    getMock.mockRejectedValue(new NetworkError());

    await show();

    expect(await screen.findByText(TEXT_NETWORK)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(chart()).toBeNull();
  });

  it('CA-RF17-25 "Reintentar" quita el aviso, muestra la carga, vuelve a consultar el mismo periodo y muestra la gráfica', async () => {
    getMock.mockRejectedValueOnce(new NetworkError());
    const second = pending<PeriodReport>();
    getMock.mockReturnValueOnce(second.promise);

    await show({ month: '2026-09' });
    await fireEvent.press(await screen.findByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(loading()).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ month: '2026-09' });

    await act(async () => second.resolvePromise(report(3400000, 2150000)));

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(loading()).toBeNull();
  });

  it('CA-RF17-26 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    getMock.mockReturnValueOnce(pending<PeriodReport>().promise);

    await show();
    const button = await screen.findByText('Reintentar');
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(getMock).toHaveBeenCalledTimes(2); // la inicial y un solo reintento
  });
});

describe('TarjetaIngresosEgresos: qué muestra', () => {
  it('CA-RF17-27 muestra el título y dos barras, Ingresos y Egresos, con los valores tal como llegaron', async () => {
    await show();

    expect(await screen.findByRole('image')).toBeOnTheScreen();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(props().data).toHaveLength(2);
    expect(props().data[0]).toMatchObject({ label: 'Ingresos', value: 3400000 });
    expect(props().data[1]).toMatchObject({ label: 'Egresos', value: 2150000 });
    expect(loading()).toBeNull();
  });

  it('CA-RF17-27 no reordena aunque los egresos superen a los ingresos', async () => {
    getMock.mockResolvedValue(report(100000, 900000));

    await show();

    await screen.findByRole('image');
    expect(props().data.map((d: any) => [d.label, d.value])).toEqual([
      ['Ingresos', 100000],
      ['Egresos', 900000],
    ]);
  });

  it('CA-RF17-28 muestra el valor en pesos sobre cada barra y la etiqueta debajo', async () => {
    await show();

    expect(await screen.findByText('$3.400.000')).toBeOnTheScreen();
    expect(screen.getByText('$2.150.000')).toBeOnTheScreen();
    expect(screen.getByText('Ingresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos')).toBeOnTheScreen();
  });

  it('CA-RF17-29 en modo claro Ingresos es grafito y Egresos gris, distintos entre sí', async () => {
    await show();

    await screen.findByRole('image');
    expect(props().data[0].frontColor).toBe('#262B32');
    expect(props().data[1].frontColor).toBe('#757B81');
  });

  it('CA-RF17-29 en modo oscuro Ingresos es blanco y Egresos sigue gris', async () => {
    mockMode = 'dark';

    await show();

    await screen.findByRole('image');
    expect(props().data[0].frontColor).toBe('#FFFFFF');
    expect(props().data[1].frontColor).toBe('#757B81');
  });

  it('CA-RF17-30 redondea al peso al mostrar, pero la gráfica recibe los valores como llegaron', async () => {
    getMock.mockResolvedValue(report(3400000.4, 2150000.6));

    await show();

    expect(await screen.findByText('$3.400.000')).toBeOnTheScreen();
    expect(screen.getByText('$2.150.001')).toBeOnTheScreen();
    expect(props().data[0].value).toBe(3400000.4);
    expect(props().data[1].value).toBe(2150000.6);
  });

  it('CA-RF17-31 no muestra pagos de tarjeta, abonos, dinero recibido ni balance', async () => {
    getMock.mockResolvedValue(
      report(3400000, 2150000, {
        cardPayments: 120000,
        debtPayments: 230000,
        borrowedMoney: 1010000,
        balance: 1250000,
      }),
    );

    await show();

    await screen.findByRole('image');
    expect(screen.queryByText(/Balance|Pagos de tarjeta|Abonos|Dinero recibido/i)).toBeNull();
    expect(screen.queryByText(/120\.000|230\.000|1\.010\.000|1\.250\.000/)).toBeNull();
    expect(props().data).toHaveLength(2);
  });

  it('CA-RF17-32 la gráfica se anuncia como imagen con los dos valores redondeados al peso', async () => {
    await show();

    expect(
      await screen.findByRole('image', { name: 'Ingresos de $3.400.000 y egresos de $2.150.000' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF17-32 el anuncio usa los valores ya redondeados', async () => {
    getMock.mockResolvedValue(report(3400000.4, 2150000.6));

    await show();

    expect(
      await screen.findByRole('image', { name: 'Ingresos de $3.400.000 y egresos de $2.150.001' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF17-33 con ingresos en cero muestra las dos barras, $0 sobre Ingresos y sin vacío ni NaN', async () => {
    getMock.mockResolvedValue(report(0, 500000));

    await show();

    expect(await screen.findByText('$0')).toBeOnTheScreen();
    expect(screen.getByText('$500.000')).toBeOnTheScreen();
    expect(screen.getByText('Ingresos')).toBeOnTheScreen();
    expect(screen.getByText('Egresos')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF17-33 con egresos en cero pasa lo mismo al revés', async () => {
    getMock.mockResolvedValue(report(800000, 0));

    await show();

    expect(await screen.findByText('$800.000')).toBeOnTheScreen();
    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF17-34 con valores muy distintos muestra ambos sin cambiarlos y cabe en el ancho de la pantalla', async () => {
    getMock.mockResolvedValue(report(10000000, 1000));

    await show();

    expect(await screen.findByText('$10.000.000')).toBeOnTheScreen();
    expect(screen.getByText('$1.000')).toBeOnTheScreen();
    expect(props().data.map((d: any) => d.value)).toEqual([10000000, 1000]);
    expect(props().width + props().yAxisLabelWidth).toBeLessThanOrEqual(360 - 48);
  });

  it('CA-RF17-35 sin ingresos ni egresos muestra el aviso sencillo y no la gráfica', async () => {
    getMock.mockResolvedValue(report(0, 0));

    await show();

    expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(mockBarChart).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF17-35 cuenta como vacío aunque haya pagos de tarjeta, abonos o dinero recibido', async () => {
    getMock.mockResolvedValue(
      report(0, 0, {
        cardPayments: 120000,
        debtPayments: 230000,
        borrowedMoney: 1010000,
        balance: -350000,
      }),
    );

    await show();

    expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
    expect(chart()).toBeNull();
    expect(screen.queryByText(/120\.000|230\.000|1\.010\.000|350\.000/)).toBeNull();
  });
});

describe('TarjetaIngresosEgresos: el periodo', () => {
  it('CA-RF17-36 con mes pide ese mes', async () => {
    await show({ month: '2026-09' });

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ month: '2026-09' });
  });

  it('CA-RF17-36 con desde y hasta pide ese rango', async () => {
    await show({ from: '2026-10-10', to: '2026-10-20' });

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-10-10', to: '2026-10-20' });
  });

  it('CA-RF17-36 sin periodo pide el reporte sin parámetros y hace una sola consulta', async () => {
    await show();

    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0] ?? {}).toEqual({});
  });

  it('CA-RF17-37 al cambiar de mes pide el nuevo, muestra la carga (no los datos viejos) y luego los datos nuevos', async () => {
    getMock.mockResolvedValueOnce(report(1000000, 400000));
    const october = pending<PeriodReport>();
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<IncomeExpensesPanel month="2026-09" />);
    expect(await screen.findByText('$1.000.000')).toBeOnTheScreen();

    await rerender(<IncomeExpensesPanel month="2026-10" />);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ month: '2026-10' });
    expect(loading()).toBeOnTheScreen();
    expect(screen.queryByText('$1.000.000')).toBeNull();
    expect(chart()).toBeNull();

    await act(async () => october.resolvePromise(report(5000000, 2000000)));

    expect(await screen.findByText('$5.000.000')).toBeOnTheScreen();
    expect(screen.queryByText('$1.000.000')).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF17-37 al pasar de un mes a un rango vuelve a pedir', async () => {
    const { rerender } = await render(<IncomeExpensesPanel month="2026-09" />);
    await screen.findByRole('image');

    await rerender(<IncomeExpensesPanel from="2026-10-10" to="2026-10-20" />);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-10-10', to: '2026-10-20' });
  });

  it('CA-RF17-37 al cambiar solo desde o solo hasta vuelve a pedir', async () => {
    const { rerender } = await render(<IncomeExpensesPanel from="2026-10-10" to="2026-10-20" />);
    await screen.findByRole('image');

    await rerender(<IncomeExpensesPanel from="2026-10-11" to="2026-10-20" />);
    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-10-11', to: '2026-10-20' });

    await rerender(<IncomeExpensesPanel from="2026-10-11" to="2026-10-25" />);
    await screen.findByRole('image');
    expect(getMock).toHaveBeenCalledTimes(3);
    expect(getMock.mock.calls[2][0]).toEqual({ from: '2026-10-11', to: '2026-10-25' });
  });

  it('CA-RF17-38 si la respuesta de septiembre llega después que la de octubre, se ignora', async () => {
    const september = pending<PeriodReport>();
    const october = pending<PeriodReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<IncomeExpensesPanel month="2026-09" />);
    await rerender(<IncomeExpensesPanel month="2026-10" />);

    await act(async () => october.resolvePromise(report(5000000, 2000000)));
    await act(async () => september.resolvePromise(report(1000000, 400000)));

    expect(await screen.findByText('$5.000.000')).toBeOnTheScreen();
    expect(screen.queryByText('$1.000.000')).toBeNull();
    expect(props().data[0].value).toBe(5000000);
  });

  it('CA-RF17-38 si la respuesta de septiembre llega antes de que octubre responda, no se muestra', async () => {
    const september = pending<PeriodReport>();
    const october = pending<PeriodReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<IncomeExpensesPanel month="2026-09" />);
    await rerender(<IncomeExpensesPanel month="2026-10" />);
    await act(async () => september.resolvePromise(report(1000000, 400000)));

    expect(screen.queryByText('$1.000.000')).toBeNull();
    expect(loading()).toBeOnTheScreen();
  });

  it('CA-RF17-38 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    const september = pending<PeriodReport>();
    const october = pending<PeriodReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<IncomeExpensesPanel month="2026-09" />);
    await rerender(<IncomeExpensesPanel month="2026-10" />);
    await act(async () => october.resolvePromise(report(5000000, 2000000)));
    await act(async () => september.rejectPromise(new ApiError(500, 'x')));

    expect(await screen.findByText('$5.000.000')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});
