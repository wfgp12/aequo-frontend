import { t } from '@/lib/domain/texts';
import type { RecurringIncome, RecurringIncomeData } from '@/lib/api/recurring-incomes';
import type { PaymentMethod } from '@/lib/api/transactions';
import { sentAmount } from '@/lib/domain/budgets';
import { changeErrorMessage, failureMessage, hasCode, inProgressText } from '@/lib/domain/errors';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import { isPrepareFailure } from '@/lib/session/recurring-generation';
import { signedPesos } from '@/lib/utils/money';

// Reglas de presentación de los ingresos recurrentes: qué se valida antes de llamar al backend, qué fechas
// cuentan como "hoy es el día" y cómo se le explica cada fallo al usuario en lenguaje cotidiano (RNF-04).
// No calcula dinero (RNF-11): los montos llegan del backend y solo se redondean al peso al mostrarlos.

export const MAX_DESCRIPTION = 100;

// --- La lista ---

export const recurringLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, t('recurringLoadFailed')),
  retry: true,
});

/** "Transferencia · día 30 de cada mes" */
export const recurringSubtitle = ({ paymentMethod, dayOfMonth }: RecurringIncome) =>
  t('recurringSubtitle')(PAYMENT_METHOD_LABEL[paymentMethod], dayOfMonth);

/** La tarjeta como una frase para el lector de pantalla: "Salario, Transferencia · día 30 de cada mes, $ 3.500.000". */
export const recurringRowLabel = (income: RecurringIncome) =>
  [
    income.description,
    recurringSubtitle(income),
    signedPesos(income.amount),
    income.active ? null : t('turnedOff'),
  ]
    .filter((part) => part !== null)
    .join(', ');

// --- Fechas: solo con la fecha del dispositivo, sin pedir nada al backend ---

/** El día en que de verdad cae el ingreso este mes: si el mes tiene menos días, el último. */
export function effectiveDay(dayOfMonth: number, now = new Date()) {
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return Math.min(dayOfMonth, lastDay);
}

/** Hoy es el día en que cae el ingreso este mes. */
export const isArrivalDay = (dayOfMonth: number, now = new Date()) =>
  effectiveDay(dayOfMonth, now) === now.getDate();

/** Al reactivar un ingreso desactivado cuyo día es hoy se avisa antes de enviar. */
export const warnsOnReactivate = (income: RecurringIncome) =>
  !income.active && isArrivalDay(income.dayOfMonth);

// --- Lo que se escribe ---

export type RecurringForm = {
  description: string;
  categoryId: string;
  method: PaymentMethod | null;
  /** Pesos, solo dígitos. */
  amount: string;
  /** Solo dígitos, de uno o dos. */
  day: string;
  active: boolean;
};

/** Lo que se envía: al crear, los cinco campos; al editar, también `active`. */
export type RecurringChange = RecurringIncomeData & { active?: boolean };

/** Lo escrito en la hoja, con el primer aviso que corresponde si todavía falta algo. */
export function parseRecurring(
  form: RecurringForm,
  original: RecurringIncome | null,
): ParseResult<RecurringChange> {
  const description = form.description.trim();
  if (description === '') return { error: t('recurringDescriptionRequired') };
  const amount = sentAmount(form.amount, original?.amount ?? null);
  if (!(amount > 0)) return { error: t('valueRequired') };
  if (form.categoryId === '') return { error: t('categoryRequired') };
  if (form.method === null) return { error: t('recurringMethodRequired') };
  if (form.day === '') return { error: t('recurringDayRequired') };
  const dayOfMonth = Number(form.day);
  if (dayOfMonth < 1 || dayOfMonth > 31) return { error: t('recurringDayOutOfRange') };
  const data = {
    categoryId: form.categoryId,
    description,
    amount,
    dayOfMonth,
    paymentMethod: form.method,
  };
  return { data: original ? { ...data, active: form.active } : data };
}

/** Solo al crear y al reactivar se sabe con certeza si este mes se va a agregar ahora (el PATCH no mueve el primer mes). */
export const warnsOnSave = (data: RecurringChange, original: RecurringIncome | null) =>
  (original === null || (data.active === true && !original.active)) &&
  isArrivalDay(data.dayOfMonth);

// --- Cómo se explica cada fallo ---

// El fallo de la generación que precede a un cambio se explica igual en la lista, la hoja y el diálogo
const prepareFailure = (e: unknown) => failureMessage(e, t('recurringPrepareFailed'));

export function saveRecurringErrorMessage(e: unknown) {
  if (isPrepareFailure(e)) return prepareFailure(e);
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('ingreso recurrente');
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGoneOnEdit');
  if (hasCode(e, 'RECURRING_INCOME_NOT_FOUND')) return t('recurringGone');
  return changeErrorMessage(e, t('saveRecordFailed')('ingreso recurrente'));
}

export function toggleRecurringErrorMessage(e: unknown) {
  if (isPrepareFailure(e)) return prepareFailure(e);
  if (hasCode(e, 'RECURRING_INCOME_NOT_FOUND')) return t('recurringGone');
  return changeErrorMessage(e, t('recurringToggleFailed'));
}

export function deleteRecurringErrorMessage(e: unknown) {
  if (isPrepareFailure(e)) return prepareFailure(e);
  return changeErrorMessage(e, t('recurringDeleteFailed'));
}
