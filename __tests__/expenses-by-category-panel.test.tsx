import { ExpensesByCategoryPanel } from '@/components/reports/expenses-by-category-panel';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getCategoryReport, type CategorySpending, type CategoryReport } from '@/lib/api/reports';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

// Tarjeta "Egresos por categoría" (criterios/03-reportes-por-categoria.md, CA-RF18-19 a 40). El backend se simula
// en el borde del adaptador; el ancho y el color de las barras se leen por los testID acordados.
let mockMode: 'light' | 'dark' = 'light';

jest.mock('nativewind', () => ({
  ...jest.requireActual('nativewind'),
  useColorScheme: () => ({ colorScheme: mockMode }),
}));
jest.mock('@/lib/api/reports', () => ({ getCategoryReport: jest.fn() }));

const getMock = jest.mocked(getCategoryReport);

const TITLE = 'Egresos por categoría';
const SUBTITLE = 'Toca una categoría para ver sus movimientos';
const TEXT_SERVER =
  'No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXT_EMPTY = 'No hay egresos en este periodo.';

const cat = (
  name: string,
  total: number,
  percentage: number,
  categoryId: string | null = `id-${name}`,
): CategorySpending => ({
  categoryId,
  name,
  total,
  percentage,
});

const report = (categories: CategorySpending[], total?: number): CategoryReport => ({
  from: '2026-10-01',
  to: '2026-10-31',
  total: total ?? categories.reduce((sum, c) => sum + c.total, 0),
  categories,
});

const FIGMA = report(
  [
    cat('Alimentación', 780000, 36),
    cat('Hogar', 520000, 24),
    cat('Transporte', 380000, 17.5),
    cat('Salud', 240000, 11),
    cat('Entretenimiento', 150000, 7),
    cat('Otros egresos', 100000, 4.5),
  ],
  2170000,
);

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

const loading = () => screen.queryByLabelText('Cargando egresos por categoría');
// Cada fila con categoría se anuncia como "Nombre, $monto"
const rows = () => screen.queryAllByLabelText(/, \$\d/);
const labelsOfRows = () => rows().map((f) => f.props.accessibilityLabel);
const style = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as never) as Record<string, unknown>;
const bars = () => screen.queryAllByTestId('category-bar');

async function show(
  props: {
    month?: string;
    from?: string;
    to?: string;
    onSelectCategory?: (id: string, name: string) => void;
  } = {},
) {
  await render(<ExpensesByCategoryPanel {...props} />);
}

beforeEach(() => {
  getMock.mockReset().mockResolvedValue(FIGMA);
  mockMode = 'light';
});

describe('TarjetaEgresosPorCategoria: carga y errores', () => {
  it('CA-RF18-19 mientras carga muestra el título y el indicador, sin filas, vacío, error ni subtítulo', async () => {
    getMock.mockReturnValue(pending<CategoryReport>().promise);

    await show({ onSelectCategory: jest.fn() });

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(loading()).toBeOnTheScreen();
    expect(rows()).toHaveLength(0);
    expect(bars()).toHaveLength(0);
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(SUBTITLE)).toBeNull();
  });

  it('CA-RF18-20 si el servidor falla avisa en lenguaje sencillo, con título y botón Reintentar, sin filas ni subtítulo', async () => {
    getMock.mockRejectedValue(new ApiError(500, 'Internal server error'));

    await show({ onSelectCategory: jest.fn() });

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    expect(rows()).toHaveLength(0);
    expect(screen.queryByText(SUBTITLE)).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF18-20 un 400 tampoco muestra el texto técnico del backend', async () => {
    getMock.mockRejectedValue(
      new ApiError(400, 'mes debe tener el formato YYYY-MM con un mes del 01 al 12'),
    );

    await show({ month: '2026-13' });

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.queryByText(/YYYY-MM/)).toBeNull();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('CA-RF18-20 un 401 no muestra aviso propio (la app vuelve al login)', async () => {
    getMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await show();

    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(screen.queryByText('Sesión inválida o vencida')).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it('CA-RF18-21 sin conexión lo dice y permite reintentar', async () => {
    getMock.mockRejectedValue(new NetworkError());

    await show();

    expect(await screen.findByText(TEXT_NETWORK)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(rows()).toHaveLength(0);
  });

  it('CA-RF18-22 "Reintentar" quita el aviso, muestra la carga, vuelve a consultar el mismo periodo y muestra las categorías', async () => {
    getMock.mockRejectedValueOnce(new NetworkError());
    const second = pending<CategoryReport>();
    getMock.mockReturnValueOnce(second.promise);

    await show({ month: '2026-09' });
    await fireEvent.press(await screen.findByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(loading()).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ month: '2026-09' });

    await act(async () => second.resolvePromise(FIGMA));

    expect(await screen.findByText('Alimentación')).toBeOnTheScreen();
    expect(loading()).toBeNull();
  });

  it('CA-RF18-23 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    getMock.mockReturnValueOnce(pending<CategoryReport>().promise);

    await show();
    const button = await screen.findByText('Reintentar');
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(getMock).toHaveBeenCalledTimes(2); // la inicial y un solo reintento
  });
});

describe('TarjetaEgresosPorCategoria: qué muestra', () => {
  it('CA-RF18-24 una fila por categoría, con nombre y monto, en el orden del backend, sin total ni porcentajes', async () => {
    await show();

    expect(await screen.findByText(TITLE)).toBeOnTheScreen();
    await screen.findByText('Alimentación');
    expect(labelsOfRows()).toEqual([
      'Alimentación, $780.000',
      'Hogar, $520.000',
      'Transporte, $380.000',
      'Salud, $240.000',
      'Entretenimiento, $150.000',
      'Otros egresos, $100.000',
    ]);
    expect(screen.getByText('$780.000')).toBeOnTheScreen();
    expect(screen.getByText('$100.000')).toBeOnTheScreen();
    expect(screen.queryByText(/2\.170\.000/)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF18-24 no reordena: si el backend manda otro orden, se ve ese orden', async () => {
    getMock.mockResolvedValue(report([cat('Salud', 100, 10), cat('Alimentación', 900, 90)]));

    await show();

    await screen.findByText('Salud');
    expect(labelsOfRows()).toEqual(['Salud, $100', 'Alimentación, $900']);
  });

  it('CA-RF18-25 redondea al peso al mostrar los montos con decimales', async () => {
    getMock.mockResolvedValue(
      report([cat('Alimentación', 780000.4, 60), cat('Hogar', 519999.6, 40)]),
    );

    await show();

    expect(await screen.findByText('$780.000')).toBeOnTheScreen();
    expect(screen.getByText('$520.000')).toBeOnTheScreen();
    expect(labelsOfRows()).toEqual(['Alimentación, $780.000', 'Hogar, $520.000']);
  });

  it('CA-RF18-26 cada barra mide exactamente el porcentaje del backend, tal como llega', async () => {
    getMock.mockResolvedValue(
      report([cat('Alimentación', 600, 60), cat('Hogar', 300, 30), cat('Salud', 100, 10)]),
    );

    await show();

    await screen.findByText('Alimentación');
    expect(bars().map((b) => style(b).width)).toEqual(['60%', '30%', '10%']);
    expect(screen.getAllByTestId('category-track')).toHaveLength(3);
  });

  it('CA-RF18-26 un porcentaje con decimales se usa sin redondear', async () => {
    getMock.mockResolvedValue(
      report([
        cat('Alimentación', 100, 33.3333333),
        cat('Hogar', 100, 33.3333333),
        cat('Salud', 100, 33.3333334),
      ]),
    );

    await show();

    await screen.findByText('Alimentación');
    expect(bars().map((b) => style(b).width)).toEqual([
      '33.3333333%',
      '33.3333333%',
      '33.3333334%',
    ]);
  });

  it('CA-RF18-26 la barra va dentro de un riel (cada fila trae el suyo)', async () => {
    await show();

    await screen.findByText('Alimentación');
    const tracks = screen.getAllByTestId('category-track');
    expect(tracks).toHaveLength(6);
    expect(bars()).toHaveLength(6);
    tracks.forEach((track) => expect(within(track).getAllByTestId('category-bar')).toHaveLength(1));
  });

  it('CA-RF18-27 en modo claro la barra es grafito sobre un riel gris claro', async () => {
    await show();

    await screen.findByText('Alimentación');
    bars().forEach((b) => expect(style(b).backgroundColor).toBe('#262B32'));
    screen
      .getAllByTestId('category-track')
      .forEach((r) => expect(style(r).backgroundColor).toBe('#E3E4E6'));
  });

  it('CA-RF18-27 en modo oscuro la barra es blanca sobre un riel #262B32', async () => {
    mockMode = 'dark';

    await show();

    await screen.findByText('Alimentación');
    bars().forEach((b) => expect(style(b).backgroundColor).toBe('#FFFFFF'));
    screen
      .getAllByTestId('category-track')
      .forEach((r) => expect(style(r).backgroundColor).toBe('#262B32'));
  });

  it('CA-RF18-28 cada fila se anuncia con su nombre y su monto ya redondeado, como un solo elemento accesible', async () => {
    getMock.mockResolvedValue(report([cat('Alimentación', 780000.4, 100)]));

    await show();

    const row = await screen.findByLabelText('Alimentación, $780.000');
    expect(row.props.accessible).toBe(true);
  });

  it('CA-RF18-29 con onElegirCategoria cada fila es un botón con ">" y se ve el subtítulo', async () => {
    await show({ onSelectCategory: jest.fn() });

    expect(await screen.findByText(SUBTITLE)).toBeOnTheScreen();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Alimentación, $780.000' })).toBeOnTheScreen();
    buttons.forEach((b) => expect(within(b).getByText('>')).toBeOnTheScreen());
  });

  it('CA-RF18-29 tocar una fila avisa su categoría una sola vez', async () => {
    const onSelect = jest.fn();
    getMock.mockResolvedValue(
      report([
        cat('Alimentación', 780000, 60, '665f1c2e9b1d4a0012ab3a01'),
        cat('Hogar', 520000, 40, 'id-hogar'),
      ]),
    );

    await show({ onSelectCategory: onSelect });
    await fireEvent.press(await screen.findByRole('button', { name: 'Alimentación, $780.000' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('665f1c2e9b1d4a0012ab3a01', 'Alimentación');
  });

  it('CA-RF18-30 sin onElegirCategoria las filas no son botones, no llevan ">" ni subtítulo, pero se ven igual', async () => {
    await show();

    await screen.findByText('Alimentación');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText('>')).toBeNull();
    expect(screen.queryByText(SUBTITLE)).toBeNull();
    expect(screen.getByText('$780.000')).toBeOnTheScreen();
    expect(rows()).toHaveLength(6);
    expect(bars()).toHaveLength(6);
    expect(screen.getByLabelText('Alimentación, $780.000').props.accessible).toBe(true);
  });

  it('CA-RF18-31 "Sin categoría" se ve en su posición, sin botón ni ">", y tocarla no avisa; las demás siguen siendo botones', async () => {
    const onSelect = jest.fn();
    getMock.mockResolvedValue(
      report([
        cat('Alimentación', 600000, 60),
        cat('Sin categoría', 90000, 9, null),
        cat('Hogar', 310000, 31),
      ]),
    );

    await show({ onSelectCategory: onSelect });

    expect(await screen.findByText('Sin categoría')).toBeOnTheScreen();
    expect(screen.getByText('$90.000')).toBeOnTheScreen();
    expect(labelsOfRows()).toEqual([
      'Alimentación, $600.000',
      'Sin categoría, $90.000',
      'Hogar, $310.000',
    ]);
    expect(bars().map((b) => style(b).width)).toEqual(['60%', '9%', '31%']);
    expect(screen.queryByRole('button', { name: /Sin categoría/ })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(within(screen.getByLabelText('Sin categoría, $90.000')).queryByText('>')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Sin categoría, $90.000'));
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Hogar, $310.000' }));
    expect(onSelect).toHaveBeenCalledWith('id-Hogar', 'Hogar');
  });

  it('CA-RF18-32 un nombre largo ocupa una línea, el monto se ve completo y la etiqueta conserva el nombre completo', async () => {
    const long = 'Gastos varios de la casa, el colegio y las mascotas del mes';
    getMock.mockResolvedValue(report([cat(long, 1234567, 100)]));

    await show();

    expect((await screen.findByText(long)).props.numberOfLines).toBe(1);
    expect(screen.getByText('$1.234.567')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${long}, $1.234.567`)).toBeOnTheScreen();
  });

  it('CA-RF18-33 con una sola categoría ve una fila y su barra al 100 %, sin NaN', async () => {
    getMock.mockResolvedValue(report([cat('Alimentación', 780000, 100)]));

    await show();

    expect(await screen.findByText('$780.000')).toBeOnTheScreen();
    expect(rows()).toHaveLength(1);
    expect(bars().map((b) => style(b).width)).toEqual(['100%']);
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF18-34 con valores muy distintos muestra los dos montos completos y los porcentajes tal como llegan', async () => {
    getMock.mockResolvedValue(
      report([cat('Alimentación', 9900000, 99.99), cat('Otros egresos', 1000, 0.01)]),
    );

    await show();

    expect(await screen.findByText('$9.900.000')).toBeOnTheScreen();
    expect(screen.getByText('$1.000')).toBeOnTheScreen();
    expect(bars().map((b) => style(b).width)).toEqual(['99.99%', '0.01%']);
  });

  it('CA-RF18-35 muestra todas las categorías que manda el backend, en el orden recibido, sin agrupar', async () => {
    const fifteen = Array.from({ length: 15 }, (_, i) =>
      cat(`Categoría ${String(i + 1).padStart(2, '0')}`, 1000 * (16 - i), 100 / 15),
    );
    getMock.mockResolvedValue(report(fifteen));

    await show();

    await screen.findByText('Categoría 01');
    expect(labelsOfRows()).toEqual(fifteen.map((c, i) => `${c.name}, $${16 - i}.000`));
    expect(bars()).toHaveLength(15);
    expect(screen.queryByText(/^Otros/)).toBeNull();
    expect(screen.queryByText(/ver todas|ver más/i)).toBeNull();
  });

  it('CA-RF18-36 sin egresos muestra el aviso sencillo, sin filas, subtítulo, NaN ni error', async () => {
    getMock.mockResolvedValue(report([], 0));

    await show({ onSelectCategory: jest.fn() });

    expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(rows()).toHaveLength(0);
    expect(bars()).toHaveLength(0);
    expect(screen.queryByText(SUBTITLE)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF18-36 con total en cero cuenta como vacío aunque la lista traiga entradas', async () => {
    getMock.mockResolvedValue(report([cat('Alimentación', 0, 0)], 0));

    await show({ onSelectCategory: jest.fn() });

    expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
    expect(rows()).toHaveLength(0);
    expect(bars()).toHaveLength(0);
    expect(screen.queryByText(SUBTITLE)).toBeNull();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it('CA-RF18-37 dos categorías con el mismo nombre se muestran las dos y cada una avisa su propio id', async () => {
    const onSelect = jest.fn();
    getMock.mockResolvedValue(
      report([cat('Otros', 70000, 70, 'id-general'), cat('Otros', 30000, 30, 'id-personal')]),
    );

    await show({ onSelectCategory: onSelect });

    await screen.findByText('$70.000');
    expect(screen.getByText('$30.000')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Otros, $70.000' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Otros, $30.000' }));
    expect(onSelect).toHaveBeenNthCalledWith(1, 'id-general', 'Otros');
    expect(onSelect).toHaveBeenNthCalledWith(2, 'id-personal', 'Otros');
  });
});

describe('TarjetaEgresosPorCategoria: el periodo', () => {
  it('CA-RF18-38 con mes pide ese mes', async () => {
    await show({ month: '2026-09' });

    await screen.findByText('Alimentación');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ month: '2026-09' });
  });

  it('CA-RF18-38 con desde y hasta pide ese rango', async () => {
    await show({ from: '2026-10-10', to: '2026-10-20' });

    await screen.findByText('Alimentación');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0]).toEqual({ from: '2026-10-10', to: '2026-10-20' });
  });

  it('CA-RF18-38 sin periodo pide el reporte sin parámetros y hace una sola consulta', async () => {
    await show();

    await screen.findByText('Alimentación');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock.mock.calls[0][0] ?? {}).toEqual({});
  });

  it('CA-RF18-39 al cambiar de mes pide el nuevo, muestra la carga (no los datos viejos) y luego los datos nuevos', async () => {
    getMock.mockResolvedValueOnce(report([cat('Septiembre', 400000, 100)]));
    const october = pending<CategoryReport>();
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<ExpensesByCategoryPanel month="2026-09" />);
    expect(await screen.findByText('Septiembre')).toBeOnTheScreen();

    await rerender(<ExpensesByCategoryPanel month="2026-10" />);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ month: '2026-10' });
    expect(loading()).toBeOnTheScreen();
    expect(screen.queryByText('Septiembre')).toBeNull();
    expect(rows()).toHaveLength(0);

    await act(async () => october.resolvePromise(report([cat('Octubre', 900000, 100)])));

    expect(await screen.findByText('Octubre')).toBeOnTheScreen();
    expect(screen.queryByText('Septiembre')).toBeNull();
    expect(loading()).toBeNull();
  });

  it('CA-RF18-39 al pasar de un mes a un rango vuelve a pedir', async () => {
    const { rerender } = await render(<ExpensesByCategoryPanel month="2026-09" />);
    await screen.findByText('Alimentación');

    await rerender(<ExpensesByCategoryPanel from="2026-10-10" to="2026-10-20" />);

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-10-10', to: '2026-10-20' });
  });

  it('CA-RF18-39 al cambiar solo desde o solo hasta vuelve a pedir', async () => {
    const { rerender } = await render(
      <ExpensesByCategoryPanel from="2026-10-10" to="2026-10-20" />,
    );
    await screen.findByText('Alimentación');

    await rerender(<ExpensesByCategoryPanel from="2026-10-11" to="2026-10-20" />);
    await screen.findByText('Alimentación');
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toEqual({ from: '2026-10-11', to: '2026-10-20' });

    await rerender(<ExpensesByCategoryPanel from="2026-10-11" to="2026-10-25" />);
    await screen.findByText('Alimentación');
    expect(getMock).toHaveBeenCalledTimes(3);
    expect(getMock.mock.calls[2][0]).toEqual({ from: '2026-10-11', to: '2026-10-25' });
  });

  it('CA-RF18-40 si la respuesta de septiembre llega después que la de octubre, se ignora', async () => {
    const september = pending<CategoryReport>();
    const october = pending<CategoryReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<ExpensesByCategoryPanel month="2026-09" />);
    await rerender(<ExpensesByCategoryPanel month="2026-10" />);

    await act(async () => october.resolvePromise(report([cat('Octubre', 900000, 100)])));
    await act(async () => september.resolvePromise(report([cat('Septiembre', 400000, 100)])));

    expect(await screen.findByText('Octubre')).toBeOnTheScreen();
    expect(screen.queryByText('Septiembre')).toBeNull();
  });

  it('CA-RF18-40 si la respuesta de septiembre llega antes de que octubre responda, no se muestra', async () => {
    const september = pending<CategoryReport>();
    const october = pending<CategoryReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<ExpensesByCategoryPanel month="2026-09" />);
    await rerender(<ExpensesByCategoryPanel month="2026-10" />);
    await act(async () => september.resolvePromise(report([cat('Septiembre', 400000, 100)])));

    expect(screen.queryByText('Septiembre')).toBeNull();
    expect(loading()).toBeOnTheScreen();
  });

  it('CA-RF18-40 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    const september = pending<CategoryReport>();
    const october = pending<CategoryReport>();
    getMock.mockReturnValueOnce(september.promise);
    getMock.mockReturnValueOnce(october.promise);

    const { rerender } = await render(<ExpensesByCategoryPanel month="2026-09" />);
    await rerender(<ExpensesByCategoryPanel month="2026-10" />);
    await act(async () => october.resolvePromise(report([cat('Octubre', 900000, 100)])));
    await act(async () => september.rejectPromise(new ApiError(500, 'x')));

    expect(await screen.findByText('Octubre')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});
