import { t } from '@/lib/domain/texts';
import type {
  FixedCharge,
  InstallmentPreview,
  FixedChargeData,
  CardPaymentData,
  CardData,
  CardPayment,
  CardProjection,
  Card,
  CreditPurchase,
  PurchaseData,
} from '@/lib/api/cards';
import type { PaymentMethod } from '@/lib/api/transactions';
import { formatPesos, signedPesos } from '@/lib/utils/money';
import {
  isCase,
  changeErrorMessage,
  failureMessage,
  inProgressText,
  hasCode,
  isResourceGone,
} from '@/lib/domain/errors';
import { shortDate, currentMonth, monthInWords } from '@/lib/utils/dates';
import { PAYMENT_METHOD_LABEL, systemDescription } from '@/lib/domain/transactions';
import { translatedGeneralName } from '@/lib/domain/categories';
import { fractionToPercentage, percentageToFraction } from '@/lib/domain/rate';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';

// Reglas de presentación de las pantallas de tarjetas y cargos fijos: qué se valida antes de llamar al backend y
// cómo se le explica cada fallo al usuario en lenguaje cotidiano (RNF-04). No calcula nada (RNF-11).

const MAX_ALIAS = 50;
const MAX_DESCRIPTION = 100;

/** "Tasa 29,21 % E.A." */
export const rateText = (effectiveAnnualRate: number) =>
  t('rate')(fractionToPercentage(effectiveAnnualRate));

/** El encabezado del detalle: el nombre de la ruta se ve al instante y el de la tarjeta lo reemplaza al llegar. */
export const cardHeader = (card: Card | null, routeName?: string) => ({
  title: card?.name ?? (routeName || t('card')),
  subtitle: card ? rateText(card.effectiveAnnualRate) : undefined,
});

/** "$ 45.000 al mes" */
export const perMonthText = (value: number) => t('perMonth')(signedPesos(value));

/** "Corte 15 · Pago 28", solo uno de los dos o vacío si la tarjeta no tiene días. */
export const cardDaysText = ({ cutoffDay, paymentDay }: Pick<Card, 'cutoffDay' | 'paymentDay'>) =>
  [cutoffDay && t('cutoffOn')(cutoffDay), paymentDay && t('paymentOn')(paymentDay)]
    .filter(Boolean)
    .join(' · ');

const wholeText = (value: number | null | undefined) =>
  value == null ? '' : String(Math.round(value));

/** Lo que el formulario de la tarjeta muestra al abrirse: vacío para una nueva, lo guardado para una existente. */
export const cardFields = (card: Card | null) => ({
  alias: card?.name ?? '',
  rate: card ? fractionToPercentage(card.effectiveAnnualRate) : '',
  singleInstallment: card?.interestFreeSingleInstallment ?? false,
  creditLimit: wholeText(card?.creditLimit),
  cutoffDay: wholeText(card?.cutoffDay),
  paymentDay: wholeText(card?.paymentDay),
});

export type CardFields = ReturnType<typeof cardFields>;

/** Lo que el formulario del cargo muestra al abrirse: el valor en pesos enteros, solo dígitos; un cargo nuevo empieza activo. */
export const fixedChargeFields = (charge: FixedCharge | null) => ({
  description: charge?.description ?? '',
  value: charge ? String(Math.round(charge.value)) : '',
  active: charge?.active ?? true,
});

const isDay = (text: string) => text === '' || (Number(text) >= 1 && Number(text) <= 31);

/**
 * Lo escrito en el formulario de la tarjeta (la tasa como porcentaje) convertido a lo que recibe la API. El cupo y
 * los días solo viajan si difieren de como se abrió la hoja (`initial`): así un cupo guardado con decimales no se
 * reenvía redondeado; vaciar uno que tenía dato envía `null`.
 */
export function parseCard(written: CardFields, initial: CardFields): ParseResult<CardData> {
  const { alias, rate, singleInstallment } = written;
  const name = alias.trim();
  if (name === '') return { error: t('aliasRequired') };
  if (name.length > MAX_ALIAS) return { error: t('aliasTooLong') };
  const effectiveAnnualRate = percentageToFraction(rate);
  if (effectiveAnnualRate === null) return { error: t('rateRequired') };
  if (effectiveAnnualRate > 1) return { error: t('rateTooHigh') };
  if (!isDay(written.cutoffDay) || !isDay(written.paymentDay)) return { error: t('dayOutOfRange') };
  const optional = Object.fromEntries(
    (['creditLimit', 'cutoffDay', 'paymentDay'] as const)
      .filter((field) => written[field] !== initial[field])
      .map((field) => [field, written[field] === '' ? null : Number(written[field])]),
  );
  return {
    data: {
      name,
      effectiveAnnualRate,
      interestFreeSingleInstallment: singleInstallment,
      ...optional,
    },
  };
}

/** Lo escrito en el formulario del cargo fijo (el valor, en pesos enteros) convertido a lo que recibe la API. */
export function parseFixedCharge(
  description: string,
  value: string,
  active: boolean,
): ParseResult<FixedChargeData> {
  const text = description.trim();
  if (text === '') return { error: t('chargeDescriptionRequired') };
  if (text.length > MAX_DESCRIPTION) return { error: t('chargeDescriptionTooLong') };
  if (!(Number(value) > 0)) return { error: t('valueRequired') };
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
  if (isCase(e, 409, 'CARD_ALREADY_EXISTS')) return t('cardExists');
  if (editing && isCase(e, 404, 'CARD_NOT_FOUND')) return t('cardDoesNotExist');
  return changeErrorMessage(e, t('saveCardFailed'));
};

export const saveFixedChargeErrorMessage = (e: unknown, editing: boolean) => {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('cargo fijo');
  if (hasCode(e, 'CARD_NOT_FOUND')) return t('cardDoesNotExist');
  // Sin `code`, al editar lo que falta es el cargo y al crear, la tarjeta
  if (isCase(e, 404, 'CHARGE_NOT_FOUND')) return editing ? t('chargeGone') : t('cardDoesNotExist');
  return changeErrorMessage(e, t('saveChargeFailed'));
};

export const deleteCardErrorMessage = (e: unknown) =>
  isCase(e, 409, 'CARD_HAS_PURCHASES', 'CARD_HAS_PAYMENTS')
    ? t('cardHasRecords')
    : changeErrorMessage(e, t('deleteCardFailed'));

export const deleteFixedChargeErrorMessage = (e: unknown) =>
  changeErrorMessage(e, t('deleteChargeFailed'));

export const cardsLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, t('cardsLoadFailed')),
  retry: true,
});

/** El mismo aviso corto para cualquier fallo (también sin conexión): la lista de tarjetas sigue a la vista. */
export const cardDebtLoadFailure = (): LoadFailure => ({
  message: t('cardDebtLoadFailed'),
  retry: true,
});

// --- Compra con tarjeta y avance en efectivo: lo que se elige, se muestra y se explica ---

export const MAX_INSTALLMENTS = 60;
export const INSTALLMENT_NOTE = t('installmentNote');
export const BORROWED_MONEY_NOTE = t('borrowedMoneyNote');
const CARD_GONE_MESSAGE = t('cardGone');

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
export const installmentsText = (installments: number) => t('installments')(installments);

/** Las filas del resumen que son de la tarjeta; todo sale del backend, el mes del último pago incluido. */
export function cardSummaryRows(
  { card, installments, firstPayment, preview }: CardChoice,
  // Con true se muestra lo elegido aunque la cuota se esté volviendo a calcular (sin las filas que dependen de ella)
  withoutEstimate = false,
) {
  if (!card || !(preview || withoutEstimate)) return [];
  return [
    { label: t('card'), value: card.name },
    { label: t('installmentsLabel'), value: installmentsText(Number(installments)) },
    ...(preview
      ? [{ label: t('estimatedInstallment'), value: `$ ${formatPesos(preview.installment)}` }]
      : []),
    { label: t('firstPayment'), value: monthInWords(firstPayment) },
    ...(preview
      ? [{ label: t('lastPayment'), value: monthInWords(preview.lastPaymentMonth) }]
      : []),
  ];
}

/** El 409 es el primer intento todavía en proceso con la misma clave; el `code` del 404 dice qué ya no existe. */
export function savePurchaseErrorMessage(e: unknown, thing: 'compra' | 'avance' | 'pago') {
  if (isCase(e, 409, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText(thing);
  if (hasCode(e, 'CARD_NOT_FOUND')) return CARD_GONE_MESSAGE;
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGone');
  // Sin `code` no se sabe qué falta: en la compra puede ser la tarjeta o la categoría
  if (isCase(e, 404)) {
    return thing === 'compra' ? t('cardOrCategoryGone') : CARD_GONE_MESSAGE;
  }
  return changeErrorMessage(e, t('saveRecordFailed')(thing));
}

/** Repetir la consulta no ayuda si la tarjeta ya no existe; en los demás fallos sí. */
export const installmentPreviewLoadFailure = (e: unknown): LoadFailure =>
  isResourceGone(e)
    ? { message: CARD_GONE_MESSAGE, retry: false }
    : {
        message: failureMessage(e, t('installmentPreviewFailed')),
        retry: true,
      };

/** Repetir la consulta no ayuda si la tarjeta ya no existe; en los demás fallos sí. */
const singleCardLoadFailure =
  (general: string) =>
  (e: unknown): LoadFailure =>
    isResourceGone(e)
      ? { message: t('cardDoesNotExist'), retry: false }
      : { message: failureMessage(e, general), retry: true };

export const fixedChargesLoadFailure = singleCardLoadFailure(t('chargesLoadFailed'));

export const cardDetailLoadFailure = singleCardLoadFailure(t('cardLoadFailed'));

// --- Ver, editar y eliminar compras y avances ---

export const purchasesLoadFailure = singleCardLoadFailure(t('purchasesLoadFailed'));

/** La descripción como se ve: la que puso el sistema, traducida; la que escribió el usuario, tal cual. */
export const purchaseDescription = (description: string) =>
  translatedGeneralName(systemDescription(description));

/** "12 cuotas de $ 119.802 · 15 de noviembre de 2026" */
export const purchaseDetailText = ({ installments, installment, date }: CreditPurchase) =>
  `${t('installmentsOf')(installmentsText(installments), signedPesos(installment))} · ${shortDate(date)}`;

/** Lo que el formulario muestra al abrirse: el valor en pesos enteros y la descripción como se ve. */
export const purchaseFields = (purchase: CreditPurchase) => ({
  description: purchaseDescription(purchase.description),
  value: String(Math.round(purchase.value)),
  installments: String(purchase.installments),
  firstPayment: purchase.firstPayment,
  date: purchase.date,
});

export type PurchaseFields = ReturnType<typeof purchaseFields>;

/** Contra qué se compara lo escrito: lo que se ve sin tocar nada no cuenta como cambio. */
export const shownPurchase = (purchase: CreditPurchase): Partial<PurchaseData> => {
  const shown = purchaseFields(purchase);
  return {
    ...shown,
    value: Number(shown.value),
    installments: purchase.installments,
    categoryId: purchase.categoryId ?? undefined,
  };
};

/** Lo escrito al editar. Sin categoría elegida no viaja `categoryId`: la compra conserva la suya. */
export function parsePurchase(
  written: PurchaseFields,
  categoryId?: string,
): ParseResult<Partial<PurchaseData>> {
  const description = written.description.trim();
  if (description === '') return { error: t('recurringDescriptionRequired') };
  if (!(Number(written.value) > 0)) return { error: t('valueRequired') };
  const installments = parseInstallments(written.installments);
  if (installments === null) return { error: t('installmentsRange')(MAX_INSTALLMENTS) };
  return {
    data: {
      description,
      value: Number(written.value),
      installments,
      firstPayment: written.firstPayment,
      date: written.date,
      ...(categoryId ? { categoryId } : {}),
    },
  };
}

/** Ya no existe lo que se estaba editando (la compra o su tarjeta): no queda nada que guardar ni eliminar. */
export const isPurchaseGone = (e: unknown) =>
  isCase(e, 404, 'PURCHASE_NOT_FOUND') || hasCode(e, 'CARD_NOT_FOUND');

export function savePurchaseChangesErrorMessage(e: unknown, advance: boolean) {
  if (hasCode(e, 'CARD_NOT_FOUND')) return t('cardDoesNotExist');
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGoneOnEdit');
  if (isCase(e, 404, 'PURCHASE_NOT_FOUND')) return t(advance ? 'advanceGone' : 'purchaseGone');
  return changeErrorMessage(e, t('saveChangesFailed'));
}

export const deletePurchaseErrorMessage = (e: unknown, advance: boolean) =>
  changeErrorMessage(e, t(advance ? 'deleteAdvanceFailed' : 'deletePurchaseFailed'));

// --- Pagos de la tarjeta: lo que se escribe, se muestra y se explica ---

/** Lo escrito en la hoja "Nuevo pago": el valor en pesos enteros; la nota solo viaja si trae algo (con `null` el backend da 400). */
export function parseCardPayment(
  value: string,
  date: string,
  paymentMethod: PaymentMethod,
  note: string,
): ParseResult<CardPaymentData> {
  if (!(Number(value) > 0)) return { error: t('valueRequired') };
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
  const amount = signedPesos(Math.abs(difference));
  if (amount === '$ 0') return t('paidExact');
  return difference < 0 ? t('stillOwe')(amount) : t('paidExtra')(amount);
}

export const saveCardPaymentErrorMessage = (e: unknown) =>
  isCase(e, 404, 'CARD_NOT_FOUND') ? t('cardDoesNotExist') : savePurchaseErrorMessage(e, 'pago');

export const deleteCardPaymentErrorMessage = (e: unknown) =>
  changeErrorMessage(e, t('deleteCardPaymentFailed'));

/** "Hoy · Transferencia" o "15 de noviembre de 2026 · Transferencia". */
export const paymentDateAndMethod = (payment: Pick<CardPayment, 'date' | 'paymentMethod'>) =>
  `${shortDate(payment.date)} · ${PAYMENT_METHOD_LABEL[payment.paymentMethod]}`;
