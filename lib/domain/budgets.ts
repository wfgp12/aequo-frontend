import { t } from '@/lib/domain/texts';
import type {
  CategoryBudget,
  FixedObligation,
  ObligationData,
  ObligationPayment,
} from '@/lib/api/budgets';
import type { Category } from '@/lib/api/categories';
import type { PaymentMethod } from '@/lib/api/transactions';
import {
  changeErrorMessage,
  failureMessage,
  hasCode,
  inProgressText,
  isResourceGone,
} from '@/lib/domain/errors';
import { categoryName, spendingName } from '@/lib/domain/categories';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import { currentMonth, subtractMonths, today } from '@/lib/utils/dates';
import { signedPesos } from '@/lib/utils/money';

// Reglas de presentación de Presupuesto: qué se valida antes de llamar al backend y cómo se le explica cada
// cosa al usuario en lenguaje cotidiano (RNF-04). No calcula nada (RNF-11): los totales, las diferencias y los
// porcentajes llegan del backend; aquí solo se redondea al peso al mostrarlos.

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** El mes (YYYY-MM) que llega en la ruta; sin él, o con uno inválido, el mes actual. */
export const monthFromRoute = (value: unknown) =>
  typeof value === 'string' && MONTH.test(value) ? value : currentMonth();

// --- Cómo se explica cada fallo ---

const loadFailure =
  (general: string) =>
  (e: unknown): LoadFailure => ({ message: failureMessage(e, general), retry: true });

export const summaryLoadFailure = loadFailure(t('budgetLoadFailed'));
export const obligationsLoadFailure = loadFailure(t('fixedExpensesLoadFailed'));
export const limitsLoadFailure = loadFailure(t('limitsLoadFailed'));
export const choicesLoadFailure = loadFailure(t('pickerLoadFailed'));

/** Repetir la consulta no ayuda si la tarjeta ya no existe; en los demás fallos sí. */
export const purchasesLoadFailure = (e: unknown): LoadFailure =>
  isResourceGone(e) ? { message: t('cardDoesNotExist'), retry: false } : choicesLoadFailure(e);

export const saveLimitErrorMessage = (e: unknown) =>
  hasCode(e, 'CATEGORY_NOT_FOUND')
    ? t('categoryDoesNotExist')
    : changeErrorMessage(e, t('saveLimitFailed'));

export const removeLimitErrorMessage = (e: unknown) =>
  changeErrorMessage(e, t('removeLimitFailed'));

export function saveObligationErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('gasto fijo');
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGoneOnEdit');
  if (hasCode(e, 'OBLIGATION_NOT_FOUND')) return t('obligationGone');
  return changeErrorMessage(e, t('saveRecordFailed')('gasto fijo'));
}

export const removeObligationErrorMessage = (e: unknown) =>
  changeErrorMessage(e, t('removeExpenseFailed'));

export function payErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('pago');
  if (hasCode(e, 'OBLIGATION_ALREADY_PAID')) return t('alreadyPaid');
  if (hasCode(e, 'OBLIGATION_EXPENSE_IN_USE')) return t('expenseInUse');
  if (hasCode(e, 'TRANSACTION_NOT_FOUND')) return t('chosenTransactionGone');
  if (hasCode(e, 'PURCHASE_NOT_FOUND')) return t('chosenPurchaseGone');
  if (hasCode(e, 'OBLIGATION_NOT_FOUND')) return t('obligationGone');
  return changeErrorMessage(e, t('saveRecordFailed')('pago'));
}

export const undoErrorMessage = (e: unknown) => changeErrorMessage(e, t('undoPaymentFailed'));

/** El gasto fijo ya está pagado o ya no existe: la hoja deja de ofrecer acciones y solo se puede volver. */
export const isObligationSettled = (e: unknown) =>
  hasCode(e, 'OBLIGATION_ALREADY_PAID') || hasCode(e, 'OBLIGATION_NOT_FOUND');

// --- Lo que se escribe: valores con decimales que el usuario no toca se envían tal como llegaron (D15) ---

/** El valor como lo muestra un campo de pesos: entero y solo dígitos. */
export const amountText = (amount: number) => String(Math.round(amount));

/** Lo que se envía: si el campo no se tocó, el valor exacto que llegó (sin redondear); si no, lo escrito. */
export const sentAmount = (text: string, original: number | null) =>
  original !== null && text === amountText(original) ? original : Number(text);

export function parseLimit(text: string, original: number | null): ParseResult<{ amount: number }> {
  const amount = sentAmount(text, original);
  return amount > 0 ? { data: { amount } } : { error: t('valueRequired') };
}

/** Lo que muestra el campo "Categoría": la elegida, el aviso para elegir o nada mientras llega su nombre. */
export function categoryFieldText(category: Category | null, categoryId: string) {
  if (category) return categoryName(category);
  return categoryId === '' ? t('chooseCategory') : '';
}

export type ObligationForm = { description: string; categoryId: string; value: string };

/** Lo escrito en la hoja del gasto fijo, con el primer aviso que corresponde si todavía falta algo. */
export function parseObligation(
  form: ObligationForm,
  period: string,
  original: FixedObligation | null,
): ParseResult<ObligationData> {
  const description = form.description.trim();
  if (description === '') return { error: t('expenseNameRequired') };
  if (form.categoryId === '') return { error: t('categoryRequired') };
  const budgetedAmount = sentAmount(form.value, original?.budgetedAmount ?? null);
  if (!(budgetedAmount > 0)) return { error: t('valueRequired') };
  return { data: { categoryId: form.categoryId, period, description, budgetedAmount } };
}

export type PayNowForm = { value: string; method: PaymentMethod | null; date: string };

/** El pago nuevo: valor, medio y fecha, en ese orden de aviso. */
export function parsePayNow(form: PayNowForm, estimated: number): ParseResult<ObligationPayment> {
  const amount = sentAmount(form.value, estimated);
  if (!(amount > 0)) return { error: t('valueRequired') };
  if (form.method === null) return { error: t('paymentMethodRequired') };
  if (form.date === '') return { error: t('dateRequired') };
  return { data: { expense: { amount, date: form.date, paymentMethod: form.method } } };
}

/** "Hoy" solo viene elegida si el gasto es de este mes; en otro mes la fecha se pide (D13). */
export const initialPaymentDate = (period: string) => (period === currentMonth() ? today() : '');

/** Desde cuándo se piden los egresos para elegir: el primer día del mes anterior al más antiguo (el gasto o hoy). */
export function expensesFrom(period: string) {
  const oldest = period < currentMonth() ? period : currentMonth();
  return `${subtractMonths(oldest, 1)}-01`;
}

// --- Lo que se muestra de cada fila ---

/** "Pagado", "Pagado · estimado $ 900.000", "Pagado con tarjeta…" o "Estimado · pendiente". */
export function obligationStatus({ paid, payment, budgetedAmount }: FixedObligation) {
  if (!paid) return t('estimatePending');
  const byCard = payment?.cardId != null;
  if (!payment || Math.round(payment.amount) === Math.round(budgetedAmount)) {
    return byCard ? t('paidByCard') : t('paid');
  }
  const estimate = signedPesos(budgetedAmount);
  return byCard ? t('paidByCardEstimate')(estimate) : t('paidEstimate')(estimate);
}

/** Lo que de verdad se pagó si ya está pagado; si no, lo estimado. */
export const obligationAmount = ({ payment, budgetedAmount }: FixedObligation) =>
  signedPesos(payment?.amount ?? budgetedAmount);

/** Sin nada pendiente, una vez redondeado al peso. */
export const isSettled = (pending: number) => Math.round(pending) === 0;

/** "Te pasaste por $ X": solo si, redondeada al peso, la diferencia que manda el backend es positiva. */
export const overBy = ({ difference }: CategoryBudget) =>
  difference !== null && Math.round(difference) > 0 ? t('overBy')(signedPesos(difference)) : null;

/** "Proyectado: $ X": solo si, redondeado al peso, difiere de lo gastado. */
export const projectedNote = ({ projected, actual }: CategoryBudget) =>
  Math.round(projected) !== Math.round(actual)
    ? t('projectedAmount')(signedPesos(projected))
    : null;

/** "$ 620.000 / $ 600.000", o solo lo gastado si no hay límite. */
export const spentText = ({ actual, budgeted }: CategoryBudget) =>
  budgeted === null ? signedPesos(actual) : `${signedPesos(actual)} / ${signedPesos(budgeted)}`;

/** La fila como una frase para el lector de pantalla: "Alimentación, gastado $ 620.000 de $ 600.000, Te pasaste…". */
export function categoryRowLabel(row: CategoryBudget) {
  const spent =
    row.budgeted === null
      ? t('spentAmount')(signedPesos(row.actual))
      : t('spentOfLimit')(signedPesos(row.actual), signedPesos(row.budgeted));
  return [
    spendingName(row),
    spent,
    row.budgeted === null ? t('noLimit') : null,
    overBy(row),
    projectedNote(row),
  ]
    .filter((part) => part !== null)
    .join(', ');
}
