import { ApiError } from '@/lib/api/client';
import {
  listCardPayments,
  getProjection,
  getCard,
  type ProjectedMonth,
  type CardPayment,
  type CardProjection,
} from '@/lib/api/cards';
import { render, screen, waitFor } from '@testing-library/react-native';
import { AMEX, AMEX_ID, VISA, VISA_ID, type createServerOfCards } from './cards-data';
import { setRouteParams } from './router-mock';
import { button, textsInOrder } from './cards';

// Ayudas compartidas por las pruebas del detalle de la tarjeta (criteria/05-detalle-de-tarjeta.md). No son
// pruebas: Jest solo corre los archivos *.test.ts(x). Los `jest.mock` no se pueden compartir: cada archivo de
// prueba simula `expo-router` (ver ./router-mock) y `@/lib/api/cards` con, al menos, `listCards`,
// `getCard`, `getProjection`, `createCard`, `updateCard`, `deleteCard`, `listCardPayments`,
// `createCardPayment` y `deleteCardPayment` (criteria/05-pago-de-tarjeta.md: el detalle también pide los pagos del mes).

export { VISA, VISA_ID };

// --- Hoy es el 19 de noviembre de 2026 (reloj simulado: solo la fecha; los temporizadores siguen siendo reales) ---

export const TODAY = new Date(2026, 10, 19, 12);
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
export const setToday = () => jest.useFakeTimers({ now: TODAY, doNotFake: [...NO_FAKE] });
export const leaveToday = () => jest.useRealTimers();

// --- Lo que responde el backend (cifras del escenario base, recortadas; la pantalla no verifica que cuadren) ---

export function month(
  period: string,
  installments: number,
  fixedCharges: number,
  total: number,
  outstandingBalance = 0,
): ProjectedMonth {
  return { month: period, installments, fixedCharges, total, outstandingBalance };
}

/**
 * Lo que responde la proyección. Si el caso no habla de pagos, `pagado` es 0 y `diferencia` es `-total`
 * (criteria/05-pago-de-tarjeta.md); la pantalla no verifica que cuadren.
 */
export function projectionOf(period: string, rest: Partial<CardProjection> = {}): CardProjection {
  const base = {
    cardId: VISA_ID,
    month: period,
    installments: 0,
    fixedCharges: 0,
    total: 0,
    outstandingBalance: 0,
    projection: [],
    details: [],
    paid: 0,
    ...rest,
  };
  return { ...base, difference: rest.difference ?? base.paid - base.total };
}

export const WITH_INSTALLMENTS = projectionOf('2026-11', {
  installments: 291270.05016469,
  fixedCharges: 55000,
  total: 346270.05016469,
  outstandingBalance: 1766528.890201,
  projection: [
    month('2026-12', 209543.21823395, 55000, 264543.21823395, 239604.26634376),
    month('2027-01', 119802.13317188, 55000, 174802.13317188, 119802.13317188),
    month('2027-02', 119802.13317188, 55000, 174802.13317188, 0),
  ],
});
export const BEFORE_OF_FIRST_PAYMENT = projectionOf('2026-11', {
  outstandingBalance: 1437625.598063,
  projection: [
    month('2026-12', 119802.133172, 0, 119802.133172, 119802.133172),
    month('2027-01', 119802.133172, 0, 119802.133172, 0),
  ],
});
export const ONLY_CHARGES = projectionOf('2026-11', { fixedCharges: 55000, total: 55000 });
export const EMPTY = projectionOf('2026-11');

// Lo pagado frente a lo estimado (criteria/05-pago-de-tarjeta.md): el mismo total de CON_CUOTAS con distintos pagos
export const WITHOUT_PAYMENTS = WITH_INSTALLMENTS;
export const PAYMENT_PARTIAL = { ...WITH_INSTALLMENTS, paid: 100000, difference: -246270.05016469 };
export const PAYMENT_EXACT = { ...WITH_INSTALLMENTS, paid: 346270.05016469, difference: 0 };
export const PAYMENT_OF_MORE = { ...WITH_INSTALLMENTS, paid: 400000, difference: 53729.94983531 };
/** Un mes sin nada que pagar pero con un pago registrado. */
export const PAYMENT_WITHOUT_DEBT = projectionOf('2026-11', { paid: 50000, difference: 50000 });

/** Un pago registrado de "Visa Bancolombia" (lo que entrega `listCardPayments`, sin `comparison`). */
export const paymentOf = (id: string, partial: Partial<CardPayment> = {}): CardPayment => ({
  id,
  cardId: VISA_ID,
  value: 100000,
  date: '2026-11-15',
  paymentMethod: 'TRANSFER',
  description: 'Pago de tarjeta',
  createdAt: '2026-11-15T17:00:00.000Z',
  ...partial,
});
export const PAYMENT_3 = paymentOf('pago-3');
export const PAYMENT_2 = paymentOf('pago-2', {
  value: 50000,
  date: '2026-11-10',
  paymentMethod: 'CASH',
  description: 'Abono de la quincena',
  createdAt: '2026-11-10T17:00:00.000Z',
});

// --- Textos de la pantalla ---

export const TEXT = {
  loading: 'Cargando tu tarjeta',
  errorLoad: 'No pudimos cargar tu tarjeta. Inténtalo de nuevo en unos minutos.',
  isResourceGone: 'Esta tarjeta ya no existe.',
  empty:
    'No tienes pagos pendientes con esta tarjeta. Cuando registres compras a cuotas o cargos fijos, los verás aquí.',
  noteOfTotal: 'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.',
  noteOfBalance: 'Suma las cuotas que faltan, con sus intereses. No incluye los cargos fijos.',
  thisMonth: 'Este mes pagas',
  byPayThisMonth: 'Te queda por pagar después de este mes',
  next: 'Próximos meses',
};

// Lo que el usuario nunca debe leer (CA-RF30-F32)
export const TECHNICAL_OF_DETAIL =
  /outstandingBalance|saldo pendiente|proyecci[oó]n|fixedCharges|cardId|mes de referencia|\bnull\b|undefined|NaN|Infinity|\b(400|404|500)\b/i;

/** Lo que la API no da y la pantalla no debe mostrar (CA-RF30-F33). */
// CAMBIA con el paquete #131: «Deuda total» ya sale en el detalle (CA-RF48-F22); «Cupo disponible» y «Próximo pago
// estimado» solo salen con datos, y las tarjetas de estas pruebas no los traen.
export const WITHOUT_DATA_OF_THE_API =
  /cupo disponible|próximo pago estimado|vence|cuotas pendientes|marcar como pagada|\b\d{1,2} de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;

// --- El servidor simulado ---

type Server = ReturnType<typeof createServerOfCards>;
export type Options = {
  /** Si se da, la tarjeta sale de él (y deja de existir si se elimina). */
  server?: Server;
  /** Lo que responde la proyección para cada mes (por defecto, CON_CUOTAS con el mes pedido). */
  projection?: (period: string) => CardProjection | Promise<CardProjection>;
  /** Lo que responde `listCardPayments` para cada mes (por defecto, ninguno: `[]`). */
  payments?: (period: string | undefined) => CardPayment[] | Promise<CardPayment[]>;
};

/** Deja a `getCard`, `getProjection` y `listCardPayments` respondiendo bien (cada prueba cambia lo que necesite). */
export function serveDetail({ server, projection, payments }: Options = {}) {
  const response = projection ?? ((period: string) => ({ ...WITH_INSTALLMENTS, month: period }));
  jest
    .mocked(getCard)
    .mockReset()
    .mockImplementation(async (id) => {
      if (server) return server.getMock(id);
      return id === AMEX_ID ? { ...AMEX } : { ...VISA };
    });
  jest
    .mocked(getProjection)
    .mockReset()
    .mockImplementation(async (id, period) => {
      if (server && !server.items.some((t) => t.id === id)) {
        throw new ApiError(404, 'Tarjeta no encontrada');
      }
      return response(period);
    });
  jest
    .mocked(listCardPayments)
    .mockReset()
    .mockImplementation(async (id, period) => {
      if (server && !server.items.some((t) => t.id === id)) {
        throw new ApiError(404, 'Tarjeta no encontrada');
      }
      return payments ? payments(period) : [];
    });
}

export const cardRequested = () => jest.mocked(getCard);
export const projectionRequested = () => jest.mocked(getProjection);
export const paymentsRequested = () => jest.mocked(listCardPayments);
/** Los meses que se pidieron a la proyección, en orden. */
export const monthsRequested = () => projectionRequested().mock.calls.map(([, period]) => period);
/** Los meses que se pidieron a la lista de pagos, en orden. */
export const monthsOfPaymentsRequested = () =>
  paymentsRequested().mock.calls.map(([, period]) => period);

// --- La pantalla ---

/** El detalle se importa al usarlo: si todavía no existe, falla cada prueba que lo necesita y no todo el archivo. */
export function ScreenOfDetail() {
  const Screen = require('@/app/cards/[id]').default;
  return <Screen />;
}

export const paramsOfVisa = { id: VISA_ID, name: 'Visa Bancolombia' };

/** Dibuja el detalle (por defecto el de "Visa Bancolombia") sin esperar a nadie. */
export async function renderDetail(params: Record<string, string | undefined> = paramsOfVisa) {
  setRouteParams(params);
  await render(<ScreenOfDetail />);
}

/** Dibuja el detalle y espera a que lleguen la tarjeta y los pagos del mes. */
export async function showDetail(
  options: Options & { params?: Record<string, string | undefined> } = {},
) {
  serveDetail(options);
  await renderDetail(options.params);
  await waitLoad();
}

export async function waitLoad() {
  await screen.findByRole('button', { name: 'Editar tarjeta' });
  await waitFor(() => expect(screen.queryByLabelText(TEXT.loading)).toBeNull());
}

export const previous = () => button('Mes anterior');
export const next = () => button('Mes siguiente');
export const hasButton = (name: string) => screen.queryByRole('button', { name: name }) !== null;
export const hasLoading = () => screen.queryByLabelText(TEXT.loading) !== null;
export const hasText = (text: string | RegExp) => screen.queryByText(text) !== null;
/** Todo el texto de la pantalla en una línea. */
export const flat = () => textsInOrder().join(' | ');
/** La deuda total de la tarjeta de estas pruebas (VISA), como se ve en el detalle desde el paquete #131. */
export const DEBT_OF_VISA = '$ 1.234.568';
/** Lo mismo que `flat`, sin la deuda de la tarjeta: para mirar que no haya otros montos en pantalla. */
export const flatWithoutDebt = () => flat().replace(DEBT_OF_VISA, '');
/** Las filas de "Próximos meses", como las anuncia un lector de pantalla ("diciembre 2026, total $ 264.543"). */
export const rowsOfMonths = () =>
  screen
    .queryAllByLabelText(/^[a-záéíóú]+ \d{4}, total \$ /)
    .map((row) => row.props.accessibilityLabel as string);
