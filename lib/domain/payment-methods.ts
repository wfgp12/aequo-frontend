import type { TransactionType } from '@/lib/api/categories';
import type { PaymentMethod } from '@/lib/api/transactions';

export type PaymentMethodOption = { label: string; value: PaymentMethod | 'CREDIT_CARD' };

const OPTIONS: PaymentMethodOption[] = [
  { label: 'Efectivo', value: 'CASH' },
  { label: 'Tarjeta débito', value: 'DEBIT' },
  { label: 'Tarjeta crédito', value: 'CREDIT_CARD' },
  { label: 'Transferencia', value: 'TRANSFER' },
];

/** Los métodos con que se paga algo ya existente: una tarjeta no se paga con otra tarjeta de crédito. */
export const NON_CREDIT_METHODS = OPTIONS.filter(
  (o): o is { label: string; value: PaymentMethod } => o.value !== 'CREDIT_CARD',
);

/** Opciones del selector: la tarjeta de crédito solo aplica a los egresos. */
export function paymentMethodOptions(type: TransactionType) {
  return type === 'EXPENSE' ? OPTIONS : NON_CREDIT_METHODS;
}

/** Al editar un movimiento no se puede pasar a tarjeta: una compra con tarjeta no es un movimiento. */
export const CARD_NOTICE_ON_EDIT =
  'Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método.';
