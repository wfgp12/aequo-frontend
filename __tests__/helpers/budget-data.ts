import type { BudgetSummary, FixedObligation } from '@/lib/api/budgets';
import type { Card, CreditPurchase } from '@/lib/api/cards';
import type { Category, SystemKey } from '@/lib/api/categories';
import type { ListedTransaction } from '@/lib/api/transactions';

// Datos de ejemplo de criteria/07-budgets.md. No son pruebas: Jest solo corre los archivos *.test.ts(x).

const AT = '2026-12-01T12:00:00.000Z';

export const category = (id: string, name: string, systemKey: SystemKey | null): Category => ({
  id,
  name,
  type: 'EXPENSE',
  isDefault: systemKey !== null,
  systemKey,
  icon: 'TAG',
  entries: 0,
  usageCount: 0,
});

export const CATEGORIES = [
  category('c-food', 'Alimentación', 'FOOD'),
  category('c-transport', 'Transporte', 'TRANSPORT'),
  category('c-serv', 'Servicios', null),
];

export const BUDGETS = [
  { id: 'b-food', categoryId: 'c-food', period: '2026-12', amount: 600000 },
  { id: 'b-transport', categoryId: 'c-transport', period: '2026-12', amount: 250000 },
].map((b) => ({ ...b, createdAt: AT, updatedAt: AT }));

export const row = (
  categoryId: string | null,
  name: string,
  systemKey: SystemKey | null,
  [budgeted, actual, difference, projected, percentage]: [
    number | null,
    number,
    number | null,
    number,
    number | null,
  ],
) => ({ categoryId, name, systemKey, budgeted, actual, difference, projected, percentage });

export const SUMMARY: BudgetSummary = {
  period: '2026-12',
  pending: {
    obligations: 180000,
    cards: 99802.133172,
    total: 279802.133172,
    byCard: [
      {
        cardId: 'card-visa',
        name: 'Visa',
        estimated: 149802.133172,
        paid: 50000,
        pending: 99802.133172,
      },
    ],
  },
  categories: [
    row('c-food', 'Alimentación', 'FOOD', [600000, 620000, 20000, 620000, 103.333333]),
    row('c-home', 'Hogar', 'HOME', [900000, 900000, 0, 900000, 100]),
    row('c-serv', 'Servicios', null, [180000, 0, -180000, 180000, 0]),
    row('c-tech', 'Tecnología', null, [null, 80000, null, 80000, null]),
    row('c-transport', 'Transporte', 'TRANSPORT', [250000, 180000.4, -69999.6, 180000.4, 72.00016]),
  ],
  totals: { budgeted: 1930000, actual: 1780000.4, projected: 1960000.4 },
};

export const EMPTY_SUMMARY: BudgetSummary = {
  period: '2026-12',
  pending: { obligations: 0, cards: 0, total: 0, byCard: [] },
  categories: [],
  totals: { budgeted: 0, actual: 0, projected: 0 },
};

export const obligation = (changes: Partial<FixedObligation> = {}): FixedObligation => ({
  id: 'ob-energia',
  categoryId: 'c-serv',
  period: '2026-12',
  description: 'Energía',
  budgetedAmount: 120000,
  paid: false,
  transactionId: null,
  purchaseId: null,
  payment: null,
  createdAt: AT,
  updatedAt: AT,
  ...changes,
});

export const RENT = obligation({
  id: 'ob-arriendo',
  categoryId: 'c-home',
  description: 'Arriendo',
  budgetedAmount: 900000,
  paid: true,
  transactionId: 'tx-arriendo',
  payment: { amount: 900000, date: '2026-12-05', cardId: null },
});
export const ENERGY = obligation();
export const WATER = obligation({ id: 'ob-agua', description: 'Agua', budgetedAmount: 60000 });
export const OBLIGATIONS = [RENT, ENERGY, WATER];

export const VISA: Card = {
  id: 'card-visa',
  name: 'Visa',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  // Cupo, días y deuda de la tarjeta (paquete #131): sin datos
  ...{
    creditLimit: null,
    cutoffDay: null,
    paymentDay: null,
    availableCredit: null,
    nextPayment: null,
  },
  totalDebt: 0,
  createdAt: AT,
  updatedAt: AT,
};

export const purchase = (changes: Partial<CreditPurchase> = {}): CreditPurchase => ({
  id: 'buy-internet',
  cardId: 'card-visa',
  categoryId: 'c-serv',
  type: 'PURCHASE',
  description: 'Internet anual',
  value: 1254700,
  installments: 12,
  date: '2026-12-10',
  firstPayment: '2026-12',
  lastPaymentMonth: '2027-11',
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  installment: 119802.13,
  createdAt: AT,
  updatedAt: AT,
  ...changes,
});

export const movement = (changes: Partial<ListedTransaction> = {}): ListedTransaction => ({
  id: 'tx-luz',
  type: 'EXPENSE',
  amount: 130000,
  date: '2026-12-05',
  categoryId: 'c-serv',
  paymentMethod: 'CASH',
  description: 'Recibo de luz',
  flowType: 'REGULAR',
  createdAt: AT,
  category: {
    id: 'c-serv',
    name: 'Servicios',
    type: 'EXPENSE',
    isDefault: false,
    systemKey: null,
    icon: 'TAG' as const,
  },
  ...changes,
});
