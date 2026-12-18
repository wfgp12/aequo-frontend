import { authenticatedRequest } from './authenticated';
import type { PaymentMethod, Transaction } from './transactions';

/** Un ingreso que se agrega solo cada mes, el día indicado. */
export type RecurringIncome = {
  id: string;
  /** Siempre una categoría de ingresos. */
  categoryId: string;
  /** De 1 a 100 caracteres. */
  description: string;
  /** Pesos, mayor que 0 (puede traer hasta 2 decimales: se redondea solo al mostrarlo). */
  amount: number;
  /** De 1 a 31: si el mes tiene menos días, cae en su último día. */
  dayOfMonth: number;
  paymentMethod: PaymentMethod;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Cuerpo de POST /recurring-incomes; al editar (PATCH) se envía solo lo que cambia, y también `active`. */
export type RecurringIncomeData = Pick<
  RecurringIncome,
  'categoryId' | 'description' | 'amount' | 'dayOfMonth' | 'paymentMethod'
>;

/** GET /recurring-incomes: la más antigua primero, sin paginar. */
export async function listRecurringIncomes(): Promise<RecurringIncome[]> {
  const { items } = await authenticatedRequest<{ items: RecurringIncome[] }>('/recurring-incomes');
  return items;
}

/** POST /recurring-incomes: la clave (UUID) identifica la acción del usuario y se reutiliza al reintentar. */
export function createRecurringIncome(data: RecurringIncomeData, idempotencyKey: string) {
  return authenticatedRequest<RecurringIncome>('/recurring-incomes', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH /recurring-incomes/:id: solo cambia lo que se envía; repetirlo es inofensivo, así que no lleva clave. */
export function updateRecurringIncome(
  id: string,
  changes: Partial<RecurringIncomeData & Pick<RecurringIncome, 'active'>>,
) {
  return authenticatedRequest<RecurringIncome>(`/recurring-incomes/${id}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** DELETE /recurring-incomes/:id: responde 204 sin cuerpo; los ingresos ya agregados se quedan. */
export async function deleteRecurringIncome(id: string) {
  await authenticatedRequest<null>(`/recurring-incomes/${id}`, { method: 'DELETE' });
}

/**
 * POST /recurring-incomes/generation: el servidor no tiene tareas programadas, así que la app pide agregar los
 * ingresos que ya vencieron. Es segura de repetir (cada mes se crea una sola vez); devuelve lo creado en esta llamada.
 */
export async function generateRecurringIncomes(idempotencyKey: string): Promise<Transaction[]> {
  const { items } = await authenticatedRequest<{ items: Transaction[] }>(
    '/recurring-incomes/generation',
    { method: 'POST', idempotencyKey },
  );
  return items;
}
