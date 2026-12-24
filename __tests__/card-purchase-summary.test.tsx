import NewTransaction from '@/app/new-transaction';
import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { listCards, getInstallmentPreview, createPurchase } from '@/lib/api/cards';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  reachOnSummary,
  AMEX_T,
  back,
  installmentOf,
  leaveClock,
  selectInstallments,
  toInstallments,
  toDate,
  purchaseToSummary as toSummary,
  OPTION,
  flat,
  TECHNICAL,
  TEXT,
  useClock,
  VISA_T,
} from './helpers/card-purchase';
import { NETWORK } from './helpers/cards';

// Resumen de la compra con tarjeta antes de guardar (criteria/05-compra-con-tarjeta.md, CA-RF27-F17 a F19 y la
// parte del resumen de CA-RF26-F26). Hoy es el 19 de noviembre de 2026 (reloj simulado).
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
  createCashAdvance: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const listMock = jest.mocked(listCards);
const installmentPreview = jest.mocked(getInstallmentPreview);
const buy = jest.mocked(createPurchase);
const categories = jest.mocked(listCategories);

beforeEach(() => {
  useClock();
  categories.mockReset().mockResolvedValue([FOOD]);
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  buy.mockReset();
});

afterEach(() => {
  leaveClock();
});

describe('Resumen de la compra con tarjeta', () => {
  it('CA-RF27-F17 muestra el valor, la categoría, el método, la fecha, la tarjeta, las cuotas, la cuota estimada y los meses del primer y del último pago', async () => {
    await reachOnSummary();

    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByText('Resumen')).toBeOnTheScreen();
    const text = flat();
    expect(text).toContain('Valor $ 1.254.700');
    expect(text).toContain('Categoría Alimentación');
    expect(text).toContain('Método Tarjeta crédito');
    expect(text).toContain('Fecha Hoy');
    expect(text).toContain('Tarjeta Visa Bancolombia');
    expect(text).toContain('Cuotas 12 cuotas');
    expect(text).toContain('Cuota estimada $ 119.802');
    expect(text).toContain('Primer pago diciembre 2026');
    expect(text).toContain('Último pago noviembre 2027');
    expect(text.indexOf('Método Tarjeta crédito')).toBeLessThan(
      text.indexOf('Tarjeta Visa Bancolombia'),
    );
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
  });

  it.each([
    ['2027-01', 'enero 2027'],
    ['2026-12', 'diciembre 2026'],
    ['2028-05', 'mayo 2028'],
  ])(
    'CA-RF27-F17 el último pago "%s" se escribe "%s", tal como lo respondió el backend',
    async (lastPaymentMonth, written) => {
      await reachOnSummary({ response: installmentOf(119802.1331718775, lastPaymentMonth) });

      expect(flat()).toContain(`Último pago ${written}`);
    },
  );

  it('CA-RF27-F17 el primer pago se escribe con el mes elegido, también al cambiar de año', async () => {
    await reachOnSummary({ months: 2, response: installmentOf(119802.1331718775, '2028-01') });

    expect(flat()).toContain('Primer pago enero 2027');
  });

  it('CA-RF27-F17 el último pago es el que respondió el backend, no uno deducido sumando meses', async () => {
    await reachOnSummary({ response: installmentOf(119802.1331718775, '2031-03') });

    expect(flat()).toContain('Último pago marzo 2031');
    expect(flat()).not.toContain('noviembre 2027');
  });

  it('CA-RF27-F18 con una cuota también muestra la cuota y el último pago', async () => {
    await reachOnSummary({
      card: OPTION.amex,
      value: '80000',
      installments: 1,
      months: 0,
      response: installmentOf(80000, '2026-11', {
        interestFreeSingleInstallment: true,
        appliedEffectiveAnnualRate: 0.2421,
      }),
    });

    const text = flat();
    expect(text).toContain('Valor $ 80.000');
    expect(text).toContain('Tarjeta Amex');
    expect(text).toContain('Cuotas 1 cuota');
    expect(text).not.toContain('1 cuotas');
    expect(text).toContain('Cuota estimada $ 80.000');
    expect(text).toContain('Primer pago noviembre 2026');
    expect(text).toContain('Último pago noviembre 2026');
  });

  it('CA-RF27-F19 si vuelve y cambia las cuotas, el resumen muestra la estimación nueva y nada de la anterior', async () => {
    await reachOnSummary();
    expect(flat()).toContain('Cuotas 12 cuotas');

    await fireEvent.press(back());
    await screen.findByText('¿Cuándo fue?');
    await fireEvent.press(back());
    await screen.findByText('¿Cuántas cuotas?');
    installmentPreview.mockResolvedValue(installmentOf(215000.7, '2027-05'));
    await selectInstallments(6);
    await toDate();
    await toSummary();

    const text = flat();
    expect(text).toContain('Cuotas 6 cuotas');
    expect(text).toContain('Cuota estimada $ 215.001');
    expect(text).toContain('Último pago mayo 2027');
    expect(text).not.toContain('12 cuotas');
    expect(text).not.toContain('119.802');
    expect(text).not.toContain('noviembre 2027');
  });
});

describe('Resumen de la compra con tarjeta: lenguaje y accesibilidad', () => {
  it('CA-RF26-F26 los pasos de cuotas, fecha y resumen hablan de tarjeta, cuotas, cuota estimada, primer pago y último pago, sin términos técnicos', async () => {
    installmentPreview.mockReset().mockResolvedValue(installmentOf(119802.1331718775, '2027-11'));
    await render(<NewTransaction />);
    await toInstallments();
    expect(flat()).not.toMatch(TECHNICAL);
    await selectInstallments(12);
    expect(flat()).not.toMatch(TECHNICAL);
    await toDate();
    expect(flat()).not.toMatch(TECHNICAL);
    await toSummary();

    expect(flat()).not.toMatch(TECHNICAL);
    expect(flat()).toMatch(/Tarjeta/);
    expect(flat()).toMatch(/cuotas/);
    expect(flat()).toMatch(/Cuota estimada/);
    expect(flat()).toMatch(/Primer pago/);
    expect(flat()).toMatch(/Último pago/);
  });

  it('CA-RF26-F26 los avisos de la cuota estimada se anuncian como alerta y no usan términos técnicos', async () => {
    installmentPreview.mockReset().mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<NewTransaction />);
    await toInstallments();

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorInstallment);
    expect(flat()).not.toMatch(TECHNICAL);

    installmentPreview.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK);
    expect(flat()).not.toMatch(TECHNICAL);
  });

  it('CA-RF26-F26 las opciones de cuotas se anuncian como "1 cuota", "3 cuotas", "6 cuotas", "12 cuotas" y "Otra", con su estado, y el selector del mes con "Mes anterior" y "Mes siguiente"', async () => {
    installmentPreview.mockReset().mockResolvedValue(installmentOf(5000));
    await render(<NewTransaction />);
    await toInstallments();

    for (const name of ['1 cuota', '3 cuotas', '6 cuotas', '12 cuotas', 'Otra']) {
      expect(screen.getByRole('button', { name: name })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: '1 cuota' })).toBeSelected();
    expect(screen.getByRole('button', { name: '3 cuotas' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Otra' }));
    expect(screen.getByRole('button', { name: 'Otra' })).toBeSelected();
    expect(screen.getByLabelText('Número de cuotas')).toBeOnTheScreen();
  });
});
