import type {
  FixedCharge,
  InstallmentPreview,
  FixedChargeData,
  CardPaymentData,
  CardData,
  CardPayment,
  CardProjection,
  Card,
} from '@/lib/api/cards';
import type { PaymentMethod } from '@/lib/api/transactions';
import { formatPesos } from '@/lib/utils/money';
import {
  isCase,
  changeErrorMessage,
  failureMessage,
  inProgressText,
  hasCode,
  isResourceGone,
} from '@/lib/domain/errors';
import { shortDate, currentMonth, monthInWords } from '@/lib/utils/dates';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import { fractionToPercentage, percentageToFraction } from '@/lib/domain/rate';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';

// Reglas de presentación de las pantallas de tarjetas y cargos fijos: qué se valida antes de llamar al backend y
// cómo se le explica cada fallo al usuario en lenguaje cotidiano (RNF-04). No calcula nada (RNF-11).

const MAX_ALIAS = 50;
const MAX_DESCRIPTION = 100;

/** "Tasa 29,21 % E.A." */
export const rateText = (effectiveAnnualRate: number) =>
  `Tasa ${fractionToPercentage(effectiveAnnualRate)} % E.A.`;

/** El encabezado del detalle: el nombre de la ruta se ve al instante y el de la tarjeta lo reemplaza al llegar. */
export const cardHeader = (card: Card | null, routeName?: string) => ({
  title: card?.name ?? (routeName || 'Tarjeta'),
  subtitle: card ? rateText(card.effectiveAnnualRate) : undefined,
});

/** "$ 45.000 al mes" */
export const perMonthText = (value: number) => `$ ${formatPesos(value)} al mes`;

/** Lo que el formulario de la tarjeta muestra al abrirse: vacío para una nueva, lo guardado para una existente. */
export const cardFields = (card: Card | null) => ({
  alias: card?.name ?? '',
  rate: card ? fractionToPercentage(card.effectiveAnnualRate) : '',
  singleInstallment: card?.interestFreeSingleInstallment ?? false,
});

/** Lo que el formulario del cargo muestra al abrirse: el valor en pesos enteros, solo dígitos; un cargo nuevo empieza activo. */
export const fixedChargeFields = (charge: FixedCharge | null) => ({
  description: charge?.description ?? '',
  value: charge ? String(Math.round(charge.value)) : '',
  active: charge?.active ?? true,
});

/** Lo escrito en el formulario de la tarjeta (la tasa como porcentaje) convertido a lo que recibe la API. */
export function parseCard(
  alias: string,
  rate: string,
  singleInstallment: boolean,
): ParseResult<CardData> {
  const name = alias.trim();
  if (name === '') return { error: 'Escribe un alias para tu tarjeta.' };
  if (name.length > MAX_ALIAS) return { error: 'El alias no puede tener más de 50 caracteres.' };
  const effectiveAnnualRate = percentageToFraction(rate);
  if (effectiveAnnualRate === null)
    return { error: 'Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0.' };
  if (effectiveAnnualRate > 1) return { error: 'La tasa no puede pasar de 100.' };
  return { data: { name, effectiveAnnualRate, interestFreeSingleInstallment: singleInstallment } };
}

/** Lo escrito en el formulario del cargo fijo (el valor, en pesos enteros) convertido a lo que recibe la API. */
export function parseFixedCharge(
  description: string,
  value: string,
  active: boolean,
): ParseResult<FixedChargeData> {
  const text = description.trim();
  if (text === '') return { error: 'Escribe una descripción para el cargo.' };
  if (text.length > MAX_DESCRIPTION)
    return { error: 'La descripción no puede tener más de 100 caracteres.' };
  if (!(Number(value) > 0)) return { error: 'Escribe un valor mayor que cero.' };
  return { data: { description: text, value: Number(value), active } };
}

/** Solo los campos que cambiaron: el backend rechaza un PATCH vacío y así la tasa guardada nunca se reenvía. */
export function onlyChanged<D extends object>(current: D, nextItems: D): Partial<D> {
  return Object.fromEntries(
    Object.entries(nextItems).filter(([field, value]) => value !== current[field as keyof D]),
  ) as Partial<D>;
}

// --- Cómo se explica cada fallo ---

export const saveCardErrorMessage = (e: unknown, editing: boolean) => {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('tarjeta');
  if (isCase(e, 409, 'CARD_ALREADY_EXISTS'))
    return 'Ya tienes una tarjeta con ese alias. Elige otro.';
  if (editing && isCase(e, 404, 'CARD_NOT_FOUND')) return 'Esta tarjeta ya no existe.';
  return changeErrorMessage(
    e,
    'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',
  );
};

export const saveFixedChargeErrorMessage = (e: unknown, editing: boolean) => {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('cargo fijo');
  if (hasCode(e, 'CARD_NOT_FOUND')) return 'Esta tarjeta ya no existe.';
  // Sin `code`, al editar lo que falta es el cargo y al crear, la tarjeta
  if (isCase(e, 404, 'CHARGE_NOT_FOUND'))
    return editing ? 'Este cargo fijo ya no existe.' : 'Esta tarjeta ya no existe.';
  return changeErrorMessage(
    e,
    'No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.',
  );
};

export const deleteCardErrorMessage = (e: unknown) =>
  isCase(e, 409, 'CARD_HAS_PURCHASES', 'CARD_HAS_PAYMENTS')
    ? 'Esta tarjeta ya tiene compras o pagos registrados y no se puede eliminar.'
    : changeErrorMessage(e, 'No pudimos eliminar tu tarjeta. Inténtalo de nuevo en unos minutos.');

export const deleteFixedChargeErrorMessage = (e: unknown) =>
  changeErrorMessage(e, 'No pudimos eliminar el cargo fijo. Inténtalo de nuevo en unos minutos.');

export const cardsLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.'),
  retry: true,
});

// --- Compra con tarjeta y avance en efectivo: lo que se elige, se muestra y se explica ---

export const MAX_INSTALLMENTS = 60;
export const INSTALLMENT_NOTE =
  'Estimado con la tasa de tu tarjeta. El valor real de tu extracto puede variar.';
export const BORROWED_MONEY_NOTE =
  'Este dinero entra como dinero recibido: no cuenta como ingreso propio.';
const CARD_GONE_MESSAGE = 'Esta tarjeta ya no existe. Vuelve atrás y elige otra.';

/** Cuántas cuotas y desde qué mes se paga la primera (YYYY-MM). `custom`: el número se escribe en vez de elegirse. */
export type InstallmentsChoice = { installments: string; custom: boolean; firstPayment: string };

/** Lo que el usuario va eligiendo de la tarjeta, más la estimación vigente que el backend dio para ello. */
export type CardChoice = InstallmentsChoice & {
  card: Card | null;
  preview: InstallmentPreview | null;
};

/** Una cuota y el mes de hoy como primer pago; el usuario lo cambia. */
export const initialCardChoice = (): CardChoice => ({
  card: null,
  installments: '1',
  custom: false,
  firstPayment: currentMonth(),
  preview: null,
});

/** Las cuotas escritas (solo dígitos) como número de 1 a 60; null si falta o se sale del rango. */
export function parseInstallments(text: string): number | null {
  const n = Number(text);
  return n >= 1 && n <= MAX_INSTALLMENTS ? n : null;
}

/** "1 cuota", "12 cuotas" */
export const installmentsText = (installments: number) =>
  installments === 1 ? '1 cuota' : `${installments} cuotas`;

/** "en 1 cuota de $ 80.000" o "a 12 cuotas de $ 119.802": la cuota se redondea al peso solo al mostrarla. */
export const installmentAmountText = (installments: number, installment: number) =>
  `${installments === 1 ? 'en' : 'a'} ${installmentsText(installments)} de $ ${formatPesos(installment)}`;

/** Las filas del resumen que son de la tarjeta; todo sale del backend, el mes del último pago incluido. */
export function cardSummaryRows({ card, installments, firstPayment, preview }: CardChoice) {
  if (!card || !preview) return [];
  return [
    { label: 'Tarjeta', value: card.name },
    { label: 'Cuotas', value: installmentsText(Number(installments)) },
    { label: 'Cuota estimada', value: `$ ${formatPesos(preview.installment)}` },
    { label: 'Primer pago', value: monthInWords(firstPayment) },
    { label: 'Último pago', value: monthInWords(preview.lastPaymentMonth) },
  ];
}

/** El 409 es el primer intento todavía en proceso con la misma clave; el `code` del 404 dice qué ya no existe. */
export function savePurchaseErrorMessage(e: unknown, thing: 'compra' | 'avance' | 'pago') {
  if (isCase(e, 409, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText(thing);
  if (hasCode(e, 'CARD_NOT_FOUND')) return CARD_GONE_MESSAGE;
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) {
    return 'Esta categoría ya no existe. Vuelve atrás y elige otra.';
  }
  // Sin `code` no se sabe qué falta: en la compra puede ser la tarjeta o la categoría
  if (isCase(e, 404)) {
    return thing === 'compra'
      ? 'La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra.'
      : CARD_GONE_MESSAGE;
  }
  return changeErrorMessage(
    e,
    `No pudimos guardar tu ${thing}. Revisa los datos e inténtalo de nuevo.`,
  );
}

/** Repetir la consulta no ayuda si la tarjeta ya no existe; en los demás fallos sí. */
export const installmentPreviewLoadFailure = (e: unknown): LoadFailure =>
  isResourceGone(e)
    ? { message: CARD_GONE_MESSAGE, retry: false }
    : {
        message: failureMessage(e, 'No pudimos calcular tu cuota. Inténtalo de nuevo.'),
        retry: true,
      };

/** Repetir la consulta no ayuda si la tarjeta ya no existe; en los demás fallos sí. */
const singleCardLoadFailure =
  (general: string) =>
  (e: unknown): LoadFailure =>
    isResourceGone(e)
      ? { message: 'Esta tarjeta ya no existe.', retry: false }
      : { message: failureMessage(e, general), retry: true };

export const fixedChargesLoadFailure = singleCardLoadFailure(
  'No pudimos cargar los cargos fijos. Inténtalo de nuevo en unos minutos.',
);

export const cardDetailLoadFailure = singleCardLoadFailure(
  'No pudimos cargar tu tarjeta. Inténtalo de nuevo en unos minutos.',
);

// --- Pagos de la tarjeta: lo que se escribe, se muestra y se explica ---

/** Lo escrito en la hoja "Nuevo pago": el valor en pesos enteros; la nota solo viaja si trae algo (con `null` el backend da 400). */
export function parseCardPayment(
  value: string,
  date: string,
  paymentMethod: PaymentMethod,
  note: string,
): ParseResult<CardPaymentData> {
  if (!(Number(value) > 0)) return { error: 'Escribe un valor mayor que cero.' };
  const description = note.trim();
  return {
    data: { value: Number(value), date, paymentMethod, ...(description ? { description } : {}) },
  };
}

/** El valor con que empieza la hoja: el total estimado de hoy, redondeado al peso; en otro mes, o sin cifras, vacío. */
export function suggestedPaymentValue(projection: CardProjection | null) {
  if (projection?.month !== currentMonth()) return '';
  const pesosLabel = Math.round(projection.total);
  return pesosLabel > 0 ? String(pesosLabel) : '';
}

/** "Te falta pagar $ X", "Pagaste de más $ X" o "Pagaste justo lo estimado" (menos de medio peso cuenta como justo). */
export function differenceText(difference: number) {
  const pesosLabel = formatPesos(Math.abs(difference));
  if (pesosLabel === '0') return 'Pagaste justo lo estimado';
  return difference < 0 ? `Te falta pagar $ ${pesosLabel}` : `Pagaste de más $ ${pesosLabel}`;
}

export const saveCardPaymentErrorMessage = (e: unknown) =>
  isCase(e, 404, 'CARD_NOT_FOUND')
    ? 'Esta tarjeta ya no existe.'
    : savePurchaseErrorMessage(e, 'pago');

export const deleteCardPaymentErrorMessage = (e: unknown) =>
  changeErrorMessage(e, 'No pudimos eliminar el pago. Inténtalo de nuevo en unos minutos.');

/** "Hoy · Transferencia" o "15 de noviembre de 2026 · Transferencia". */
export const paymentDateAndMethod = (payment: Pick<CardPayment, 'date' | 'paymentMethod'>) =>
  `${shortDate(payment.date)} · ${PAYMENT_METHOD_LABEL[payment.paymentMethod]}`;
