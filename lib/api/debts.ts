import { authenticatedRequest } from './authenticated';
import type { PaymentMethod } from './transactions';

export type InterestType = 'NO_INTEREST' | 'RATE' | 'FIXED_AMOUNT';

export type Loan = {
  /** Es el id de su movimiento. */
  id: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  createdAt: string;
};

export type Debt = {
  id: string;
  creditor: string;
  interestType: InterestType;
  /** RATE: fracción mensual (0.02 es 2 % al mes). FIXED_AMOUNT: pesos de interés total. NO_INTEREST: 0. */
  interestValue: number;
  settled: boolean;
  createdAt: string;
};

/** Lo que el backend calcula de una deuda, en pesos y sin redondear. `balance` negativo: se abonó de más. */
export type DebtFigures = {
  borrowed: number;
  interest: number;
  paid: number;
  balance: number;
};

export type DebtWithFigures = Debt & DebtFigures;

export type DebtWithLoans = DebtWithFigures & { loans: Loan[] };

/** Lo que responde GET /debts: las deudas y lo que se debe en total, ya sumado por el backend. */
export type DebtsSummary = { totalOwed: number; items: DebtWithLoans[] };

export type DebtPayment = {
  id: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  createdAt: string;
};

export type DebtPaymentData = {
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  description?: string;
  /** Sin él, el backend pone CASH; nunca se envía null. */
  paymentMethod?: PaymentMethod;
};

export type RegisteredDebtPayment = {
  payment: DebtPayment;
  /** Con las cifras ya actualizadas; no trae `loans`. */
  debt: DebtWithFigures;
};

export type LoanData = {
  creditor: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  description?: string;
  /** Se omiten al sumar a una deuda: conserva el interés que ya tiene. */
  interestType?: InterestType;
  interestValue?: number;
  /** Sin él, el backend pone CASH; nunca se envía null. */
  paymentMethod?: PaymentMethod;
};

export type RegisteredLoan = {
  /** false: el monto se sumó a una deuda que ya existía. */
  debtCreated: boolean;
  debt: Debt;
  loan: Loan;
};

/** Las deudas del usuario, activas y pagadas, en el orden en que las entrega el backend, con lo que se debe en total. */
export function fetchDebts() {
  return authenticatedRequest<DebtsSummary>('/debts');
}

/** Solo las deudas de `fetchDebts`. */
export async function listDebts() {
  const { items } = await fetchDebts();
  return items;
}

export function createLoan(data: LoanData, idempotencyKey: string) {
  return authenticatedRequest<RegisteredLoan>('/debts/loans', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** Elimina un monto prestado y su movimiento; si era el único, también se va la deuda. */
export function deleteLoan(debtId: string, loanId: string) {
  return authenticatedRequest<void>(`/debts/${debtId}/loans/${loanId}`, {
    method: 'DELETE',
  });
}

export function createDebtPayment(debtId: string, data: DebtPaymentData, idempotencyKey: string) {
  return authenticatedRequest<RegisteredDebtPayment>(`/debts/${debtId}/payments`, {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** Los abonos de una deuda, en el orden en que los entrega el backend. */
export async function listDebtPayments(debtId: string) {
  const { items } = await authenticatedRequest<{ items: DebtPayment[] }>(
    `/debts/${debtId}/payments`,
  );
  return items;
}

/** Elimina un abono y su movimiento; la deuda vuelve a calcular su saldo. */
export function deleteDebtPayment(debtId: string, paymentId: string) {
  return authenticatedRequest<void>(`/debts/${debtId}/payments/${paymentId}`, {
    method: 'DELETE',
  });
}
