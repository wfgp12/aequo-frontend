import { authenticatedRequest } from './authenticated';

export type Card = {
  id: string;
  /** Alias de la tarjeta (único por usuario, máximo 50 caracteres). */
  name: string;
  /** Fracción de 0 a 1 (29,21 % es 0.2921). La conversión al porcentaje que ve el usuario está en `lib/domain/rate`. */
  effectiveAnnualRate: number;
  interestFreeSingleInstallment: boolean;
  /** Cupo en pesos; `null` si no se ha registrado. */
  creditLimit: number | null;
  /** Días de 1 a 31, solo informativos. */
  cutoffDay: number | null;
  paymentDay: number | null;
  /** Deuda pendiente en pesos, sin redondear. */
  totalDebt: number;
  /** Cupo menos deuda (puede ser negativo); `null` sin cupo. Es un estimado. */
  availableCredit: number | null;
  /** `null` sin día de pago; `date` es YYYY-MM-DD. */
  nextPayment: { amount: number; date: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type FixedCharge = {
  id: string;
  cardId: string;
  /** Máximo 100 caracteres. */
  description: string;
  /** Pesos al mes, mayor que 0. */
  value: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Una compra a cuotas con tarjeta, o un avance en efectivo (`type` CASH_ADVANCE, sin categoría). */
export type CreditPurchase = {
  id: string;
  cardId: string;
  categoryId: string | null;
  type: 'PURCHASE' | 'CASH_ADVANCE';
  description: string;
  /** Pesos. */
  value: number;
  installments: number;
  /** YYYY-MM-DD */
  date: string;
  /** YYYY-MM */
  firstPayment: string;
  /** YYYY-MM, calculado por el backend. */
  lastPaymentMonth: string;
  /** Fracción de 0 a 1, la tasa que se aplicó al guardar. */
  appliedEffectiveAnnualRate: number;
  interestFreeSingleInstallment: boolean;
  /** Pesos, sin redondear: se redondea al peso solo al mostrarla. */
  installment: number;
  createdAt: string;
  updatedAt: string;
};

/** Lo que responde GET /cards/:cardId/installment-preview: la cuota estimada antes de guardar. */
export type InstallmentPreview = Pick<
  CreditPurchase,
  | 'installment'
  | 'lastPaymentMonth'
  | 'appliedEffectiveAnnualRate'
  | 'interestFreeSingleInstallment'
>;

/** Lo que se paga en un mes con la tarjeta; todos los montos llegan sin redondear (se redondean al mostrarlos). */
export type ProjectedMonth = {
  /** YYYY-MM */
  month: string;
  /** Suma de las cuotas vigentes en el mes (compras y avances). */
  installments: number;
  /** Suma de los cargos fijos activos. */
  fixedCharges: number;
  /** Cuotas más cargos fijos: el total estimado a pagar en el mes. */
  total: number;
  /** Cuotas de los meses posteriores, con intereses y sin cargos fijos. */
  outstandingBalance: number;
};

/** La cuota que una compra o un avance pone en el mes consultado. */
export type MonthInstallment = Pick<CreditPurchase, 'description' | 'type' | 'installment'> & {
  purchaseId: string;
  installmentNumber: number;
  totalInstallments: number;
};

/** Lo que responde GET /cards/:cardId/projection: el mes pedido (`month`) y los meses que le siguen. */
export type CardProjection = ProjectedMonth & {
  cardId: string;
  /** Lo que ya se pagó de la tarjeta en `month` (suma de sus pagos), sin redondear. */
  paid: number;
  /** `paid` menos `total`, calculado por el backend: negativa, falta por pagar; positiva, se pagó de más. */
  difference: number;
  /** Las cuotas de `month`, compra por compra, de la más reciente a la más antigua; sin cargos fijos. */
  details: MonthInstallment[];
  /** Los meses siguientes, contiguos, hasta el último con cuotas; vacío si no hay cuotas después de `month`. */
  projection: ProjectedMonth[];
};

/** Un pago de la tarjeta: es un egreso sin categoría ligado a ella (no se edita: se elimina y se registra de nuevo). */
export type CardPayment = {
  id: string;
  cardId: string;
  /** Pesos, sin redondear: se redondea al peso solo al mostrarlo. */
  value: number;
  /** YYYY-MM-DD */
  date: string;
  paymentMethod: 'CASH' | 'DEBIT' | 'TRANSFER';
  description: string;
  createdAt: string;
};

/** Lo pagado frente a lo estimado en el mes de un pago, ya con ese pago incluido; los montos llegan sin redondear. */
export type PaymentComparison = {
  /** YYYY-MM */
  month: string;
  estimated: number;
  paid: number;
  /** `paid` menos `estimated`: negativa, falta por pagar; positiva, se pagó de más. */
  difference: number;
};

/** `comparison` es `null` cuando el pago se guardó pero el backend no pudo calcularla. */
export type RegisteredCardPayment = CardPayment & { comparison: PaymentComparison | null };

/** Cuerpo de POST …/payments: sin fecha, método ni descripción el backend usa hoy, transferencia y "Pago de tarjeta". */
export type CardPaymentData = Pick<CardPayment, 'value'> &
  Partial<Pick<CardPayment, 'date' | 'paymentMethod' | 'description'>>;

export type InstallmentQuery = Pick<CreditPurchase, 'value' | 'installments' | 'firstPayment'>;

/** El cupo y los días son opcionales: al crear se omiten y al editar `null` borra el dato. */
export type CardData = Pick<
  Card,
  'name' | 'effectiveAnnualRate' | 'interestFreeSingleInstallment'
> &
  Partial<Pick<Card, 'creditLimit' | 'cutoffDay' | 'paymentDay'>>;
export type FixedChargeData = Pick<FixedCharge, 'description' | 'value' | 'active'>;
/** Cuerpo de POST …/purchases: la descripción es obligatoria (1 a 200 caracteres). */
export type PurchaseData = InstallmentQuery &
  Pick<CreditPurchase, 'description'> & { categoryId: string; date?: string };
/** Cuerpo de POST …/cash-advances: sin categoría; la descripción es opcional. */
export type CashAdvanceData = InstallmentQuery & { date?: string; description?: string };

const chargesPath = (cardId: string) => `/cards/${cardId}/charges`;

/** GET /cards: ya vienen ordenadas por nombre y sin paginación. */
export async function listCards(): Promise<Card[]> {
  const { items } = await authenticatedRequest<{ items: Card[] }>('/cards');
  return items;
}

/** GET /cards/:id: la tarjeta tal como está ahora (404 si ya no existe). */
export function getCard(id: string) {
  return authenticatedRequest<Card>(`/cards/${id}`);
}

/** POST /cards: la clave (UUID) identifica la acción del usuario; un reintento la reutiliza. */
export function createCard(data: CardData, idempotencyKey: string) {
  return authenticatedRequest<Card>('/cards', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH /cards/:id: solo los campos que cambian; aquí también se cambia la tasa. Sin clave. */
export function updateCard(id: string, changes: Partial<CardData>) {
  return authenticatedRequest<Card>(`/cards/${id}`, { method: 'PATCH', body: changes });
}

/** DELETE /cards/:id: 204 sin cuerpo; borra también sus cargos fijos (409 si ya tiene pagos o compras). */
export async function deleteCard(id: string) {
  await authenticatedRequest<null>(`/cards/${id}`, { method: 'DELETE' });
}

/** GET /cards/:cardId/charges: todos (activos e inactivos), por fecha de creación. */
export async function listFixedCharges(cardId: string): Promise<FixedCharge[]> {
  const { items } = await authenticatedRequest<{ items: FixedCharge[] }>(chargesPath(cardId));
  return items;
}

/** POST /cards/:cardId/charges, con clave de idempotencia. */
export function createFixedCharge(cardId: string, data: FixedChargeData, idempotencyKey: string) {
  return authenticatedRequest<FixedCharge>(chargesPath(cardId), {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH …/charges/:id: solo los campos que cambian; activar y desactivar es cambiar `active`. Sin clave. */
export function updateFixedCharge(cardId: string, id: string, changes: Partial<FixedChargeData>) {
  return authenticatedRequest<FixedCharge>(`${chargesPath(cardId)}/${id}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** DELETE …/charges/:id: responde 204 sin cuerpo. */
export async function deleteFixedCharge(cardId: string, id: string) {
  await authenticatedRequest<null>(`${chargesPath(cardId)}/${id}`, { method: 'DELETE' });
}

/** POST /cards/:cardId/purchases, con clave de idempotencia: la misma clave en cada reintento. */
export function createPurchase(cardId: string, data: PurchaseData, idempotencyKey: string) {
  return authenticatedRequest<CreditPurchase>(`/cards/${cardId}/purchases`, {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** GET /cards/:cardId/purchases?type=PURCHASE: solo las compras (sin avances), en el orden del backend. */
export async function listPurchases(cardId: string): Promise<CreditPurchase[]> {
  const { items } = await authenticatedRequest<{ items: CreditPurchase[] }>(
    `/cards/${cardId}/purchases?type=PURCHASE`,
  );
  return items;
}

const purchasesPath = (cardId: string) => `/cards/${cardId}/purchases`;

/** GET /cards/:cardId/purchases: compras y avances, en el orden del backend y sin paginación. */
export async function listCardPurchases(cardId: string): Promise<CreditPurchase[]> {
  const { items } = await authenticatedRequest<{ items: CreditPurchase[] }>(purchasesPath(cardId));
  return items;
}

/** PATCH …/purchases/:id: solo los campos que cambian (un avance no admite `categoryId`). Sin clave. */
export function updatePurchase(cardId: string, id: string, changes: Partial<PurchaseData>) {
  return authenticatedRequest<CreditPurchase>(`${purchasesPath(cardId)}/${id}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** DELETE …/purchases/:id: responde 204 sin cuerpo; en un avance borra también el dinero recibido. */
export async function deletePurchase(cardId: string, id: string) {
  await authenticatedRequest<null>(`${purchasesPath(cardId)}/${id}`, { method: 'DELETE' });
}

/** POST /cards/:cardId/cash-advances, con clave de idempotencia. Además crea el dinero recibido en efectivo. */
export function createCashAdvance(cardId: string, data: CashAdvanceData, idempotencyKey: string) {
  return authenticatedRequest<CreditPurchase>(`/cards/${cardId}/cash-advances`, {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** GET /cards/:cardId/installment-preview: vista previa sin efectos (compras y avances), sin clave de idempotencia. */
export function getInstallmentPreview(cardId: string, query: InstallmentQuery) {
  const { value, installments, firstPayment } = query;
  const parameters = new URLSearchParams({
    value: String(value),
    installments: String(installments),
    firstPayment,
  });
  return authenticatedRequest<InstallmentPreview>(
    `/cards/${cardId}/installment-preview?${parameters}`,
  );
}

/** GET /cards/:cardId/projection?month=YYYY-MM: lo que se paga ese mes y los siguientes; lectura sin clave. */
export function getProjection(cardId: string, month: string) {
  return authenticatedRequest<CardProjection>(`/cards/${cardId}/projection?month=${month}`);
}

const paymentsPath = (cardId: string) => `/cards/${cardId}/payments`;

/** POST /cards/:cardId/payments, con clave de idempotencia: responde el pago y su comparación con lo estimado. */
export function createCardPayment(cardId: string, data: CardPaymentData, idempotencyKey: string) {
  return authenticatedRequest<RegisteredCardPayment>(paymentsPath(cardId), {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** GET /cards/:cardId/payments[?month=YYYY-MM]: el más reciente primero; sin `month`, todos. */
export async function listCardPayments(cardId: string, month?: string): Promise<CardPayment[]> {
  const { items } = await authenticatedRequest<{ items: CardPayment[] }>(
    `${paymentsPath(cardId)}${month ? `?month=${month}` : ''}`,
  );
  return items;
}

/** DELETE /cards/:cardId/payments/:paymentId: responde 204 sin cuerpo. */
export async function deleteCardPayment(cardId: string, paymentId: string) {
  await authenticatedRequest<null>(`${paymentsPath(cardId)}/${paymentId}`, { method: 'DELETE' });
}
