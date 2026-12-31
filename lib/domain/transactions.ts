import { t } from '@/lib/domain/texts';
import { categoryName } from '@/lib/domain/categories';
import { LANGUAGE } from '@/lib/utils/language';
import { isCase, changeErrorMessage, hasCode } from '@/lib/domain/errors';
import type { Category, TransactionType } from '@/lib/api/categories';
import { formatPesos } from '@/lib/utils/money';
import type {
  TransactionChanges,
  PaymentMethod,
  ListedPaymentMethod,
  ListedTransaction,
} from '@/lib/api/transactions';

export type DaySection = { date: string; data: ListedTransaction[] };

/** Agrupa por día respetando el orden recibido (el backend ya entrega fecha descendente). */
export function groupByDay(items: ListedTransaction[]): DaySection[] {
  const sections: DaySection[] = [];
  for (const item of items) {
    const last = sections[sections.length - 1];
    if (last?.date === item.date) last.data.push(item);
    else sections.push({ date: item.date, data: [item] });
  }
  return sections;
}

export const PAYMENT_METHOD_LABEL: Record<ListedPaymentMethod, string> = {
  CASH: t('cash'),
  DEBIT: t('debitCard'),
  CREDIT_CARD: t('creditCard'),
  TRANSFER: t('transfer'),
};

/** "− $ 45.000" para un egreso y "+ $ 3.400.000" para un ingreso. */
export function signedAmount(item: Pick<ListedTransaction, 'type' | 'amount'>) {
  return `${item.type === 'INCOME' ? '+' : '−'} $ ${formatPesos(item.amount)}`;
}

/** Cómo se llaman los movimientos que no son ordinarios: no tienen categoría y se gestionan en su módulo. */
const FLOW_TYPE_LABEL: Partial<Record<ListedTransaction['flowType'], string>> = {
  BORROWED_MONEY: t('moneyReceived'),
  CARD_PAYMENT: t('cardPayment'),
  DEBT_PAYMENT: t('debtPayment'),
};

// Las descripciones que el backend pone cuando el usuario no escribe una nota (solo fuera de lo ordinario)
// Un Map: una nota como "constructor" no debe encontrar nada heredado de un objeto
const ENGLISH_DEFAULT_DESCRIPTIONS = new Map([
  ['Avance en efectivo', 'Cash advance'],
  ['Pago de tarjeta', 'Card payment'],
  ['Préstamo recibido', 'Loan received'],
  ['Abono a deuda', 'Debt payment'],
]);

/** La nota que puso el sistema, traducida solo si coincide exacta; cualquier otra se ve tal cual. */
export function systemDescription(description: string) {
  return (LANGUAGE === 'en' && ENGLISH_DEFAULT_DESCRIPTIONS.get(description)) || description;
}

const shownDescription = ({ description, flowType }: ListedTransaction) =>
  flowType === 'REGULAR' ? description : systemDescription(description);

/** Solo los movimientos ordinarios se editan o eliminan desde Movimientos (dinero recibido, pagos y abonos, no). */
export const isEditable = (item: Pick<ListedTransaction, 'flowType'>) =>
  item.flowType === 'REGULAR';

/** Título de la fila: la nota si la hay; si no, la categoría (un pago de tarjeta no tiene: "Pago de tarjeta"). */
export function transactionTitle(item: ListedTransaction) {
  const noCategory = item.flowType === 'CARD_PAYMENT' ? t('cardPayment') : t('noCategory');
  return shownDescription(item) || (item.category ? categoryName(item.category) : noCategory);
}

/** Subtítulo: "Categoría · Método" ("Pago de tarjeta · Método" y similares si no es ordinario); sin nota, solo el método. */
export function transactionSubtitle(item: ListedTransaction) {
  const method = PAYMENT_METHOD_LABEL[item.paymentMethod];
  const flowLabel = FLOW_TYPE_LABEL[item.flowType];
  if (flowLabel) return `${flowLabel} · ${method}`;
  return item.description && item.category ? `${categoryName(item.category)} · ${method}` : method;
}

/** Estado del formulario de la hoja "Editar movimiento". */
export type TransactionForm = {
  type: TransactionType;
  /** Monto en pesos; vacío si no hay nada escrito. */
  value: string;
  /** null mientras el usuario no elige una del tipo nuevo. */
  category: Pick<Category, 'id' | 'name' | 'type' | 'isDefault' | 'systemKey' | 'icon'> | null;
  method: ListedPaymentMethod;
  /** YYYY-MM-DD */
  date: string;
  description: string;
};

export function formFromTransaction(item: ListedTransaction): TransactionForm {
  return {
    type: item.type,
    value: String(item.amount),
    category: item.category ?? null,
    method: item.paymentMethod,
    date: item.date,
    description: item.description,
  };
}

/**
 * Solo los campos que cambiaron respecto del movimiento original, como pide PATCH /transacciones/:id.
 * Si cambió el tipo, siempre se envía también la categoría (del tipo nuevo).
 */
export function formChanges(original: ListedTransaction, f: TransactionForm): TransactionChanges {
  const changes: TransactionChanges = {};
  const typeChanged = f.type !== original.type;
  if (typeChanged) changes.type = f.type;
  if (Number(f.value) !== original.amount) changes.amount = Number(f.value);
  if (f.date !== original.date) changes.date = f.date;
  if (f.category && (typeChanged || f.category.id !== original.categoryId)) {
    changes.categoryId = f.category.id;
  }
  // El selector no ofrece la tarjeta de crédito, así que un método distinto siempre es uno de los tres que acepta el backend
  if (f.method !== original.paymentMethod) changes.paymentMethod = f.method as PaymentMethod;
  if (f.description.trim() !== original.description) changes.description = f.description.trim();
  return changes;
}

export function categoryNotice(type: TransactionType) {
  return type === 'INCOME' ? t('chooseIncomeCategory') : t('chooseExpenseCategory');
}

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
export function saveTransactionErrorMessage(e: unknown) {
  // El movimiento sigue ahí: lo que se eliminó (en otro dispositivo) es la categoría elegida
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGoneOnEdit');
  if (isCase(e, 404, 'TRANSACTION_NOT_FOUND')) return t('transactionGone');
  if (isCase(e, 409, 'TRANSACTION_OWNED_BY_OTHER_MODULE')) return t('cannotEditHere');
  return changeErrorMessage(e, t('saveChangesFailed'));
}

export function deleteTransactionErrorMessage(e: unknown) {
  if (isCase(e, 409, 'TRANSACTION_OWNED_BY_OTHER_MODULE')) return t('cannotDeleteHere');
  return changeErrorMessage(e, t('deleteTransactionFailed'));
}
