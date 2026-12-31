import type { Category, SystemKey } from '@/lib/api/categories';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';

// Datos de ejemplo de criteria/07-income-contributions.md (ingresos recurrentes). No son pruebas: Jest solo corre
// los archivos *.test.ts(x).

const AT = '2026-12-01T12:00:00.000Z';

export const income = (changes: Partial<RecurringIncome> = {}): RecurringIncome => ({
  id: 'ri-salary',
  categoryId: 'c-salary',
  description: 'Salario',
  amount: 3500000,
  dayOfMonth: 30,
  paymentMethod: 'TRANSFER',
  active: true,
  createdAt: AT,
  updatedAt: AT,
  ...changes,
});

export const SALARY = income();
export const RENT = income({
  id: 'ri-rent',
  categoryId: 'c-other-income',
  description: 'Arriendo de local',
  amount: 800000,
  dayOfMonth: 5,
  paymentMethod: 'CASH',
});
export const CLASSES = income({
  id: 'ri-classes',
  categoryId: 'u-clases',
  description: 'Clases particulares',
  amount: 250000,
  dayOfMonth: 18,
  paymentMethod: 'DEBIT',
  active: false,
});
export const INCOMES = [SALARY, RENT, CLASSES];

export const incomeCategory = (
  id: string,
  name: string,
  systemKey: SystemKey | null,
): Category => ({
  id,
  name,
  type: 'INCOME',
  isDefault: systemKey !== null,
  systemKey,
  icon: 'TAG',
  entries: 0,
  usageCount: 0,
});

export const CATEGORIES = [
  incomeCategory('c-salary', 'Salario', 'SALARY'),
  incomeCategory('c-other-income', 'Otros ingresos', 'OTHER_INCOME'),
  incomeCategory('u-clases', 'Clases', null),
];

/** Una transacción tal como la entrega la generación (la forma de POST /transactions). */
export const generated = (id = 't-gen-1') => ({
  id,
  type: 'INCOME' as const,
  amount: 3500000,
  date: '2026-12-18',
  categoryId: 'c-salary',
  paymentMethod: 'TRANSFER' as const,
  description: 'Salario',
  flowType: 'REGULAR' as const,
  createdAt: AT,
});
