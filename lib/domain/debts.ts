import type { DebtPaymentData, LoanData, Debt, DebtWithLoans, InterestType } from '@/lib/api/debts';
import { formatPesos } from '@/lib/utils/money';
import {
  isCase,
  changeErrorMessage,
  failureMessage,
  inProgressText,
  hasCode,
  isResourceGone,
  isKeyReused,
  isApiStatus,
} from '@/lib/domain/errors';
import { fractionToPercentage, percentageToFraction } from '@/lib/domain/rate';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';

// Reglas de presentación de los préstamos recibidos: qué se envía, cómo se dicen las condiciones y cómo se le
// explica cada fallo al usuario (RNF-04). No suma ni calcula montos (RNF-11).

export const MAX_CREDITOR_LENGTH = 50;

export const LOAN_GONE_MESSAGE = 'Este préstamo ya no existe.';
export const DEBT_SETTLED_MESSAGE = 'Esta deuda ya está pagada: no necesita más abonos.';

/** "$ 550.000": se redondea al peso solo al mostrar. */
export const pesosLabel = (value: number) => `$ ${formatPesos(value)}`;

/**
 * El saldo como lo lee el usuario. Es "a favor" solo si, ya redondeado al peso, queda por debajo de cero: un residuo
 * como −0,4 se ve "$ 0" y nunca con signo.
 */
export function balanceView(balance: number) {
  const rounded = Math.round(balance);
  return { inFavor: rounded < 0, pesosLabel: pesosLabel(Math.abs(rounded)) };
}

/** "Sin interés", "Interés: 1,5 % al mes" o "Interés total: $ 50.000". */
export function interestText(type: InterestType, value: number) {
  if (type === 'RATE') return `Interés: ${fractionToPercentage(value)} % al mes`;
  if (type === 'FIXED_AMOUNT') return `Interés total: $ ${formatPesos(value)}`;
  return 'Sin interés';
}

/** La línea bajo el nombre en la lista: "Sin interés · 2 préstamos · Pagada". Sin montos. */
export function debtSubtitle({ interestType, interestValue, loans, settled }: DebtWithLoans) {
  const count = loans.length === 1 ? '1 préstamo' : `${loans.length} préstamos`;
  return [interestText(interestType, interestValue), count, settled ? 'Pagada' : '']
    .filter(Boolean)
    .join(' · ');
}

// Como compara el backend: sin distinguir mayúsculas, pero sí tildes
const key = (name: string) => name.trim().toLowerCase();

/** Cada persona a la que se le ha pedido prestado, una sola vez y en el orden en que llegan. */
export function lendersOf(debts: DebtWithLoans[]) {
  const names = new Map<string, string>();
  for (const { creditor } of debts) {
    if (!names.has(key(creditor))) names.set(key(creditor), creditor);
  }
  return [...names.values()];
}

/** Quién prestó. Con `debt`, el monto se suma a ella y se conservan sus condiciones. */
export type Lender = { creditor: string; debt: Debt | null };

/** La persona elegida o escrita: si ya se le debe, es esa deuda (con el nombre como está guardado). */
export function findLender(debts: DebtWithLoans[], name: string): Lender {
  const debt = debts.find((d) => !d.settled && key(d.creditor) === key(name)) ?? null;
  return { creditor: debt?.creditor ?? name.trim(), debt };
}

/** Lo escrito en "¿Tiene interés?": el porcentaje mensual como texto y el valor total en pesos, solo dígitos. */
export type InterestInput = { type: InterestType; percentage: string; fixed: string };

/** Lo que se envía del interés; null mientras falte el dato o se salga de lo que acepta el backend. */
export function parseInterest({ type, percentage, fixed }: InterestInput) {
  if (type === 'NO_INTEREST') return { interestType: type };
  const interestValue = type === 'RATE' ? percentageToFraction(percentage) : Number(fixed);
  const maximum = type === 'RATE' ? 1 : Infinity;
  if (interestValue === null || !(interestValue > 0 && interestValue <= maximum)) return null;
  return { interestType: type, interestValue };
}

export type LoanDraft = {
  value: string;
  lender: Lender;
  interest: InterestInput;
  date: string;
  description: string;
};

/** Lo que recibe la API: el interés solo viaja en una deuda nueva y la nota solo si se escribió. */
export function loanData({ value, lender, interest, date, description }: LoanDraft): LoanData {
  const note = description.trim();
  return {
    creditor: lender.creditor,
    amount: Number(value),
    date,
    ...(note ? { description: note } : {}),
    ...(lender.debt ? {} : parseInterest(interest)),
  };
}

/** Las condiciones del resumen: las que ya tiene la deuda o las que se acaban de elegir. */
export function loanTerms({ lender, interest }: LoanDraft) {
  if (lender.debt) return interestText(lender.debt.interestType, lender.debt.interestValue);
  const selected = parseInterest(interest);
  return interestText(interest.type, selected?.interestValue ?? 0);
}

// --- Cómo se explica cada fallo ---

export const loansLoadFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(
    e,
    'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
  ),
  retry: true,
});

export function saveLoanErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('préstamo');
  if (hasCode(e, 'DEBT_INTEREST_MISMATCH')) {
    return 'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.';
  }
  if (hasCode(e, 'DEBT_CONCURRENT_REGISTRATION')) {
    return 'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.';
  }
  return changeErrorMessage(
    e,
    'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
  );
}

export const deleteLoanErrorMessage = (e: unknown) =>
  isCase(e, 409, 'DEBT_HAS_PAYMENTS')
    ? 'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.'
    : changeErrorMessage(e, 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.');

/** Al cargar el detalle: que la deuda ya no exista no se arregla reintentando. */
export const debtDetailLoadFailure = (e: unknown): LoadFailure =>
  isResourceGone(e) ? { message: LOAN_GONE_MESSAGE, retry: false } : loansLoadFailure(e);

// --- Abonos ---

/** Lo escrito en la hoja "Pago de deuda": el monto en pesos enteros; la nota solo viaja si trae algo. */
export function parseDebtPayment(
  amount: string,
  date: string,
  note: string,
): ParseResult<DebtPaymentData> {
  if (!(Number(amount) > 0)) return { error: 'Escribe un valor mayor que cero.' };
  const description = note.trim();
  return { data: { amount: Number(amount), date, ...(description ? { description } : {}) } };
}

/** El servidor ya decidió que ese abono no se guardó: el siguiente intento es una acción nueva y lleva otra clave. */
export const isDebtPaymentRejected = (e: unknown) =>
  isKeyReused(e) ||
  hasCode(e, 'DEBT_PAYMENT_EXCEEDS_BALANCE') ||
  hasCode(e, 'DEBT_SETTLED') ||
  isApiStatus(e, 400);

/** La deuda cambió o se fue desde que se abrió el detalle: al cerrar la hoja debe volver a pedirse. */
export const isDebtStale = (e: unknown) => hasCode(e, 'DEBT_SETTLED') || isResourceGone(e);

export function saveDebtPaymentErrorMessage(e: unknown) {
  if (hasCode(e, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('abono');
  if (hasCode(e, 'DEBT_PAYMENT_EXCEEDS_BALANCE')) {
    return 'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.';
  }
  if (hasCode(e, 'DEBT_SETTLED')) return DEBT_SETTLED_MESSAGE;
  if (isResourceGone(e)) return LOAN_GONE_MESSAGE;
  return changeErrorMessage(
    e,
    'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.',
  );
}

export const deleteDebtPaymentErrorMessage = (e: unknown) =>
  hasCode(e, 'DEBT_ALREADY_ACTIVE')
    ? 'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.'
    : changeErrorMessage(e, 'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.');
