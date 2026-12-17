import type { SystemKey } from './categories';
import { authenticatedRequest } from './authenticated';
import type { PaymentMethod } from './transactions';

/** El límite mensual de una categoría de egresos. */
export type Budget = {
  id: string;
  categoryId: string;
  /** YYYY-MM */
  period: string;
  /** Pesos, mayor que 0 (puede traer hasta 2 decimales: se redondea solo al mostrarlo). */
  amount: number;
  createdAt: string;
  updatedAt: string;
};

/** Cuerpo de PUT /budgets: crea o reemplaza el límite de esa categoría en ese mes. */
export type BudgetData = Pick<Budget, 'categoryId' | 'period' | 'amount'>;

/** Con qué se pagó un gasto fijo, tal como lo resume el backend; `cardId` solo viene si fue con tarjeta. */
export type ObligationPaymentInfo = { amount: number; date: string; cardId: string | null };

/** Un gasto fijo del mes (arriendo, internet…): `payment` es null mientras está pendiente. */
export type FixedObligation = {
  id: string;
  categoryId: string;
  /** YYYY-MM */
  period: string;
  /** De 1 a 100 caracteres. */
  description: string;
  /** Pesos estimados al mes. */
  budgetedAmount: number;
  paid: boolean;
  transactionId: string | null;
  purchaseId: string | null;
  payment: ObligationPaymentInfo | null;
  createdAt: string;
  updatedAt: string;
};

/** Cuerpo de POST /fixed-obligations; al editar (PATCH) se envía solo lo que cambia. */
export type ObligationData = Pick<
  FixedObligation,
  'categoryId' | 'period' | 'description' | 'budgetedAmount'
>;

/** Cómo se paga un gasto fijo: exactamente uno de los tres. */
export type ObligationPayment =
  | { transactionId: string }
  | { purchaseId: string }
  | {
      expense: {
        amount: number;
        /** YYYY-MM-DD */
        date: string;
        paymentMethod: PaymentMethod;
      };
    };

/** Lo que falta por pagar de una tarjeta en el mes; todo llega sin redondear. */
export type CardPending = {
  cardId: string;
  name: string;
  estimated: number;
  paid: number;
  pending: number;
};

/** Presupuestado, real y proyectado de una categoría; `budgeted`, `difference` y `percentage` son null sin presupuesto. */
export type CategoryBudget = {
  categoryId: string | null;
  name: string;
  systemKey: SystemKey | null;
  budgeted: number | null;
  actual: number;
  /** `actual` menos `budgeted`: positivo, se pasó. */
  difference: number | null;
  projected: number;
  /** Sin tope: puede pasar de 100. */
  percentage: number | null;
};

/** GET /budgets/summary: lo pendiente por pagar y lo presupuestado frente a lo real, todo calculado por el backend. */
export type BudgetSummary = {
  /** YYYY-MM */
  period: string;
  pending: {
    obligations: number;
    cards: number;
    total: number;
    byCard: CardPending[];
  };
  categories: CategoryBudget[];
  totals: { budgeted: number; actual: number; projected: number };
};

/** GET /budgets/summary?period=YYYY-MM: lectura sin efectos. */
export function getBudgetSummary(month: string) {
  return authenticatedRequest<BudgetSummary>(`/budgets/summary?period=${month}`);
}

/** GET /budgets?period=YYYY-MM: los límites propios de ese mes. */
export async function listBudgets(month: string): Promise<Budget[]> {
  const { items } = await authenticatedRequest<{ items: Budget[] }>(`/budgets?period=${month}`);
  return items;
}

/** PUT /budgets: crea o reemplaza; repetirlo es inofensivo, así que no lleva clave. */
export function putBudget(data: BudgetData) {
  return authenticatedRequest<Budget>('/budgets', { method: 'PUT', body: data });
}

/** DELETE /budgets/:id: responde 204 sin cuerpo. */
export async function deleteBudget(id: string) {
  await authenticatedRequest<null>(`/budgets/${id}`, { method: 'DELETE' });
}

/** GET /fixed-obligations?period=YYYY-MM: la más antigua primero, sin paginar. */
export async function listFixedObligations(month: string): Promise<FixedObligation[]> {
  const { items } = await authenticatedRequest<{ items: FixedObligation[] }>(
    `/fixed-obligations?period=${month}`,
  );
  return items;
}

/** POST /fixed-obligations: la clave (UUID) identifica la acción del usuario; un reintento la reutiliza. */
export function createFixedObligation(data: ObligationData, idempotencyKey: string) {
  return authenticatedRequest<FixedObligation>('/fixed-obligations', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH /fixed-obligations/:id: solo los campos que cambian (el backend rechaza un cuerpo vacío). Sin clave. */
export function updateFixedObligation(id: string, changes: Partial<ObligationData>) {
  return authenticatedRequest<FixedObligation>(`/fixed-obligations/${id}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** DELETE /fixed-obligations/:id: responde 204 sin cuerpo. */
export async function deleteFixedObligation(id: string) {
  await authenticatedRequest<null>(`/fixed-obligations/${id}`, { method: 'DELETE' });
}

/** POST /fixed-obligations/:id/payment, con clave de idempotencia: marca el gasto fijo como pagado. */
export function payFixedObligation(id: string, payment: ObligationPayment, idempotencyKey: string) {
  return authenticatedRequest<FixedObligation>(`/fixed-obligations/${id}/payment`, {
    method: 'POST',
    body: payment,
    idempotencyKey,
  });
}

/** DELETE /fixed-obligations/:id/payment: vuelve el gasto a pendiente sin borrar el egreso. 204 sin cuerpo. */
export async function undoFixedObligationPayment(id: string) {
  await authenticatedRequest<null>(`/fixed-obligations/${id}/payment`, { method: 'DELETE' });
}
