import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getComparisonReport, type ComparisonReport, type ComparisonType } from '@/lib/api/reports';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';

// Tarjeta "Comparar meses" (criterios/03-reportes-comparacion.md, CA-RF15-09 a 22 y CA-RF16-04 a 19). El backend se
// simula en el borde del adaptador; el hook se prueba a través de la tarjeta. Hoy es el 17 de septiembre de 2026.
jest.mock('@/lib/api/reports', () => ({ getComparisonReport: jest.fn() }));

const getMock = jest.mocked(getComparisonReport);

const TITLE = 'Comparar meses';
const TEXT_SERVER =
  'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const TEXT_EMPTY = 'No hay movimientos en estos meses.';
const SUBTITLE = 'Últimos 6 meses hasta septiembre';
const RANGE = { from: '2026-04', to: '2026-09' };

// Datos de ejemplo de los criterios (julio no tiene movimientos, así que no aparece)
const BALANCE: ComparisonReport = {
  type: 'balance',
  from: '2026-04',
  to: '2026-09',
  periods: [
    { period: '2026-06', balance: 2000000 },
    { period: '2026-08', balance: -250000 },
    { period: '2026-09', balance: 1780197.87 },
  ],
};
const INCOME_EXPENSES: ComparisonReport = {
  type: 'income-expenses',
  from: '2026-04',
  to: '2026-09',
  periods: [
    { period: '2026-06', income: 3000000, expenses: 1000000 },
    { period: '2026-08', income: 500000, expenses: 750000 },
    { period: '2026-09', income: 3000000, expenses: 1219802.13 },
  ],
};
const BY_CATEGORY: ComparisonReport = {
  type: 'category',
  from: '2026-04',
  to: '2026-09',
  periods: [
    {
      period: '2026-06',
      total: 1000000,
      categories: [{ categoryId: 'c-hogar', name: 'Hogar', total: 1000000, percentage: 100 }],
    },
    {
      period: '2026-08',
      total: 750000,
      categories: [
        { categoryId: 'c-alimentacion', name: 'Alimentación', total: 450000, percentage: 60 },
        { categoryId: 'c-transporte', name: 'Transporte', total: 300000, percentage: 40 },
      ],
    },
    {
      period: '2026-09',
      total: 1219802.13,
      categories: [
        {
          categoryId: 'c-alimentacion',
          name: 'Alimentación',
          total: 719802.13,
          percentage: 59.0097,
        },
        { categoryId: 'c-hogar', name: 'Hogar', total: 300000, percentage: 24.6 },
        { categoryId: null, name: 'Sin categoría', total: 200000, percentage: 16.4 },
      ],
    },
  ],
};
const DATA: Record<ComparisonType, ComparisonReport> = {
  balance: BALANCE,
  'income-expenses': INCOME_EXPENSES,
  category: BY_CATEGORY,
};
const empty = (type: ComparisonType): ComparisonReport => ({
  type,
  from: '2026-04',
  to: '2026-09',
  periods: [],
});

// Cómo lee cada fila un lector de pantalla (CA-RF16-18)
const ROW = {
  balance: {
    jun: 'Junio 2026, balance $2.000.000',
    aug: 'Agosto 2026, balance -$250.000',
    sep: 'Septiembre 2026, balance $1.780.198',
  },
  incomeExpenses: {
    jun: 'Junio 2026, ingresos $3.000.000, egresos $1.000.000',
    aug: 'Agosto 2026, ingresos $500.000, egresos $750.000',
    sep: 'Septiembre 2026, ingresos $3.000.000, egresos $1.219.802',
  },
  category: {
    jun: 'Junio 2026, total $1.000.000',
    aug: 'Agosto 2026, total $750.000',
    sep: 'Septiembre 2026, total $1.219.802',
  },
};

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

const loading = () => screen.queryByLabelText('Cargando comparación de meses');
const tab = (name: string, selected?: boolean) =>
  screen.getByRole('tab', selected === undefined ? { name: name } : { name: name, selected });
const row = (label: string) => screen.getByLabelText(label);
const textOf = (node: { props: { children?: unknown } }) => [node.props.children].flat().join('');
/** Los nombres de mes ("Junio 2026") que se ven, de arriba abajo. */
const monthsVisible = () => screen.queryAllByText(/^\S+ \d{4}$/).map(textOf);
const tap = (name: string) => fireEvent.press(tab(name));
const calls = () => getMock.mock.calls;

async function show(month: string | undefined = '2026-09') {
  return render(<PeriodComparisonPanel month={month} />);
}

/** Muestra la tarjeta y deja elegido otro tipo. */
async function showIn(name: 'Ingresos y egresos' | 'Por categoría', month = '2026-09') {
  const preview = await show(month);
  await screen.findByLabelText(ROW.balance.sep);
  await tap(name);
  return preview;
}

/** Corre `verificar` con la tarjeta cargando, con error, vacía y con datos. */
async function inEachStatus(verify: () => void) {
  getMock.mockReturnValueOnce(pending<ComparisonReport>().promise);
  const loadingPreview = await show();
  verify();
  await loadingPreview.unmount();

  getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
  const withError = await show();
  await screen.findByRole('alert');
  verify();
  await withError.unmount();

  getMock.mockResolvedValueOnce(empty('balance'));
  const withoutTransactions = await show();
  await screen.findByText(TEXT_EMPTY);
  verify();
  await withoutTransactions.unmount();

  await show();
  await screen.findByLabelText(ROW.balance.sep);
  verify();
}

beforeEach(() => {
  getMock.mockReset().mockImplementation(async (type) => DATA[type]);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('TarjetaComparacionPeriodos: qué pide y qué muestra siempre', () => {
  it('CA-RF15-09 muestra el título y el subtítulo con el mes final, cargando, con error, vacía y con datos', async () => {
    await inEachStatus(() => {
      expect(screen.getByText(TITLE)).toBeOnTheScreen();
      expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
    });
  });

  it('CA-RF15-09 con febrero el subtítulo dice febrero, en minúscula y sin año', async () => {
    await show('2026-02');

    await screen.findByLabelText(ROW.balance.sep);
    expect(screen.getByText('Últimos 6 meses hasta febrero')).toBeOnTheScreen();
    expect(screen.queryByText(SUBTITLE)).toBeNull();
  });

  it('CA-RF15-10 con mes pide los seis meses que terminan en él, con el tipo Balance, y hace una sola consulta', async () => {
    await show('2026-09');

    await screen.findByLabelText(ROW.balance.sep);
    expect(calls()).toEqual([['balance', RANGE]]);
  });

  it.each([
    ['2026-02', '2025-09'],
    ['2026-12', '2026-07'],
  ])('CA-RF15-10 con mes %s el rango empieza en %s', async (month, from) => {
    await show(month);

    await screen.findByLabelText(ROW.balance.sep);
    expect(calls()).toEqual([['balance', { from, to: month }]]);
  });

  it('CA-RF15-11 sin mes la ventana termina en el mes actual del dispositivo', async () => {
    // Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
    jest.useFakeTimers({
      now: new Date(2026, 8, 17, 12),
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

    await render(<PeriodComparisonPanel />);

    await screen.findByLabelText(ROW.balance.sep);
    expect(calls()).toEqual([['balance', RANGE]]);
    expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
  });

  it('CA-RF16-04 ve tres opciones con Balance seleccionada y sin "Método de pago", en cualquier estado', async () => {
    await inEachStatus(() => {
      expect(screen.getAllByRole('tab')).toHaveLength(3);
      expect(tab('Balance', true)).toBeOnTheScreen();
      expect(tab('Ingresos y egresos', false)).toBeOnTheScreen();
      expect(tab('Por categoría', false)).toBeOnTheScreen();
      expect(screen.queryByText(/método de pago/i)).toBeNull();
    });
  });

  it('CA-RF15-12 los meses se muestran en el orden del backend, el más antiguo primero', async () => {
    await show();

    await screen.findByLabelText(ROW.balance.sep);
    expect(monthsVisible()).toEqual(['Junio 2026', 'Agosto 2026', 'Septiembre 2026']);
  });

  it('CA-RF15-12 no reordena: si el backend manda otro orden, se ve ese orden', async () => {
    getMock.mockResolvedValue({
      ...BALANCE,
      periods: [
        { period: '2026-09', balance: 3 },
        { period: '2026-06', balance: 1 },
        { period: '2026-08', balance: 2 },
      ],
    });

    await show();

    await screen.findByLabelText('Septiembre 2026, balance $3');
    expect(monthsVisible()).toEqual(['Septiembre 2026', 'Junio 2026', 'Agosto 2026']);
  });

  it('CA-RF15-13 los meses sin movimientos no aparecen y no se rellenan', async () => {
    await show();

    await screen.findByLabelText(ROW.balance.sep);
    expect(monthsVisible()).toHaveLength(3);
    expect(screen.queryByText('Julio 2026')).toBeNull();
    expect(screen.queryByText('Abril 2026')).toBeNull();
    expect(screen.queryByText('Mayo 2026')).toBeNull();
    expect(screen.queryByText('$0')).toBeNull();
  });

  it('CA-RF15-13 con un solo mes ve esa fila, sin error, sin mensaje especial y sin completar hasta seis', async () => {
    getMock.mockResolvedValue({ ...BALANCE, periods: [{ period: '2026-09', balance: 450000 }] });

    await show();

    await screen.findByLabelText('Septiembre 2026, balance $450.000');
    expect(monthsVisible()).toEqual(['Septiembre 2026']);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
  });

  it('CA-RF15-13 si el mes elegido no viene en la respuesta, no se agrega', async () => {
    getMock.mockResolvedValue({ ...BALANCE, periods: [{ period: '2026-06', balance: 2000000 }] });

    await show('2026-09');

    await screen.findByLabelText(ROW.balance.jun);
    expect(monthsVisible()).toEqual(['Junio 2026']);
    expect(screen.queryByText('Septiembre 2026')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: lo que muestra cada tipo', () => {
  it('CA-RF16-05 Balance: una fila por mes con su balance en pesos, redondeado al peso solo al mostrar', async () => {
    await show();

    await screen.findByLabelText(ROW.balance.sep);
    expect(screen.getByText('Junio 2026')).toBeOnTheScreen();
    expect(screen.getByText('$2.000.000')).toBeOnTheScreen();
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(screen.getByText('-$250.000')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.780.198')).toBeOnTheScreen();
  });

  it('CA-RF16-05 el nombre del mes sale del periodo de cada fila, con el año aunque cruce de año', async () => {
    getMock.mockResolvedValue({
      ...BALANCE,
      periods: [
        { period: '2025-12', balance: 100 },
        { period: '2026-01', balance: 200 },
      ],
    });

    await show('2026-01');

    await screen.findByText('Diciembre 2025');
    expect(screen.getByText('Enero 2026')).toBeOnTheScreen();
    expect(monthsVisible()).toEqual(['Diciembre 2025', 'Enero 2026']);
  });

  it('CA-RF16-06 los montos se escriben en pesos, con el signo delante y sin decimales', async () => {
    getMock.mockResolvedValue({
      ...BALANCE,
      periods: [
        { period: '2026-01', balance: 1500000 },
        { period: '2026-02', balance: 0 },
        { period: '2026-03', balance: 1234.6 },
        { period: '2026-04', balance: -250000 },
        { period: '2026-05', balance: -1234.6 },
      ],
    });

    await show();

    await screen.findByText('Enero 2026');
    expect(screen.getByText('$1.500.000')).toBeOnTheScreen();
    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.getByText('$1.235')).toBeOnTheScreen();
    expect(screen.getByText('-$250.000')).toBeOnTheScreen();
    expect(screen.getByText('-$1.235')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN|undefined/)).toBeNull();
  });

  it('CA-RF16-07 Ingresos y egresos: cada mes con sus dos montos, sin balance ni diferencia ni porcentaje', async () => {
    await showIn('Ingresos y egresos');

    const september = await screen.findByLabelText(ROW.incomeExpenses.sep);
    const june = row(ROW.incomeExpenses.jun);
    const august = row(ROW.incomeExpenses.aug);
    for (const [fil, month, income, expenses] of [
      [june, 'Junio 2026', '$3.000.000', '$1.000.000'],
      [august, 'Agosto 2026', '$500.000', '$750.000'],
      [september, 'Septiembre 2026', '$3.000.000', '$1.219.802'],
    ] as const) {
      const f = within(fil);
      expect(f.getByText(month)).toBeOnTheScreen();
      expect(f.getByText('Ingresos')).toBeOnTheScreen();
      expect(f.getByText(income)).toBeOnTheScreen();
      expect(f.getByText('Egresos')).toBeOnTheScreen();
      expect(f.getByText(expenses)).toBeOnTheScreen();
      expect(f.queryByText(/balance|diferencia|%/i)).toBeNull();
    }
  });

  it('CA-RF16-08 Por categoría: cada mes con su total y las categorías cerradas', async () => {
    await showIn('Por categoría');

    await screen.findByLabelText(ROW.category.sep);
    expect(screen.getByText('Junio 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.000.000')).toBeOnTheScreen();
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(screen.getByText('$750.000')).toBeOnTheScreen();
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$1.219.802')).toBeOnTheScreen();
    expect(screen.queryByText('Alimentación')).toBeNull();
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Transporte')).toBeNull();
    expect(screen.queryByText('Sin categoría')).toBeNull();
  });

  it('CA-RF16-09 al tocar un mes se despliegan sus categorías, en el orden del backend, sin porcentajes', async () => {
    await showIn('Por categoría');
    await screen.findByLabelText(ROW.category.sep);

    await fireEvent.press(row(ROW.category.sep));

    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sin categoría, $200.000')).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText('$719.802')).toBeOnTheScreen();
    expect(screen.getByText('Sin categoría')).toBeOnTheScreen();
    const names = screen.queryAllByText(/^(Alimentación|Hogar|Sin categoría)$/).map(textOf);
    expect(names).toEqual(['Alimentación', 'Hogar', 'Sin categoría']);
    expect(screen.queryByText('Transporte')).toBeNull(); // las de Agosto siguen cerradas
    expect(screen.queryByText(/%|porcentaje/i)).toBeNull();
  });

  it('CA-RF16-10 tocar de nuevo oculta las categorías', async () => {
    await showIn('Por categoría');
    await screen.findByLabelText(ROW.category.sep);
    await fireEvent.press(row(ROW.category.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();

    await fireEvent.press(row(ROW.category.sep));

    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Alimentación')).toBeNull();
  });

  it('CA-RF16-10 cada mes se abre por separado: abrir uno no cierra el otro', async () => {
    await showIn('Por categoría');
    await screen.findByLabelText(ROW.category.sep);

    await fireEvent.press(row(ROW.category.sep));
    await fireEvent.press(row(ROW.category.aug));

    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen(); // Septiembre
    expect(screen.getByLabelText('Transporte, $300.000')).toBeOnTheScreen(); // Agosto
    expect(screen.getByLabelText('Alimentación, $450.000')).toBeOnTheScreen(); // Agosto
    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen(); // Septiembre
  });

  it('CA-RF16-11 un mes con movimientos pero sin gastos muestra $0 y, al tocarlo, "Sin gastos este mes."', async () => {
    getMock.mockImplementation(async (type) =>
      type === 'category'
        ? { ...BY_CATEGORY, periods: [{ period: '2026-09', total: 0, categories: [] }] }
        : BALANCE,
    );
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    await tap('Por categoría');
    await screen.findByLabelText('Septiembre 2026, total $0');

    expect(screen.getByText('$0')).toBeOnTheScreen();
    expect(screen.queryByText('Sin gastos este mes.')).toBeNull();

    await fireEvent.press(row('Septiembre 2026, total $0'));

    expect(screen.getByText('Sin gastos este mes.')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF16-12 cada tipo muestra lo que manda el backend, aunque no coincida con otro', async () => {
    getMock.mockImplementation(async (type) =>
      type === 'income-expenses'
        ? {
            ...INCOME_EXPENSES,
            periods: [{ period: '2026-09', income: 3000000, expenses: 900000 }],
          }
        : type === 'category'
          ? {
              ...BY_CATEGORY,
              periods: [
                {
                  period: '2026-05',
                  total: 200000,
                  categories: [
                    { categoryId: 'c-salud', name: 'Salud', total: 200000, percentage: 100 },
                  ],
                },
                {
                  period: '2026-09',
                  total: 1000000,
                  categories: [
                    { categoryId: 'c-hogar', name: 'Hogar', total: 1000000, percentage: 100 },
                  ],
                },
              ],
            }
          : BALANCE,
    );
    await show();
    await screen.findByLabelText(ROW.balance.sep);

    await tap('Ingresos y egresos');

    await screen.findByLabelText('Septiembre 2026, ingresos $3.000.000, egresos $900.000');
    expect(screen.getByText('$900.000')).toBeOnTheScreen();
    expect(screen.queryByText('Mayo 2026')).toBeNull();

    await tap('Por categoría');

    await screen.findByLabelText('Septiembre 2026, total $1.000.000');
    expect(screen.getByLabelText('Mayo 2026, total $200.000')).toBeOnTheScreen();
    expect(monthsVisible()).toEqual(['Mayo 2026', 'Septiembre 2026']);
    expect(screen.queryByText(/tarjeta/i)).toBeNull(); // sin nota aclaratoria
  });

  it('CA-RF16-13 cambiar de tipo vuelve a consultar con el mismo rango, con carga y sin mostrar lo del tipo anterior', async () => {
    await show('2026-09');
    await screen.findByLabelText(ROW.balance.sep);
    const next = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(next.promise);

    await tap('Ingresos y egresos');

    expect(calls()).toEqual([
      ['balance', RANGE],
      ['income-expenses', RANGE],
    ]);
    expect(loading()).toBeOnTheScreen();
    expect(monthsVisible()).toEqual([]);
    expect(tab('Ingresos y egresos', true)).toBeOnTheScreen();

    await act(async () => next.resolvePromise(INCOME_EXPENSES));

    expect(await screen.findByLabelText(ROW.incomeExpenses.sep)).toBeOnTheScreen();
    expect(loading()).toBeNull();
    expect(tab('Ingresos y egresos', true)).toBeOnTheScreen();
    expect(tab('Balance', false)).toBeOnTheScreen();
  });

  it('CA-RF16-13 lo mismo con Por categoría', async () => {
    await show('2026-09');
    await screen.findByLabelText(ROW.balance.sep);

    await tap('Por categoría');

    expect(calls()[1]).toEqual(['category', RANGE]);
    expect(await screen.findByLabelText(ROW.category.sep)).toBeOnTheScreen();
    expect(tab('Por categoría', true)).toBeOnTheScreen();
  });

  it('CA-RF16-13 al volver a Balance se pide otra vez y las categorías empiezan cerradas cada vez', async () => {
    await showIn('Por categoría');
    await fireEvent.press(await screen.findByLabelText(ROW.category.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();

    await tap('Balance');
    await screen.findByLabelText(ROW.balance.sep);
    await tap('Por categoría');
    await screen.findByLabelText(ROW.category.sep);

    expect(calls().map((c) => c[0])).toEqual(['balance', 'category', 'balance', 'category']);
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(screen.queryByText('Alimentación')).toBeNull();
  });

  it('CA-RF16-14 tocar el tipo ya elegido no consulta ni vuelve a mostrar la carga', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);

    await tap('Balance');

    expect(calls()).toHaveLength(1);
    expect(loading()).toBeNull();
    expect(screen.getByLabelText(ROW.balance.sep)).toBeOnTheScreen();
  });

  it('CA-RF16-14 tocar Por categoría dos veces seguidas envía una sola solicitud', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    getMock.mockReturnValueOnce(pending<ComparisonReport>().promise);

    await tap('Por categoría');
    await tap('Por categoría');

    expect(calls().map((c) => c[0])).toEqual(['balance', 'category']);
  });

  it('CA-RF16-15 si la respuesta de Ingresos y egresos llega después que la de Por categoría, se ignora', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    const income = pending<ComparisonReport>();
    const category = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(income.promise).mockReturnValueOnce(category.promise);
    await tap('Ingresos y egresos');
    await tap('Por categoría');

    await act(async () => category.resolvePromise(BY_CATEGORY));
    await act(async () => income.resolvePromise(INCOME_EXPENSES));

    expect(await screen.findByLabelText(ROW.category.sep)).toBeOnTheScreen();
    expect(tab('Por categoría', true)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/ingresos \$/)).toBeNull();
    expect(monthsVisible()).toEqual(['Junio 2026', 'Agosto 2026', 'Septiembre 2026']);
  });

  it('CA-RF16-15 si la respuesta vieja llega antes que la nueva, no se muestra', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    const income = pending<ComparisonReport>();
    const category = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(income.promise).mockReturnValueOnce(category.promise);
    await tap('Ingresos y egresos');
    await tap('Por categoría');

    await act(async () => income.resolvePromise(INCOME_EXPENSES));

    expect(screen.queryByLabelText(/ingresos \$/)).toBeNull();
    expect(monthsVisible()).toEqual([]);
    expect(loading()).toBeOnTheScreen();
  });

  it('CA-RF16-15 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    const income = pending<ComparisonReport>();
    const category = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(income.promise).mockReturnValueOnce(category.promise);
    await tap('Ingresos y egresos');
    await tap('Por categoría');

    await act(async () => category.resolvePromise(BY_CATEGORY));
    await act(async () => income.rejectPromise(new ApiError(500, 'x')));

    expect(await screen.findByLabelText(ROW.category.sep)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: carga, errores y vacío', () => {
  it('CA-RF15-14 mientras carga muestra título, subtítulo, selector e indicador, sin filas, vacío ni error', async () => {
    getMock.mockReturnValue(pending<ComparisonReport>().promise);

    await show();

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(loading()).toBeOnTheScreen();
    expect(monthsVisible()).toEqual([]);
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF15-15 si el servidor falla avisa en lenguaje sencillo y ofrece Reintentar, sin filas', async () => {
    getMock.mockRejectedValue(new ApiError(500, 'Internal server error'));

    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(monthsVisible()).toEqual([]);
    expect(loading()).toBeNull();
    expect(screen.queryByText(/Internal server error/)).toBeNull();
  });

  it('CA-RF15-15 un 400 tampoco muestra el texto técnico del backend', async () => {
    getMock.mockRejectedValue(new ApiError(400, 'desde no puede ser posterior a hasta'));

    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_SERVER);
    expect(screen.queryByText(/posterior/)).toBeNull();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
  });

  it('CA-RF15-16 sin conexión lo dice y permite reintentar', async () => {
    getMock.mockRejectedValue(new NetworkError());

    await show();

    expect(await screen.findByText(TEXT_NETWORK)).toBeOnTheScreen();
    expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
  });

  it('CA-RF15-17 "Reintentar" quita el aviso, muestra la carga y vuelve a consultar el mismo tipo y rango', async () => {
    await show('2026-09');
    await screen.findByLabelText(ROW.balance.sep);
    getMock.mockRejectedValueOnce(new NetworkError());
    await tap('Por categoría');
    await screen.findByText(TEXT_NETWORK);
    const second = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(second.promise);

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT_NETWORK)).toBeNull();
    expect(loading()).toBeOnTheScreen();
    expect(calls()).toHaveLength(3);
    expect(calls()[2]).toEqual(['category', RANGE]);

    await act(async () => second.resolvePromise(BY_CATEGORY));

    expect(await screen.findByLabelText(ROW.category.sep)).toBeOnTheScreen();
    expect(loading()).toBeNull();
  });

  it('CA-RF15-18 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    getMock.mockReturnValueOnce(pending<ComparisonReport>().promise);

    await show();
    const button = await screen.findByText('Reintentar');
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(calls()).toHaveLength(2); // la inicial y un solo reintento
  });

  it('CA-RF15-19 un 401 no muestra aviso propio (la app vuelve al login)', async () => {
    getMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await show();

    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(TEXT_SERVER)).toBeNull();
    expect(screen.queryByText('Sesión inválida o vencida')).toBeNull();
  });

  it.each([
    ['Balance', 'balance'],
    ['Ingresos y egresos', 'income-expenses'],
    ['Por categoría', 'category'],
  ] as const)(
    'CA-RF15-20 sin movimientos en el tipo %s muestra el aviso sencillo junto a su selector',
    async (name, type) => {
      getMock.mockImplementation(async (t) => empty(t));

      await show();
      if (type !== 'balance') {
        await screen.findByText(TEXT_EMPTY);
        await tap(name);
        expect(calls()[1][0]).toBe(type);
      }

      expect(await screen.findByText(TEXT_EMPTY)).toBeOnTheScreen();
      expect(screen.getByText(TITLE)).toBeOnTheScreen();
      expect(screen.getByText(SUBTITLE)).toBeOnTheScreen();
      expect(tab(name, true)).toBeOnTheScreen();
      expect(monthsVisible()).toEqual([]);
      expect(screen.queryByText(/NaN|\$/)).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(loading()).toBeNull();
    },
  );

  it('CA-RF15-20 el vacío es solo periodos vacío: con meses en cero se muestran las filas', async () => {
    getMock.mockResolvedValue({ ...BALANCE, periods: [{ period: '2026-09', balance: 0 }] });

    await show();

    expect(await screen.findByLabelText('Septiembre 2026, balance $0')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
  });

  it('CA-RF16-16 con error se puede cambiar de tipo: se vuelve a pedir y se ven las filas', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await tap('Por categoría');
    await screen.findByRole('alert');
    const balance = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(balance.promise);

    await tap('Balance');

    expect(screen.queryByRole('alert')).toBeNull();
    expect(loading()).toBeOnTheScreen();
    expect(calls()[2]).toEqual(['balance', RANGE]);

    await act(async () => balance.resolvePromise(BALANCE));

    expect(await screen.findByLabelText(ROW.balance.sep)).toBeOnTheScreen();
    expect(tab('Balance', true)).toBeOnTheScreen();
  });

  it('CA-RF16-16 con el aviso de vacío también se puede cambiar de tipo', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);
    getMock.mockResolvedValueOnce(empty('category'));
    await tap('Por categoría');
    await screen.findByText(TEXT_EMPTY);

    await tap('Balance');

    expect(screen.queryByText(TEXT_EMPTY)).toBeNull();
    expect(calls()[2]).toEqual(['balance', RANGE]);
    expect(await screen.findByLabelText(ROW.balance.sep)).toBeOnTheScreen();
  });
});

describe('TarjetaComparacionPeriodos: cuando cambia el mes final', () => {
  it('CA-RF15-21 al cambiar el mes pide de nuevo y conserva el tipo, con carga y las categorías cerradas', async () => {
    const { rerender } = await showIn('Por categoría');
    await fireEvent.press(await screen.findByLabelText(ROW.category.sep));
    expect(screen.getByText('Hogar')).toBeOnTheScreen();
    const october = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(october.promise);

    await rerender(<PeriodComparisonPanel month="2026-10" />);

    expect(calls()).toHaveLength(3);
    expect(calls()[2]).toEqual(['category', { from: '2026-05', to: '2026-10' }]);
    expect(screen.getByText('Últimos 6 meses hasta octubre')).toBeOnTheScreen();
    expect(loading()).toBeOnTheScreen();
    expect(monthsVisible()).toEqual([]);
    expect(tab('Por categoría', true)).toBeOnTheScreen();

    await act(async () =>
      october.resolvePromise({
        ...BY_CATEGORY,
        periods: [
          {
            period: '2026-10',
            total: 800000,
            categories: [{ categoryId: 'c-salud', name: 'Salud', total: 800000, percentage: 100 }],
          },
        ],
      }),
    );

    expect(await screen.findByLabelText('Octubre 2026, total $800.000')).toBeOnTheScreen();
    expect(loading()).toBeNull();
    expect(screen.queryByText('Salud')).toBeNull();
    expect(screen.queryByText('Hogar')).toBeNull();
    expect(tab('Por categoría', true)).toBeOnTheScreen();
  });

  it('CA-RF15-22 si la respuesta de septiembre llega después que la de octubre, se ignora', async () => {
    const september = pending<ComparisonReport>();
    const october = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(september.promise).mockReturnValueOnce(october.promise);
    const { rerender } = await show('2026-09');
    await rerender(<PeriodComparisonPanel month="2026-10" />);

    await act(async () =>
      october.resolvePromise({ ...BALANCE, periods: [{ period: '2026-10', balance: 10 }] }),
    );
    await act(async () =>
      september.resolvePromise({ ...BALANCE, periods: [{ period: '2026-09', balance: 9 }] }),
    );

    expect(await screen.findByLabelText('Octubre 2026, balance $10')).toBeOnTheScreen();
    expect(monthsVisible()).toEqual(['Octubre 2026']);
  });

  it('CA-RF15-22 si la respuesta de septiembre llega antes de que octubre responda, no se muestra', async () => {
    const september = pending<ComparisonReport>();
    const october = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(september.promise).mockReturnValueOnce(october.promise);
    const { rerender } = await show('2026-09');
    await rerender(<PeriodComparisonPanel month="2026-10" />);

    await act(async () => september.resolvePromise(BALANCE));

    expect(monthsVisible()).toEqual([]);
    expect(loading()).toBeOnTheScreen();
  });

  it('CA-RF15-22 un error de la consulta vieja no reemplaza lo que se ve', async () => {
    const september = pending<ComparisonReport>();
    const october = pending<ComparisonReport>();
    getMock.mockReturnValueOnce(september.promise).mockReturnValueOnce(october.promise);
    const { rerender } = await show('2026-09');
    await rerender(<PeriodComparisonPanel month="2026-10" />);

    await act(async () =>
      october.resolvePromise({ ...BALANCE, periods: [{ period: '2026-10', balance: 10 }] }),
    );
    await act(async () => september.rejectPromise(new ApiError(500, 'x')));

    expect(await screen.findByLabelText('Octubre 2026, balance $10')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('TarjetaComparacionPeriodos: accesibilidad', () => {
  it('CA-RF16-17 el selector se anuncia como lista de pestañas con tres pestañas y solo una seleccionada', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);

    // La lista se busca por su etiqueta (getByRole exige que el contenedor sea "accessible", y eso agruparía las pestañas)
    const list = screen.getByLabelText('Tipo de comparación');
    expect(list.props.role ?? list.props.accessibilityRole).toBe('tablist');
    const tabs = within(list).getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(within(list).getByRole('tab', { name: 'Balance', selected: true })).toBeOnTheScreen();
    expect(
      within(list).getByRole('tab', { name: 'Ingresos y egresos', selected: false }),
    ).toBeOnTheScreen();
    expect(
      within(list).getByRole('tab', { name: 'Por categoría', selected: false }),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-17 al cambiar de tipo la seleccionada cambia y sigue siendo solo una', async () => {
    await show();
    await screen.findByLabelText(ROW.balance.sep);

    await tap('Ingresos y egresos');

    expect(screen.getAllByRole('tab', { selected: true })).toHaveLength(1);
    expect(tab('Ingresos y egresos', true)).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Balance se lee completa como un solo elemento', async () => {
    await show();

    expect(await screen.findByLabelText('Septiembre 2026, balance $1.780.198')).toBeOnTheScreen();
    expect(screen.getByLabelText('Agosto 2026, balance -$250.000')).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Ingresos y egresos se lee completa', async () => {
    await showIn('Ingresos y egresos');

    expect(
      await screen.findByLabelText('Septiembre 2026, ingresos $3.000.000, egresos $1.219.802'),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-18 cada fila de Por categoría se lee completa y es un botón', async () => {
    await showIn('Por categoría');

    expect(
      await screen.findByRole('button', { name: 'Septiembre 2026, total $1.219.802' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF16-19 la fila de categoría anuncia si está abierta y cada categoría se lee completa', async () => {
    await showIn('Por categoría');
    const closed = await screen.findByRole('button', {
      name: 'Septiembre 2026, total $1.219.802',
      expanded: false,
    });

    await fireEvent.press(closed);

    expect(
      screen.getByRole('button', { name: 'Septiembre 2026, total $1.219.802', expanded: true }),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Alimentación, $719.802')).toBeOnTheScreen();
    expect(screen.getByLabelText('Hogar, $300.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sin categoría, $200.000')).toBeOnTheScreen();
  });
});
