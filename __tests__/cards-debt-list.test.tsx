import Cards from '@/app/cards';
import { getCard, getProjection, listCards, type Card } from '@/lib/api/cards';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { AMEX, VISA, withDebtData } from './helpers/cards-data';
import { button, textOfScreen } from './helpers/cards';

// Cada fila de «Mis tarjetas» con su deuda y sus días (criteria/05-card-debt.md, CA-RF48-F14 y F15). Las tarjetas se
// simulan en el borde del adaptador. El total de arriba («Deuda total en tarjetas») se prueba en
// cards-debt-total.test.tsx; aquí no se simula (sin sesión, esa consulta falla en silencio).
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush }),
  useLocalSearchParams: () => require('./helpers/router-mock').params,
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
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

const listMock = jest.mocked(listCards);

const WITH_BOTH = withDebtData(VISA, {
  id: 'c-1',
  totalDebt: 1234567.89,
  cutoffDay: 15,
  paymentDay: 28,
});
const ONLY_CUTOFF = withDebtData(AMEX, { id: 'c-2', totalDebt: 650000.4, cutoffDay: 5 });
const ONLY_PAYMENT = withDebtData(AMEX, {
  id: 'c-3',
  name: 'Nu',
  effectiveAnnualRate: 0.2,
  totalDebt: 0,
  paymentDay: 20,
});
const WITHOUT_DAYS = withDebtData(VISA, {
  id: 'c-4',
  name: 'Davivienda',
  effectiveAnnualRate: 0.3,
  totalDebt: 300000,
});
const ROWS: [string, Card, string, string | null][] = [
  // [nombre accesible (D11), tarjeta, deuda a la derecha, días bajo la tasa]
  [
    'Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 1.234.568, Corte 15 · Pago 28',
    WITH_BOTH,
    '$ 1.234.568',
    'Corte 15 · Pago 28',
  ],
  ['Amex, Tasa 24,21 % E.A., Deuda $ 650.000, Corte 5', ONLY_CUTOFF, '$ 650.000', 'Corte 5'],
  ['Nu, Tasa 20 % E.A., Deuda $ 0, Pago 20', ONLY_PAYMENT, '$ 0', 'Pago 20'],
  ['Davivienda, Tasa 30 % E.A., Deuda $ 300.000', WITHOUT_DAYS, '$ 300.000', null],
];

const setWidth = (width: number) => {
  const metrics = { width, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

async function show() {
  listMock.mockResolvedValue(ROWS.map(([, card]) => card));
  await render(<Cards />);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
}

beforeEach(() => {
  mockPush.mockClear();
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  setWidth(360);
});
afterAll(() => setWidth(360));

describe.each([
  ['móvil', 360],
  ['escritorio', 1280],
])('Mis tarjetas en %s: la deuda y los días de cada fila', (_screen, width) => {
  beforeEach(() => setWidth(width));

  it.each(ROWS)(
    'CA-RF48-F14 la fila «%s» muestra su deuda a la derecha y, si hay, sus días bajo la tasa',
    async (name, _card, debt, days) => {
      await show();

      const row = within(button(name));
      expect(row.getByText(debt)).toBeOnTheScreen();
      if (days) expect(row.getByText(days)).toBeOnTheScreen();
      else expect(row.queryByText(/Corte|Pago/)).toBeNull();
    },
  );

  it('CA-RF48-F14 la deuda sale redondeada al peso, con 0 muestra «$ 0» y no hay «null», «undefined» ni «NaN»', async () => {
    await show();

    expect(screen.getByText('$ 1.234.568')).toBeOnTheScreen();
    expect(screen.getByText('$ 650.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(/\bnull\b|undefined|NaN/);
    expect(screen.queryByText('$ 1.234.567')).toBeNull();
    expect(screen.queryByText('$ 650.001')).toBeNull();
  });

  it('CA-RF48-F14 conserva el orden en que llegan las tarjetas', async () => {
    await show();

    const text = textOfScreen();
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('Amex'));
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf('Nu'));
    expect(text.indexOf('Nu')).toBeLessThan(text.indexOf('Davivienda'));
  });

  it.each(ROWS)(
    'CA-RF48-F15 la fila «%s» se anuncia con su nombre, su tasa, su deuda y sus días, en ese orden',
    async (name) => {
      await show();

      expect(screen.getAllByRole('button', { name })).toHaveLength(1);
    },
  );

  it('CA-RF48-F15 tocar la fila sigue abriendo el detalle de esa tarjeta', async () => {
    await show();

    await fireEvent.press(button(ROWS[2][0]));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/cards/[id]',
      params: { id: 'c-3', name: 'Nu' },
    });
  });
});
