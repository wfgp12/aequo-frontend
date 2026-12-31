import NewTransaction from '@/app/new-transaction';
import {
  getInstallmentPreview,
  type CreditPurchase,
  type InstallmentPreview,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AMEX_ID, NO_DEBT_DATA, VISA_ID } from './cards-data';
import { button, textsInOrder } from './cards';
import { keys } from './amount';

// Ayudas compartidas por las pruebas de la compra con tarjeta y del avance en efectivo
// (criteria/05-compra-con-tarjeta.md). No son pruebas: Jest solo corre los archivos *.test.ts(x).
// Los `jest.mock` no se pueden compartir: cada archivo de prueba simula sus propios adaptadores.

export { AMEX_ID, VISA_ID };

const DATES = { createdAt: '2026-09-17T15:00:00.000Z', updatedAt: '2026-09-17T15:00:00.000Z' };

// Ojo: en estos criterios "Amex" tiene la cuota única sin interés y "Visa Bancolombia", no (al revés que en 5.1.3)
export const AMEX_T: Card = {
  id: AMEX_ID,
  name: 'Amex',
  effectiveAnnualRate: 0.2421,
  interestFreeSingleInstallment: true,
  ...NO_DEBT_DATA,
  totalDebt: 0,
  ...DATES,
};
export const VISA_T: Card = {
  id: VISA_ID,
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  ...NO_DEBT_DATA,
  totalDebt: 0,
  ...DATES,
};

export const FOOD = {
  id: 'cat-1',
  name: 'Alimentación',
  type: 'EXPENSE' as const,
  isDefault: true,
  systemKey: 'FOOD' as const,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

export const OPTION = {
  amex: 'Amex, Tasa 24,21 % E.A.',
  visa: 'Visa Bancolombia, Tasa 29,21 % E.A.',
};

export const TEXT = {
  loadingCards: 'Cargando tus tarjetas',
  errorCards: 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
  withoutCards: 'Todavía no tienes tarjetas. Agrega la primera para continuar.',
  calculating: 'Calculando tu cuota',
  errorInstallment: 'No pudimos calcular tu cuota. Inténtalo de nuevo.',
  rangeInstallments: 'Las cuotas van de 1 a 60.',
  note: 'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.',
  paymentSingle: '1 cuota: pago único, sin interés.',
  cardAlreadyDoesNotExist: 'Esta tarjeta ya no existe. Vuelve atrás y elige otra.',
  categoryAlreadyDoesNotExist: 'Esta categoría ya no existe. Vuelve atrás y elige otra.',
  errorPurchase: 'No pudimos guardar tu compra. Revisa los datos e inténtalo de nuevo.',
  processingPurchase:
    'Tu compra todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  errorCashAdvance: 'No pudimos guardar tu avance. Revisa los datos e inténtalo de nuevo.',
  processingCashAdvance:
    'Tu avance todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  borrowedMoney: 'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
};

// Palabras que el usuario nunca debe leer en estos pasos (RNF-04)
export const TECHNICAL =
  /effectiveAnnualRate|interestFreeSingleInstallment|cardId|firstPayment|lastPaymentMonth|idempoten|payload|amortiz|ApiError|NetworkError|internal server|CREDIT_CARD|BORROWED_MONEY|(?<![\d.,])(?:400|404|409|422|500)(?![\d.,])/i;

/** El tipo `CASH_ADVANCE` del backend, en mayúsculas (la palabra "avance" sí se puede leer). */
export const TYPE_CASH_ADVANCE = /CASH_ADVANCE/;

// --- Relojes simulados: hoy es el 19 de noviembre de 2026 y la espera de 400 ms de la cuota se controla a mano ---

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
] as const;

/** Congela la fecha y deja que la prueba adelante `setTimeout` (la espera de 400 ms) a su ritmo. */
export const useClock = () => jest.useFakeTimers({ now: TODAY, doNotFake: [...NO_FAKE] });
export const leaveClock = () => jest.useRealTimers();

/** Adelanta el reloj simulado y deja que se resuelvan las promesas pendientes. */
export const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });
export const empty = () => act(async () => {});

// --- Lo que se ve ---

/** Todo el texto de la pantalla en una línea: sirve para comprobar "etiqueta valor" sin importar cómo se parta en filas. */
export const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');

export const hasCalculating = () =>
  screen.queryByLabelText(TEXT.calculating) !== null ||
  screen.queryByText(TEXT.calculating) !== null;
export const hasEstimate = () => screen.queryByText(/Cuota estimada/) !== null;
export const hasNext = () => screen.queryByRole('button', { name: 'Siguiente' }) !== null;
export const next = () => button('Siguiente');
export const fieldInstallments = () => screen.getByLabelText('Número de cuotas');

/** El teclado del campo es numérico, sea con `keyboardType` o con `inputMode`. */
export const isNumeric = (field: { props: Record<string, unknown> }) =>
  [field.props.keyboardType, field.props.inputMode].some(
    (v) => v === 'number-pad' || v === 'numeric',
  );

// --- Recorridos (la pantalla ya está dibujada con sus adaptadores simulados) ---

export async function writeValue(value: string) {
  await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), keys(value));
  await fireEvent.press(screen.getByText('Siguiente'));
}

/** Registro de un egreso: valor y categoría "Alimentación", hasta "¿Cómo pagaste?". */
export async function toMethod(value = '1254700') {
  await writeValue(value);
  await fireEvent.press(await screen.findByLabelText('Alimentación'));
  await screen.findByText('¿Cómo pagaste?');
}

/** Toca "Tarjeta crédito" y espera la lista de tarjetas (con o sin tarjetas, se ve "+ Agregar tarjeta"). */
export async function toCards(value?: string) {
  await toMethod(value);
  await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
}

/** Elige la tarjeta y deja que llegue la primera estimación (la de 1 cuota, que se pide al llegar). */
export async function selectCard(option: string) {
  await fireEvent.press(button(option));
  await screen.findByText('¿Cuántas cuotas?');
  await empty();
}

export async function toInstallments(option = OPTION.visa, value?: string) {
  await toCards(value);
  await selectCard(option);
}

/** Toca una de las opciones fijas (3, 6 o 12) y espera los 400 ms y la respuesta. */
export async function selectInstallments(installments: number) {
  await fireEvent.press(button(`${installments} cuotas`));
  await wait(400);
}

export async function monthNext(times = 1) {
  for (let i = 0; i < times; i++) await fireEvent.press(button('Mes siguiente'));
}
export async function monthPrevious(times = 1) {
  for (let i = 0; i < times; i++) await fireEvent.press(button('Mes anterior'));
}

/** Desde las cuotas, con la estimación a la vista: "Siguiente" hasta la fecha. */
export async function toDate() {
  await fireEvent.press(next());
  await screen.findByText('¿Cuándo fue?');
}

/** De la fecha a la nota y el resumen en el avance en efectivo, que se confirma con "Siguiente". */
export async function toSummary() {
  await fireEvent.press(screen.getByText('Siguiente'));
  await screen.findByText('¿Quieres agregar una nota?');
}

/** Lo mismo en la compra con tarjeta, donde tocar "Hoy" avanza solo. */
export async function purchaseToSummary() {
  await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
  await screen.findByText('¿Quieres agregar una nota?');
}

/** Un `Pressable` con el texto "Atrás" (en estos pasos es un botón con ese nombre). */
export const back = () => button('Atrás');

/** Lo que responde GET /tarjetas/:id/cuota (la cuota viene sin redondear). */
export const installmentOf = (
  installment: number,
  lastPaymentMonth = '2027-11',
  partial: Partial<InstallmentPreview> = {},
): InstallmentPreview => ({
  installment,
  lastPaymentMonth,
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  ...partial,
});

/** Lo que responde POST /tarjetas/:id/compras (y /avances, con `tipo: 'AVANCE'`). */
export const purchaseOf = (partial: Partial<CreditPurchase> = {}): CreditPurchase => ({
  id: '66b0b3c4d5e6f70012ab34cd',
  cardId: VISA_ID,
  categoryId: 'cat-1',
  type: 'PURCHASE',
  description: 'Alimentación',
  value: 1254700,
  installments: 12,
  date: '2026-11-19',
  firstPayment: '2026-12',
  lastPaymentMonth: '2027-11',
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  installment: 119802.1331718775,
  createdAt: '2026-11-19T17:00:00.000Z',
  updatedAt: '2026-11-19T17:00:00.000Z',
  ...partial,
});

export type OptionsOfRoute = {
  card?: string;
  value?: string;
  /** Cuotas fijas (3, 6 o 12); 1 es la que viene elegida. */
  installments?: 1 | 3 | 6 | 12;
  /** Cuántas veces toca "Mes siguiente" (el primer pago parte de noviembre 2026). */
  months?: number;
  /** Lo que responde la vista previa de la cuota (el adaptador debe estar simulado). */
  response?: InstallmentPreview;
  /** Toca "Ayer" en la fecha. */
  yesterday?: boolean;
};

const BY_DEFAULT: Required<OptionsOfRoute> = {
  card: OPTION.visa,
  value: '1254700',
  installments: 12,
  months: 1,
  response: installmentOf(119802.1331718775, '2027-11'),
  yesterday: false,
};

/** Registra un egreso con tarjeta hasta quedar en el resumen (por defecto: $ 1.254.700, Visa, 12 cuotas desde diciembre 2026). */
export async function reachOnSummary(options: OptionsOfRoute = {}) {
  const { card, value, installments, months, response, yesterday } = { ...BY_DEFAULT, ...options };
  jest.mocked(getInstallmentPreview).mockReset().mockResolvedValue(response);
  const screenView = await render(<NewTransaction />);
  await toInstallments(card, value);
  if (installments !== 1) await selectInstallments(installments);
  if (months) {
    await monthNext(months);
    await wait(400);
  }
  await toDate();
  if (yesterday) {
    await fireEvent.press(screen.getByRole('button', { name: 'Ayer' }));
    await screen.findByText('¿Quieres agregar una nota?');
  } else await purchaseToSummary();
  return screenView;
}
