import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  type ProjectedMonth,
} from '@/lib/api/cards';
import { screen } from '@testing-library/react-native';
import {
  BEFORE_OF_FIRST_PAYMENT,
  WITH_INSTALLMENTS,
  leaveToday,
  setToday,
  rowsOfMonths,
  hasText,
  month,
  showDetail,
  flat,
  serveDetail,
  ONLY_CHARGES,
  TEXT,
} from './helpers/card-detail';
import { resetRouter } from './helpers/router-mock';

// Detalle de la tarjeta: lo que queda por pagar y los meses siguientes (criterios/05-detalle-de-tarjeta.md,
// CA-RF31-F01 y F03 a F07 y F09). El cambio de mes (F02 y F08) está en detalle-tarjeta-meses.test.tsx. El backend
// se simula en el borde del adaptador. Hoy es el 19 de noviembre de 2026.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
  listCardPayments: jest.fn(),
  createCardPayment: jest.fn(),
  deleteCardPayment: jest.fn(),
}));

beforeEach(() => {
  setToday();
  resetRouter();
  jest.mocked(listCards).mockReset();
  jest.mocked(createCard).mockReset();
  jest.mocked(updateCard).mockReset();
  jest.mocked(deleteCard).mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

const NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
/** `cantidad` meses seguidos desde `desde` (YYYY-MM), con cuotas y cargos fijos iguales en todos. */
function monthsConsecutive(from: string, quantity: number): ProjectedMonth[] {
  const [year, number] = from.split('-').map(Number);
  return Array.from({ length: quantity }, (_, i) => {
    const index = year * 12 + (number - 1) + i;
    const period = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
    return month(period, 100000, 20000, 120000, 0);
  });
}
const inWords = (period: string) =>
  `${NAMES[Number(period.slice(5, 7)) - 1]} ${period.slice(0, 4)}`;

describe('Detalle de la tarjeta: "Te queda por pagar después de este mes"', () => {
  it('CA-RF31-F01 muestra lo que queda por pagar redondeado al peso y la nota de que son cuotas con intereses, sin cargos fijos', async () => {
    await showDetail();

    expect(screen.getByText('Te queda por pagar después de este mes')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.766.529')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.noteOfBalance)).toBeOnTheScreen();
  });

  it('CA-RF31-F01 con "$ 0" por pagar muestra el mismo bloque con "$ 0"', async () => {
    await showDetail({ projection: (period) => ({ ...ONLY_CHARGES, month: period }) });

    expect(screen.getByText('Te queda por pagar después de este mes')).toBeOnTheScreen();
    expect(screen.getByLabelText('Te queda por pagar después de este mes, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.noteOfBalance)).toBeOnTheScreen();
  });

  it('CA-RF31-F01 en el mes antes del primer pago muestra "$ 1.437.626" por pagar', async () => {
    await showDetail({
      projection: (period) => ({ ...BEFORE_OF_FIRST_PAYMENT, month: period }),
    });

    expect(screen.getByText('$ 1.437.626')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Te queda por pagar después de este mes, $ 1.437.626'),
    ).toBeOnTheScreen();
  });

  it('CA-RF31-F01 lo que queda por pagar es el del backend, no la suma de las filas de abajo', async () => {
    await showDetail({
      projection: (period) => ({ ...WITH_INSTALLMENTS, month: period, outstandingBalance: 4321 }),
    });

    expect(screen.getByText('$ 4.321')).toBeOnTheScreen();
    expect(hasText('$ 1.766.529')).toBe(false);
  });
});

describe('Detalle de la tarjeta: "Próximos meses"', () => {
  it('CA-RF31-F03 muestra el encabezado y una fila por mes, en el mismo orden en que llegaron', async () => {
    await showDetail();

    expect(screen.getByText('Próximos meses')).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 264.543')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 209.543 · Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.getByText('febrero 2027')).toBeOnTheScreen();
    expect(screen.getAllByText('$ 174.802')).toHaveLength(2);
    expect(screen.getAllByText('Cuotas $ 119.802 · Cargos fijos $ 55.000')).toHaveLength(2);
    const text = flat();
    expect(text.indexOf('Próximos meses')).toBeLessThan(text.indexOf('diciembre 2026'));
    expect(text.indexOf('diciembre 2026')).toBeLessThan(text.indexOf('enero 2027'));
    expect(text.indexOf('enero 2027')).toBeLessThan(text.indexOf('febrero 2027'));
    expect(rowsOfMonths()).toHaveLength(3);
  });

  it('CA-RF31-F03 no reordena: si el backend manda los meses en otro orden, se ven en ese orden', async () => {
    const [dec, jan, feb] = WITH_INSTALLMENTS.projection;
    await showDetail({
      projection: (period) => ({
        ...WITH_INSTALLMENTS,
        month: period,
        projection: [feb, dec, jan],
      }),
    });

    expect(rowsOfMonths().map((row) => row.split(',')[0])).toEqual([
      'febrero 2027',
      'diciembre 2026',
      'enero 2027',
    ]);
  });

  it('CA-RF31-F03 no hay una fila del mes de referencia, ni un total de todos los meses, ni vencimientos', async () => {
    await showDetail();

    // "noviembre 2026" solo está en el selector: el mes de referencia ya está arriba, en "Este mes pagas"
    expect(screen.getAllByText('noviembre 2026')).toHaveLength(1);
    expect(rowsOfMonths().some((row) => row.startsWith('noviembre 2026'))).toBe(false);
    expect(flat()).not.toMatch(/vence|vencimiento|todos los meses|suma de los meses/i);
    // Las cifras por mes del backend que no se piden en este paquete tampoco se muestran
    expect(hasText('$ 239.604')).toBe(false);
    expect(hasText('$ 119.802')).toBe(false);
  });

  it('CA-RF31-F04 cada fila se redondea al peso y no calcula nada: muestra el total que manda el backend', async () => {
    await showDetail({
      projection: (period) => ({
        ...WITH_INSTALLMENTS,
        month: period,
        projection: [
          month('2026-12', 209543.21823395, 55000, 264543.21823395, 0),
          month('2027-01', 100000, 20000, 150000, 0),
        ],
      }),
    });

    expect(screen.getByText('$ 264.543')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 209.543 · Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 150.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 100.000 · Cargos fijos $ 20.000')).toBeOnTheScreen();
    expect(hasText('$ 120.000')).toBe(false);
    const text = flat();
    expect(text).not.toMatch(/\$ [\d.]*,/);
    expect(text).not.toMatch(/NaN/);
  });

  it('CA-RF31-F05 un mes sin cuotas entre medias no se omite, y un mes todo en cero se ve con "$ 0"', async () => {
    await showDetail({
      projection: (period) => ({
        ...WITH_INSTALLMENTS,
        month: period,
        projection: [
          month('2027-01', 0, 55000, 55000, 83478.247168),
          month('2027-02', 83478.247168, 55000, 138478.247168, 0),
          month('2027-03', 0, 0, 0, 0),
        ],
      }),
    });

    expect(rowsOfMonths()).toEqual([
      'enero 2027, total $ 55.000',
      'febrero 2027, total $ 138.478',
      'marzo 2027, total $ 0',
    ]);
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.getByText('$ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 0 · Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 83.478 · Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('marzo 2027')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 0 · Cargos fijos $ 0')).toBeOnTheScreen();
  });

  it('CA-RF31-F06 sin meses siguientes no hay encabezado, ni filas, ni aviso de "sin meses"; lo demás sigue visible', async () => {
    await showDetail({ projection: (period) => ({ ...ONLY_CHARGES, month: period }) });

    expect(screen.queryByText('Próximos meses')).toBeNull();
    expect(rowsOfMonths()).toEqual([]);
    expect(flat()).not.toMatch(/sin meses|no hay meses|próximos/i);
    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 55.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.byPayThisMonth)).toBeOnTheScreen();
  });

  it('CA-RF31-F07 una lista larga se ve completa, sin paginar: 60 filas de diciembre 2026 a noviembre 2031', async () => {
    await showDetail({
      projection: (period) => ({
        ...WITH_INSTALLMENTS,
        month: period,
        projection: monthsConsecutive('2026-12', 60),
      }),
    });

    const rows = rowsOfMonths();
    expect(rows).toHaveLength(60);
    expect(rows[0]).toBe('diciembre 2026, total $ 120.000');
    expect(rows[1]).toBe('enero 2027, total $ 120.000');
    expect(rows[59]).toBe('noviembre 2031, total $ 120.000');
    expect(rows.map((row) => row.split(',')[0])).toEqual(
      monthsConsecutive('2026-12', 60).map((m) => inWords(m.month)),
    );
    expect(flat()).not.toMatch(/ver más|ver menos|cargar más|siguiente página/i);
    expect(screen.queryByRole('button', { name: /ver más|más meses/i })).toBeNull();
  });

  it('CA-RF31-F09 cada fila se anuncia como una sola frase con su mes y su total, en el orden de la lista', async () => {
    await showDetail();

    expect(screen.getByLabelText('diciembre 2026, total $ 264.543')).toBeOnTheScreen();
    expect(screen.getByLabelText('enero 2027, total $ 174.802')).toBeOnTheScreen();
    expect(screen.getByLabelText('febrero 2027, total $ 174.802')).toBeOnTheScreen();
    expect(rowsOfMonths()).toEqual([
      'diciembre 2026, total $ 264.543',
      'enero 2027, total $ 174.802',
      'febrero 2027, total $ 174.802',
    ]);
    expect(screen.getByText('Próximos meses')).toBeOnTheScreen();
  });

  it('CA-RF31-F03 las filas no son botones: no se tocan', async () => {
    await showDetail();

    expect(screen.queryByRole('button', { name: /^diciembre 2026, total/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^enero 2027, total/ })).toBeNull();
  });
});
