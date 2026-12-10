import { ApiError } from '@/lib/api/client';
import type { MonthInstallment, CardProjection } from '@/lib/api/cards';
import { formatPesos } from '@/lib/utils/money';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BEFORE_OF_FIRST_PAYMENT,
  WITH_INSTALLMENTS,
  leaveToday,
  renderDetail,
  setToday,
  hasButton,
  hasLoading,
  showDetail,
  paymentsRequested,
  projectionRequested,
  serveDetail,
  ONLY_CHARGES,
  cardRequested,
  TEXT,
  EMPTY,
} from './helpers/card-detail';
import {
  openSheet,
  writeValue,
  saveAndConfirm,
  paymentRegisteredOf,
  registerPaymentMock,
} from './helpers/card-payment';
import { resetRouter, router, returnOnFocus } from './helpers/router-mock';
import { button, pending, textsInOrder } from './helpers/cards';

// Las cuotas por compra en el detalle de la tarjeta (criterios/05-cuotas-pendientes.md). Salen del `detalle` de la
// proyección que la pantalla ya pide. El backend se simula en el borde del adaptador. Hoy es el 19 de noviembre de
// 2026.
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
  registerPaymentMock().mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

const installment = (
  purchaseId: string,
  description: string,
  installmentNumber: number,
  totalInstallments: number,
  value: number,
  type: MonthInstallment['type'] = 'PURCHASE',
): MonthInstallment => ({
  purchaseId,
  description,
  type,
  installmentNumber,
  totalInstallments,
  installment: value,
});

const FOUR = [
  installment('c-1', 'Mercado', 2, 6, 45000),
  installment('c-2', 'Tenis', 1, 3, 83478.247168),
  installment('c-3', 'Gasolina', 1, 1, 80000),
  installment('c-4', 'Avance en efectivo', 3, 12, 119802.133172, 'CASH_ADVANCE'),
];

const PHRASES = [
  'Mercado, cuota 2 de 6, $ 45.000',
  'Tenis, cuota 1 de 3, $ 83.478',
  'Gasolina, pago único, $ 80.000',
  'Avance en efectivo, cuota 3 de 12, $ 119.802',
];

/** Las cuatro filas como se leen en pantalla: título y valor, sin nada entre una y otra. */
const ROWS_VISIBLE =
  'Mercado · cuota 2/6$ 45.000' +
  'Tenis · cuota 1/3$ 83.478' +
  'Gasolina · pago único$ 80.000' +
  'Avance en efectivo · cuota 3/12$ 119.802';

const TITLE = 'Cuotas de este mes';

/** La respuesta de CON_CUOTAS (u otra) con ese `detalle`, para el mes que se pida. */
const withItem =
  (details: MonthInstallment[], rest: Partial<CardProjection> = {}) =>
  (month: string): CardProjection => ({ ...WITH_INSTALLMENTS, ...rest, month, details });

/** Todo el texto seguido, sin separadores: no importa en cuántos trozos se escriba cada línea. */
const run = () => textsInOrder().join('');
/** Las filas de las cuotas, como las anuncia un lector de pantalla. */
const rows = () =>
  screen
    .queryAllByLabelText(/, (cuota \d+ de \d+|pago único), \$ /)
    .map((row) => row.props.accessibilityLabel as string);
const hasSection = () => screen.queryByText(/^Cuotas de /) !== null;

describe('Las cuotas del mes, compra por compra', () => {
  it('CA-RF30-F38 ve "Cuotas de este mes" y una fila por compra con su título y su valor, entre lo que queda por pagar y "Próximos meses"', async () => {
    await showDetail({ projection: withItem(FOUR) });

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    for (const text of [
      'Mercado · cuota 2/6',
      '$ 45.000',
      'Tenis · cuota 1/3',
      '$ 83.478',
      'Gasolina · pago único',
      '$ 80.000',
      'Avance en efectivo · cuota 3/12',
      '$ 119.802',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    // El lugar, el orden y que cada fila no tiene segunda línea
    expect(run()).toContain(`${TEXT.noteOfBalance}${TITLE}${ROWS_VISIBLE}${TEXT.next}`);
    expect(run()).not.toMatch(/vence|cuotas pendientes/i);
    // Lo de antes no cambia de orden
    const positions = [TEXT.thisMonth, 'Este mes has pagado', TEXT.byPayThisMonth, TITLE].map(
      (part) => run().indexOf(part),
    );
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('CA-RF30-F38 sin meses siguientes la sección se ve igual', async () => {
    await showDetail({ projection: withItem(FOUR, { outstandingBalance: 0, projection: [] }) });

    expect(run()).toContain(`${TEXT.noteOfBalance}${TITLE}${ROWS_VISIBLE}`);
    expect(screen.queryByText(TEXT.next)).toBeNull();
  });

  it('CA-RF30-F39 una compra a una sola cuota dice "pago único" y un avance se ve como una fila más', async () => {
    await showDetail({ projection: withItem(FOUR) });

    expect(screen.getByText('Gasolina · pago único')).toBeOnTheScreen();
    expect(screen.getByText('Avance en efectivo · cuota 3/12')).toBeOnTheScreen();
    expect(run()).not.toMatch(/cuota 1\/1/);
    expect(run()).not.toMatch(/CASH_ADVANCE|PURCHASE/);
  });

  it('CA-RF30-F39 un avance con descripción propia se ve con ella, sin etiquetas añadidas', async () => {
    await showDetail({
      projection: withItem([installment('a-1', 'Para el arriendo', 1, 1, 500000, 'CASH_ADVANCE')]),
    });

    expect(run()).toContain(`${TITLE}Para el arriendo · pago único$ 500.000${TEXT.next}`);
    expect(run()).not.toMatch(/avance/i);
  });

  it('CA-RF30-F40 se ven las 30 filas en el orden del backend, las repetidas por separado y sin paginar', async () => {
    const thirty = Array.from({ length: 30 }, (_, i) =>
      // Nombres y valores salteados a propósito: ni alfabético ni de mayor a menor
      installment(`c-${i}`, `Compra ${(i * 7) % 30}`, 1, 3, 1000 + ((i * 11) % 30)),
    );
    thirty[4] = installment('repetida-1', 'Mercado', 2, 6, 45000);
    thirty[20] = installment('repetida-2', 'Mercado', 2, 6, 45000);

    await showDetail({ projection: withItem(thirty) });

    const expected = thirty.map(
      (c) =>
        `${c.description}, cuota ${c.installmentNumber} de ${c.totalInstallments}, $ ${formatPesos(c.installment)}`,
    );
    expect(rows()).toEqual(expected);
    expect(screen.getAllByText('Mercado · cuota 2/6')).toHaveLength(2);
    expect(screen.queryByText(/ver más|cargar más|página/i)).toBeNull();
  });

  it('CA-RF30-F41 una descripción de 200 caracteres se ve completa, con su número de cuota y su valor', async () => {
    const long = 'Compra de cosas para la casa '.repeat(7).slice(0, 199) + 'Z';
    expect(long).toHaveLength(200);

    await showDetail({ projection: withItem([installment('c-1', long, 2, 6, 45000)]) });

    const title = screen.getByText(`${long} · cuota 2/6`);
    expect(title).toBeOnTheScreen();
    // Sin recorte: el texto no se limita a un número de líneas
    expect(title.props.numberOfLines).toBeUndefined();
    expect(screen.getByText('$ 45.000')).toBeOnTheScreen();
    expect(run()).not.toMatch(/…|\.\.\./);
  });

  it('CA-RF30-F42 cada valor se redondea al peso y la pantalla no suma ni corrige la diferencia', async () => {
    await showDetail({
      projection: withItem(
        [
          installment('c-1', 'Mercado', 2, 6, 100000.4),
          installment('c-2', 'Tenis', 1, 3, 100000.4),
        ],
        {
          installments: 200000.8,
          fixedCharges: 0,
          total: 200000.8,
          outstandingBalance: 0,
          projection: [],
          difference: -200000.8,
        },
      ),
    });

    expect(rows()).toEqual(['Mercado, cuota 2 de 6, $ 100.000', 'Tenis, cuota 1 de 3, $ 100.000']);
    expect(screen.getByText('Cuotas $ 200.001')).toBeOnTheScreen();
    expect(run()).toContain(`${TITLE}Mercado · cuota 2/6$ 100.000Tenis · cuota 1/3$ 100.000`);
    expect(run()).not.toContain('$ 200.000');
    expect(run()).not.toMatch(/\$ [\d.]*,|NaN|ajuste/i);
  });

  it.each([
    ['con solo cargos fijos', ONLY_CHARGES],
    ['antes del primer pago', BEFORE_OF_FIRST_PAYMENT],
    ['con la tarjeta sin nada', EMPTY],
  ])(
    'CA-RF30-F43 %s no hay sección, ni filas, ni un aviso de "sin cuotas"',
    async (_case, base) => {
      await showDetail({ projection: (month) => ({ ...base, month, details: [] }) });

      expect(hasSection()).toBe(false);
      expect(rows()).toEqual([]);
      expect(screen.queryByText(/sin cuotas|no (tienes|hay) cuotas/i)).toBeNull();
    },
  );

  it('CA-RF30-F43 los cargos fijos nunca son filas: siguen sumados en la línea "Cargos fijos"', async () => {
    await showDetail({ projection: withItem(FOUR) });

    expect(rows()).toEqual(PHRASES);
    expect(screen.getByText('Cargos fijos $ 55.000')).toBeOnTheScreen();
  });
});

describe('Las cuotas del mes frente a los pagos y las recargas', () => {
  it('CA-RF30-F44 registrar un pago por todo lo estimado no marca ni quita filas', async () => {
    let paid = false;
    registerPaymentMock().mockImplementation(async () => {
      paid = true;
      return paymentRegisteredOf({ value: 346270 }, { paid: 346270.05016469, difference: 0 });
    });
    await showDetail({
      projection: (month) =>
        withItem(FOUR, paid ? { paid: WITH_INSTALLMENTS.total, difference: 0 } : {})(month),
    });
    expect(rows()).toEqual(PHRASES);

    await openSheet();
    await writeValue('346270');
    await saveAndConfirm();
    await fireEvent.press(button('Listo'));

    expect(await screen.findByText('Pagaste justo lo estimado')).toBeOnTheScreen();
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(rows()).toEqual(PHRASES);
    expect(run()).toContain(`${TITLE}${ROWS_VISIBLE}${TEXT.next}`);
    expect(run()).not.toMatch(/\bpagada\b|pendiente|✓|✔/i);
  });

  it('CA-RF30-F44 si al volver a la pantalla llega otro detalle, las filas son las nuevas', async () => {
    await showDetail({ projection: withItem(FOUR) });
    expect(rows()).toEqual(PHRASES);
    projectionRequested().mockImplementation(async (_id, month) =>
      withItem([installment('c-9', 'Nevera', 1, 12, 150000)])(month),
    );

    await returnOnFocus();

    expect(await screen.findByText('Nevera · cuota 1/12')).toBeOnTheScreen();
    expect(rows()).toEqual(['Nevera, cuota 1 de 12, $ 150.000']);
  });

  it('CA-RF30-F45 con error y mientras carga no hay sección; al reintentar aparece, sin consultas nuevas', async () => {
    const fetchOriginal = globalThis.fetch;
    const network = jest.fn();
    globalThis.fetch = network as unknown as typeof fetch;
    const second = pending<CardProjection>();
    projectionRequested()
      .mockRejectedValueOnce(new ApiError(500, 'x'))
      .mockReturnValueOnce(second.promise);

    await renderDetail();
    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(hasSection()).toBe(false);
    expect(rows()).toEqual([]);

    await fireEvent.press(button('Reintentar'));
    expect(hasLoading()).toBe(true);
    expect(hasSection()).toBe(false);
    expect(rows()).toEqual([]);

    await act(async () => second.resolvePromise(withItem(FOUR)('2026-11')));

    await waitFor(() => expect(rows()).toEqual(PHRASES));
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(network).not.toHaveBeenCalled();
    globalThis.fetch = fetchOriginal;
  });

  it('CA-RF30-F46 cada fila se anuncia como una sola frase', async () => {
    await showDetail({ projection: withItem(FOUR) });

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(rows()).toEqual(PHRASES);
    for (const phrase of PHRASES) {
      expect(screen.getByLabelText(phrase)).toHaveProp('accessible', true);
    }
  });

  it('CA-RF30-F46 las filas no son botones: tocarlas no hace nada', async () => {
    await showDetail({ projection: withItem(FOUR) });
    const row = screen.getByText('Mercado · cuota 2/6');

    await fireEvent.press(row);
    await act(async () => {});

    expect(hasButton(PHRASES[0])).toBe(false);
    expect(screen.queryByRole('button', { name: /Mercado/ })).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Nuevo pago')).toBeNull();
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(registerPaymentMock()).not.toHaveBeenCalled();
  });

  it('CA-RF30-F47 si la respuesta no trae `detalle`, el detalle se ve como antes, sin la sección ni avisos', async () => {
    await showDetail({
      projection: (month) => {
        const withoutDetail: Record<string, unknown> = { ...WITH_INSTALLMENTS, month };
        delete withoutDetail.details;
        return withoutDetail as unknown as CardProjection;
      },
    });

    expect(screen.getByLabelText('Este mes pagas, $ 346.270')).toBeOnTheScreen();
    expect(screen.getByLabelText('Este mes has pagado, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.byPayThisMonth)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.next)).toBeOnTheScreen();
    expect(hasSection()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Las cuotas de otros meses', () => {
  const MARKET_3 = [installment('c-1', 'Mercado', 3, 6, 45000)];

  it('CA-RF31-F10 al pasar de mes no quedan filas del anterior y la sección es la del mes nuevo', async () => {
    await showDetail({ projection: withItem(FOUR) });
    expect(rows()).toEqual(PHRASES);
    const december = pending<CardProjection>();
    projectionRequested().mockReturnValueOnce(december.promise);

    await fireEvent.press(button('Mes siguiente'));

    expect(hasLoading()).toBe(true);
    expect(rows()).toEqual([]);
    expect(hasSection()).toBe(false);

    await act(async () => december.resolvePromise(withItem(MARKET_3)('2026-12')));

    expect(await screen.findByText('Cuotas de diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('Mercado · cuota 3/6')).toBeOnTheScreen();
    expect(rows()).toEqual(['Mercado, cuota 3 de 6, $ 45.000']);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('CA-RF31-F10 en un mes pasado el encabezado nombra el mes', async () => {
    await showDetail({
      projection: (month) => withItem(month === '2026-10' ? MARKET_3 : FOUR)(month),
    });

    await fireEvent.press(button('Mes anterior'));

    expect(await screen.findByText('Cuotas de octubre 2026')).toBeOnTheScreen();
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
