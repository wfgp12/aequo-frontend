import Reports from '@/app/reports';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';
import {
  getCategoryReport,
  getComparisonReport,
  getPeriodReport,
  getTrendReport,
} from '@/lib/api/reports';
import { getSavingsProgress } from '@/lib/api/savings';
import { longDate } from '@/lib/utils/dates';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK, pending, textsInOrder } from './helpers/cards';
import {
  emptyRange,
  FAILED,
  LEFT_RANGE,
  NO_BASE_RANGE,
  OVERSPENT_RANGE,
  rangeAt,
  textsOfBlock,
  TITLE_RANGE,
  type RangeBody,
} from './helpers/indicators-data';
import { dismissWindow } from './helpers/feedback';

// Los indicadores del rango en la pestaña «Rango» de Reportes (criteria/07-indicators-rango.md, CA-RF43-F37 a F45,
// paquete #123). El backend se simula en el borde de los adaptadores y la librería de gráficas en el suyo, como en
// indicators-reports.test.tsx. Hoy es el 18 de diciembre de 2026 (reloj simulado): el rango inicial es del
// 01/12/2026 al 18/12/2026.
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
  const chart = (props: any) => (
    <>
      {props.data.map((d: any, i: number) => (
        <View key={i}>
          {d.topLabelComponent ? d.topLabelComponent() : null}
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

const month = jest.mocked(getIndicators);
const range = jest.mocked(getIndicatorsRange);
const period = getPeriodReport as jest.Mock;
const categories = getCategoryReport as jest.Mock;
const trend = getTrendReport as jest.Mock;
const comparison = getComparisonReport as jest.Mock;
const savingsProgress = jest.mocked(getSavingsProgress);

const EMPTY_PERIOD = {
  from: '',
  to: '',
  income: 0,
  expenses: 0,
  cardPayments: 0,
  debtPayments: 0,
  borrowedMoney: 0,
  balance: 0,
};
const NO_MOVEMENTS = 'No hay movimientos en este periodo.';
const FROM = '2026-12-01';
const TO = '2026-12-18';
const WITH_CONTRIBUTIONS_RANGE = rangeAt(FROM, TO, {
  ownIncome: 3500000,
  deductedContributions: 255660,
  netOwnIncome: 3244340,
  borrowedMoney: 1000000,
  expenses: 2000000,
  savings: 1244340,
  committedPercentage: 61.648,
  savedPercentage: 38.352,
});

// Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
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

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 18, 12), doNotFake: [...NO_FAKE] });
  mockBack.mockClear();
  month.mockReset().mockImplementation(async (m) => ({ ...rangeAt(FROM, TO), period: m ?? '' }));
  range.mockReset().mockImplementation(async (from, to) => rangeAt(from, to));
  period.mockReset().mockResolvedValue(EMPTY_PERIOD);
  categories.mockReset().mockResolvedValue({ from: '', to: '', total: 0, categories: [] });
  trend.mockReset().mockResolvedValue({ from: null, to: null, points: [] });
  comparison
    .mockReset()
    .mockImplementation(async (type: string) => ({ type, from: null, to: null, periods: [] }));
  savingsProgress.mockReset();
});
afterEach(() => jest.useRealTimers());

const tab = (name: 'Mes' | 'Rango') => screen.getByRole('tab', { name });
const rowOf = (label: string, value: string) => screen.findByLabelText(`${label}, ${value}`);
const pick = async (field: 'Desde' | 'Hasta', current: string, iso: string) => {
  await fireEvent.press(screen.getByLabelText(`${field}: ${current}`));
  await fireEvent.press(await screen.findByLabelText(longDate(iso)));
};

/** Abre Reportes, pasa a «Rango» y espera las cifras del rango inicial. */
async function showRange(data: RangeBody = rangeAt(FROM, TO), income = '$ 3.000.000') {
  range.mockResolvedValue(data);
  await render(<Reports />);
  await fireEvent.press(tab('Rango'));
  await rowOf('Ingreso propio', income);
}

describe('Indicadores del rango en Reportes: dónde y qué pide', () => {
  it('CA-RF43-F37 en «Rango» ve «Indicadores del periodo» encima de «Ingresos vs egresos» y pide las fechas del rango una sola vez', async () => {
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));
    await rowOf('Ingreso propio', '$ 3.000.000');

    expect(range).toHaveBeenCalledTimes(1);
    expect(range).toHaveBeenCalledWith(FROM, TO);
    const order = textsInOrder();
    expect(order.indexOf(TITLE_RANGE)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(TITLE_RANGE)).toBeLessThan(order.indexOf('Ingresos vs egresos'));
    expect(screen.getAllByText(TITLE_RANGE)).toHaveLength(1);
    expect(screen.queryByText('Indicadores del mes')).toBeNull();
  });

  it('CA-RF43-F37 en «Rango» no se piden los indicadores del mes, y las otras tarjetas piden el rango como siempre', async () => {
    await render(<Reports />);
    month.mockClear();
    await fireEvent.press(tab('Rango'));
    await rowOf('Ingreso propio', '$ 3.000.000');

    expect(month).not.toHaveBeenCalled();
    expect(period).toHaveBeenLastCalledWith({ from: FROM, to: TO });
    expect(categories).toHaveBeenLastCalledWith({ from: FROM, to: TO });
  });

  it('CA-RF43-F37 al volver a «Mes» se piden los indicadores del mes y el título vuelve a ser el del mes', async () => {
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));
    await rowOf('Ingreso propio', '$ 3.000.000');
    month.mockClear();
    range.mockClear();

    await fireEvent.press(tab('Mes'));

    expect(await screen.findByText('Indicadores del mes')).toBeOnTheScreen();
    expect(screen.queryByText(TITLE_RANGE)).toBeNull();
    expect(month).toHaveBeenCalledTimes(1);
    expect(month).toHaveBeenCalledWith('2026-12');
    expect(range).not.toHaveBeenCalled();
  });

  it('CA-RF43-F37 «Reportes» no pide el progreso del ahorro en «Rango»', async () => {
    await showRange();

    expect(savingsProgress).not.toHaveBeenCalled();
    expect(screen.queryByText(/Ahorro de este mes|Ahorro del mes/i)).toBeNull();
  });
});

describe('Indicadores del rango en Reportes: qué muestra', () => {
  it('CA-RF43-F38 con aportes y dinero recibido ve las mismas filas que en «Mes», en el mismo orden', async () => {
    await showRange(WITH_CONTRIBUTIONS_RANGE, '$ 3.500.000');

    await rowOf('Aportes descontados', '$ 255.660');
    await rowOf('Ingreso neto', '$ 3.244.340');
    await rowOf('Lo que salió', '$ 2.000.000');
    await rowOf(LEFT_RANGE, '$ 1.244.340');
    await rowOf('Gastado de tu ingreso', '62 %');
    await rowOf('Ahorrado de tu ingreso', '38 %');
    await rowOf('Dinero recibido', '$ 1.000.000');
    const order = textsInOrder();
    const labels = [
      TITLE_RANGE,
      'Ingreso propio',
      'Aportes descontados',
      'Ingreso neto',
      'Lo que salió',
      LEFT_RANGE,
      'Gastado de tu ingreso',
      'Ahorrado de tu ingreso',
      'Dinero recibido',
    ];
    const positions = labels.map((label) => order.indexOf(label));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(
      screen.getByText('Incluye lo que pagaste de tarjetas y a tus deudas.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Préstamos y avances. No cuenta como ingreso propio.'),
    ).toBeOnTheScreen();
  });

  it('CA-RF43-F38 sin aportes ni dinero recibido no hay esas filas ni sus notas', async () => {
    await showRange();

    expect(screen.queryByLabelText(/^Aportes descontados,/)).toBeNull();
    expect(screen.queryByLabelText(/^Ingreso neto,/)).toBeNull();
    expect(screen.queryByLabelText(/^Dinero recibido,/)).toBeNull();
    expect(screen.queryByText(/Aquí tu ahorro se calcula/)).toBeNull();
  });

  it('CA-RF43-F38 las cifras son las del servidor: los montos se redondean al peso y la app no calcula nada', async () => {
    await showRange(
      rangeAt(FROM, TO, {
        ownIncome: 3500000.4,
        expenses: 2550000.6,
        savings: 12345,
        savedPercentage: 15.4,
      }),
      '$ 3.500.000',
    );

    expect(screen.getByLabelText('Ingreso propio, $ 3.500.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Lo que salió, $ 2.550.001')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${LEFT_RANGE}, $ 12.345`)).toBeOnTheScreen();
    expect(screen.getByLabelText('Ahorrado de tu ingreso, 15 %')).toBeOnTheScreen();
  });

  it('CA-RF43-F38 si gastó más de lo que ingresó ve la frase del periodo, el porcentaje sin tope y el ahorro negativo', async () => {
    await showRange(
      rangeAt(FROM, TO, {
        expenses: 4000000,
        savings: -1000000,
        committedPercentage: 133.333,
        savedPercentage: -33.333,
      }),
    );

    expect(screen.getByText(OVERSPENT_RANGE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Gastado de tu ingreso, 133 %')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${LEFT_RANGE}, -$ 1.000.000`)).toBeOnTheScreen();
    expect(screen.queryByText('Este mes gastaste más de lo que ganaste.')).toBeNull();
  });

  it('CA-RF43-F38 sin base (porcentajes null) dice que no hay ingreso en el periodo y nunca muestra 0 %', async () => {
    await showRange(
      rangeAt(FROM, TO, {
        ownIncome: 0,
        netOwnIncome: 0,
        expenses: 500000,
        savings: -500000,
        committedPercentage: null,
        savedPercentage: null,
      }),
      '$ 0',
    );

    expect(screen.getByText(NO_BASE_RANGE)).toBeOnTheScreen();
    expect(
      screen.queryByText('Sin ingreso este mes, no podemos calcular los porcentajes.'),
    ).toBeNull();
    expect(screen.queryByLabelText(/^(Gastado|Ahorrado) de tu ingreso,/)).toBeNull();
    expect(screen.queryByText(/0 %/)).toBeNull();
  });

  it('CA-RF43-F38 un 0 real con ingreso se ve «0 %», no como sin base', async () => {
    await showRange(rangeAt(FROM, TO, { committedPercentage: 100, savedPercentage: 0 }));

    expect(screen.getByLabelText('Ahorrado de tu ingreso, 0 %')).toBeOnTheScreen();
    expect(screen.queryByText(NO_BASE_RANGE)).toBeNull();
  });

  it('CA-RF43-F43 en «Rango» ningún texto del bloque habla del mes', async () => {
    await showRange(WITH_CONTRIBUTIONS_RANGE, '$ 3.500.000');

    for (const text of [
      'Indicadores del mes',
      'Te quedó este mes',
      'Este mes gastaste más de lo que ganaste.',
      'Sin ingreso este mes, no podemos calcular los porcentajes.',
    ])
      expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByLabelText(/^Te quedó este mes,/)).toBeNull();
  });
});

describe('Indicadores del rango en Reportes: cambiar las fechas', () => {
  it('CA-RF43-F39 al elegir otro «Desde» se piden las fechas nuevas, se ve la carga y no las cifras del rango anterior', async () => {
    await showRange();
    const next = pending<RangeBody>();
    range.mockReturnValueOnce(next.promise);

    await pick('Desde', '01/12/2026', '2026-12-10');

    expect(range).toHaveBeenLastCalledWith('2026-12-10', TO);
    expect(screen.getByLabelText('Cargando tus indicadores')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Ingreso propio, $ 3.000.000')).toBeNull();
    await act(async () => next.resolvePromise(rangeAt('2026-12-10', TO, { ownIncome: 1234000 })));
    expect(await rowOf('Ingreso propio', '$ 1.234.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F39 al elegir otro «Hasta» se piden las fechas nuevas', async () => {
    await showRange();

    await pick('Hasta', '18/12/2026', '2026-12-15');

    expect(range).toHaveBeenLastCalledWith(FROM, '2026-12-15');
    expect(range).toHaveBeenCalledTimes(2);
  });

  it('CA-RF43-F39 una respuesta tardía de un rango anterior no pisa a la última', async () => {
    await showRange();
    const slow = pending<RangeBody>();
    range
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(rangeAt('2026-12-12', TO, { ownIncome: 2222000 }));

    await pick('Desde', '01/12/2026', '2026-12-10');
    await pick('Desde', '10/12/2026', '2026-12-12');
    await rowOf('Ingreso propio', '$ 2.222.000');
    await act(async () => slow.resolvePromise(rangeAt('2026-12-10', TO, { ownIncome: 1111000 })));

    expect(screen.getByLabelText('Ingreso propio, $ 2.222.000')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Ingreso propio, $ 1.111.000')).toBeNull();
  });

  it('CA-RF43-F39 el error de una petición vieja tampoco reemplaza lo que se ve', async () => {
    await showRange();
    const slow = pending<RangeBody>();
    range
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(rangeAt('2026-12-12', TO, { ownIncome: 2222000 }));

    await pick('Desde', '01/12/2026', '2026-12-10');
    await pick('Desde', '10/12/2026', '2026-12-12');
    await rowOf('Ingreso propio', '$ 2.222.000');
    await act(async () => slow.rejectPromise(new NetworkError()));
    await dismissWindow();

    expect(screen.getByLabelText('Ingreso propio, $ 2.222.000')).toBeOnTheScreen();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Indicadores del rango en Reportes: el aviso del rango', () => {
  it('CA-RF43-F40 si «Desde» queda después de «Hasta» no se pide nada ni se ve el bloque, y al corregirlo se pide', async () => {
    await showRange();
    await pick('Hasta', '18/12/2026', '2026-12-05');
    await rowOf('Ingreso propio', '$ 3.000.000');
    range.mockClear();

    await pick('Desde', '01/12/2026', '2026-12-10');

    expect(
      screen.getByText('La fecha Desde no puede ser posterior a la fecha Hasta.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(TITLE_RANGE)).toBeNull();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    expect(range).not.toHaveBeenCalled();

    await pick('Desde', '10/12/2026', '2026-12-04');

    expect(await rowOf('Ingreso propio', '$ 3.000.000')).toBeOnTheScreen();
    expect(range).toHaveBeenCalledTimes(1);
    expect(range).toHaveBeenCalledWith('2026-12-04', '2026-12-05');
  });

  it('CA-RF43-F40 si falta una fecha no se pide nada ni se ve el bloque', async () => {
    await showRange();
    range.mockClear();

    await fireEvent.press(screen.getByLabelText('Desde: 01/12/2026'));
    await fireEvent.press(await screen.findByText('Quitar esta fecha'));

    expect(screen.getByText('Elige las dos fechas para ver tu reporte.')).toBeOnTheScreen();
    expect(screen.queryByText(TITLE_RANGE)).toBeNull();
    expect(range).not.toHaveBeenCalled();
  });
});

describe('Indicadores del rango en Reportes: carga, errores y vacío', () => {
  it('CA-RF43-F41 mientras el backend no responde ve el título y el indicador de carga, sin filas ni avisos', async () => {
    range.mockReturnValue(pending<RangeBody>().promise);
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));

    expect(await screen.findByText(TITLE_RANGE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tus indicadores')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'Fallo interno'), FAILED],
    [
      'un rango de más de 120 meses (400)',
      new ApiError(400, 'from y to no pueden abarcar más de 120 meses', 'VALIDATION_ERROR'),
      FAILED,
    ],
    ['sin conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF43-F41 con %s avisa con «Reintentar» y no muestra lo que dice el servidor',
    async (_case, failure, message) => {
      range.mockRejectedValue(failure);
      await render(<Reports />);
      await fireEvent.press(tab('Rango'));

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
      expect(screen.queryByText(/120 meses|Fallo interno|VALIDATION_ERROR/)).toBeNull();
    },
  );

  it('CA-RF43-F41 con un 401 el bloque no muestra aviso propio (la sesión ya se cerró)', async () => {
    range.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));
    await screen.findByText(TITLE_RANGE);
    await act(async () => {});

    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('CA-RF43-F41 «Reintentar» pide solo los indicadores, con las fechas que muestran los filtros', async () => {
    range.mockRejectedValue(new NetworkError());
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));
    await screen.findByText(NETWORK);
    await pick('Desde', '01/12/2026', '2026-12-10');
    await screen.findByText(NETWORK);
    const callsOfPeriod = period.mock.calls.length;
    const callsOfCategories = categories.mock.calls.length;
    range.mockClear();
    range.mockResolvedValue(rangeAt('2026-12-10', TO, { ownIncome: 1500000 }));

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(range).toHaveBeenCalledTimes(1);
    expect(range).toHaveBeenCalledWith('2026-12-10', TO);
    expect(await rowOf('Ingreso propio', '$ 1.500.000')).toBeOnTheScreen();
    expect(period).toHaveBeenCalledTimes(callsOfPeriod);
    expect(categories).toHaveBeenCalledTimes(callsOfCategories);
  });

  it('CA-RF43-F41 un rango sin movimientos dice «No hay movimientos en este periodo.» sin filas ni «0 %»', async () => {
    range.mockResolvedValue(emptyRange(FROM, TO));
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));

    await screen.findByText(TITLE_RANGE);
    await act(async () => {});
    // El aviso está dentro del bloque de indicadores, entre su título y el de «Ingresos vs egresos»
    // (las otras tarjetas, con periodo vacío, dicen lo mismo más abajo)
    expect(textsOfBlock(textsInOrder(), TITLE_RANGE, 'Ingresos vs egresos')).toContain(
      NO_MOVEMENTS,
    );
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    expect(screen.queryByText(/0 %/)).toBeNull();
    expect(screen.getByText(TITLE_RANGE)).toBeOnTheScreen();
  });
});

describe('Indicadores del rango en Reportes: independiente de las otras tarjetas', () => {
  it('CA-RF43-F42 si el bloque falla, las otras tarjetas se ven con sus datos', async () => {
    range.mockRejectedValue(new ApiError(500, 'x'));
    period.mockResolvedValue({ ...EMPTY_PERIOD, income: 100, expenses: 50 });
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));

    expect(await screen.findByText(FAILED)).toBeOnTheScreen();
    expect(
      await screen.findByRole('image', { name: 'Ingresos de $100 y egresos de $50' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF43-F42 si otra tarjeta falla, el bloque se ve con sus datos y «Reintentar» de la otra no pide los indicadores', async () => {
    period.mockRejectedValue(new ApiError(500, 'x'));
    await render(<Reports />);
    await fireEvent.press(tab('Rango'));
    await rowOf('Ingreso propio', '$ 3.000.000');
    range.mockClear();

    const retries = screen.getAllByRole('button', { name: 'Reintentar' });
    await fireEvent.press(retries[0]);

    expect(range).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Ingreso propio, $ 3.000.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F42 «Ingresos vs egresos» sigue sin mostrar el dinero recibido: solo lo dice el bloque, una vez', async () => {
    period.mockResolvedValue({ ...EMPTY_PERIOD, income: 100, expenses: 50, borrowedMoney: 500000 });
    await showRange(WITH_CONTRIBUTIONS_RANGE, '$ 3.500.000');

    expect(
      await screen.findByRole('image', { name: 'Ingresos de $100 y egresos de $50' }),
    ).toBeOnTheScreen();
    expect(screen.getAllByText('Dinero recibido')).toHaveLength(1);
    expect(screen.queryByText('$ 500.000')).toBeNull();
  });
});

describe('Indicadores del rango en Reportes: accesibilidad', () => {
  it('CA-RF43-F45 el título se anuncia como encabezado y cada fila como una sola frase con su valor', async () => {
    await showRange(WITH_CONTRIBUTIONS_RANGE, '$ 3.500.000');

    const heading =
      screen.queryByRole('heading', { name: TITLE_RANGE }) ??
      screen.queryByRole('header', { name: TITLE_RANGE });
    expect(heading).toBeOnTheScreen();
    expect(screen.getByLabelText('Ingreso propio, $ 3.500.000')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${LEFT_RANGE}, $ 1.244.340`)).toBeOnTheScreen();
  });
});
