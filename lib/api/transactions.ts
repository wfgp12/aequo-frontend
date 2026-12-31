import type { Category, TransactionType } from './categories';
import { authenticatedRequest } from './authenticated';

/** Métodos de pago que acepta POST /transactions. La tarjeta de crédito se registra en el módulo de tarjetas. */
export type PaymentMethod = 'CASH' | 'DEBIT' | 'TRANSFER';

/** Los movimientos que llegan del backend pueden venir de una compra con tarjeta de crédito (módulo de tarjetas). */
export type ListedPaymentMethod = PaymentMethod | 'CREDIT_CARD';

export type NewTransaction = {
  type: TransactionType;
  /** Pesos colombianos, mayor que cero. */
  amount: number;
  /** Fecha sin hora ni zona horaria, en formato YYYY-MM-DD. */
  date: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  /** Opcional, máximo 200 caracteres. */
  description?: string;
};

export type FlowType = 'REGULAR' | 'BORROWED_MONEY' | 'DEBT_PAYMENT' | 'CARD_PAYMENT';

export type Transaction = Required<NewTransaction> & {
  id: string;
  /**
   * BORROWED_MONEY: entra por un avance o un préstamo y no cuenta como ingreso propio (ADR-014). DEBT_PAYMENT y
   * CARD_PAYMENT son egresos que se gestionan desde su módulo, no desde Movimientos.
   */
  flowType: FlowType;
  createdAt: string;
  /** null en el dinero recibido (el avance en efectivo), que no tiene categoría (y su `categoryId` llega null). */
  category?: Pick<Category, 'id' | 'name' | 'type' | 'isDefault' | 'systemKey' | 'icon'> | null;
};

export const MAX_DESCRIPTION = 200;

/**
 * POST /transactions: el tipo lo fija el botón con el que se inició el registro.
 * La clave (UUID) identifica la acción del usuario: un reintento la reutiliza y el backend no crea un segundo movimiento.
 */
export function createTransaction(data: NewTransaction, idempotencyKey: string) {
  return authenticatedRequest<Transaction>('/transactions', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

export type TransactionFilters = {
  /** Fecha inicial, incluida (YYYY-MM-DD). */
  from?: string;
  /** Fecha final, incluida (YYYY-MM-DD). */
  to?: string;
  /** Solo ingresos o solo egresos. */
  type?: TransactionType;
  limit?: number;
  /** Cursor opaco que devolvió la página anterior. */
  cursor?: string;
};

export type TransactionPage = {
  items: ListedTransaction[];
  /** null cuando ya no hay más páginas. */
  nextCursor: string | null;
};

/** Cómo se hizo el último registro de un tipo; `cardId` solo con tarjeta de crédito. */
export type LastPaymentMethod = {
  paymentMethod: ListedPaymentMethod | null;
  cardId: string | null;
};

export function getLastPaymentMethod(type: TransactionType) {
  return authenticatedRequest<LastPaymentMethod>(`/transactions/last-payment-method?type=${type}`);
}

/** Un movimiento tal como lo lista GET /transactions. */
export type ListedTransaction = Omit<Transaction, 'paymentMethod'> & {
  paymentMethod: ListedPaymentMethod;
};

/**
 * GET /transactions: más recientes primero (fecha descendente), con carga progresiva por cursor.
 * El cursor es opaco: se devuelve tal cual, sin interpretarlo.
 */
export function listTransactions(filters: TransactionFilters = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return authenticatedRequest<TransactionPage>(`/transactions${text ? `?${text}` : ''}`);
}

/** Campos que se pueden cambiar con PATCH /transactions/:id (todos opcionales, al menos uno). */
export type TransactionChanges = Partial<NewTransaction>;

/**
 * PATCH /transactions/:id: solo cambia lo que se envía. Al cambiar el tipo hay que enviar también una categoría
 * del nuevo tipo. Responde con la transacción completa y actualizada. No lleva Idempotency-Key: repetirlo es seguro.
 */
export function updateTransaction(id: string, changes: TransactionChanges) {
  return authenticatedRequest<ListedTransaction>(`/transactions/${id}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** DELETE /transactions/:id: borrado inmediato y permanente (204 sin cuerpo). Un 404 al repetirlo significa que ya no existe. */
export function deleteTransaction(id: string) {
  return authenticatedRequest<void>(`/transactions/${id}`, { method: 'DELETE' });
}
