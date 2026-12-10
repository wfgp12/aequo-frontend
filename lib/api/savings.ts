import { authenticatedRequest } from './authenticated';

export type GoalType = 'FIXED_AMOUNT' | 'PERCENTAGE';

export type SavingsGoal = {
  id: string;
  goalType: GoalType;
  /** Pesos si es FIXED_AMOUNT; porcentaje (0 a 100, con decimales) si es PERCENTAGE. */
  targetValue: number;
  /** Mes de la meta, YYYY-MM. */
  period: string;
  /** Lo que el usuario anotó que ahorró ese mes (0 si no lo ha escrito). */
  actualSavings: number;
  createdAt: string;
  updatedAt: string;
};

/** GET /savings/goals de un solo mes: la meta de ese mes o null si todavía no hay. */
export async function getMonthGoal(month: string): Promise<SavingsGoal | null> {
  const { items } = await authenticatedRequest<{ items: SavingsGoal[] }>(
    `/savings/goals?from=${month}&to=${month}`,
  );
  return items[0] ?? null;
}

/** Progreso del ahorro de un mes, tal como lo calcula el backend (no redondea ni tiene tope). */
export type SavingsProgress = {
  /** YYYY-MM */
  period: string;
  ownIncome: number;
  expenses: number;
  /** Ingresos propios menos egresos del mes: puede ser negativo. */
  monthSavings: number;
  /** null si el mes no tiene meta. */
  goal: { id: string; goalType: GoalType; targetValue: number; goalAmount: number } | null;
  /** Ahorro del mes menos el monto de la meta: negativo = todavía falta. */
  available: number;
  /** null si no hay meta o si el monto de la meta es 0 (meta de porcentaje sin ingresos). */
  progressPercentage: number | null;
};

/** GET /savings/progress del mes (YYYY-MM): todas las cifras vienen calculadas del backend. */
export function getSavingsProgress(month: string) {
  return authenticatedRequest<SavingsProgress>(`/savings/progress?month=${month}`);
}

/**
 * POST /savings/goals: crea la meta de un mes (un 409 si ya existe una).
 * La clave (UUID) identifica la acción del usuario: un reintento la reutiliza y el backend no crea otra.
 */
export function createGoal(
  data: { goalType: GoalType; targetValue: number; period: string },
  idempotencyKey: string,
) {
  return authenticatedRequest<SavingsGoal>('/savings/goals', {
    method: 'POST',
    body: data,
    idempotencyKey,
  });
}

/** PATCH /savings/goals/:id: el tipo y el valor van siempre juntos. Repetirlo es inofensivo, no lleva clave. */
export function updateGoal(id: string, data: { goalType: GoalType; targetValue: number }) {
  return authenticatedRequest<SavingsGoal>(`/savings/goals/${id}`, { method: 'PATCH', body: data });
}

/** PATCH /savings/goals/:id solo con lo que el usuario anotó que ahorró (0 lo borra). Sin clave: repetirlo es inofensivo. */
export function saveActualSavings(id: string, actualSavings: number) {
  return authenticatedRequest<SavingsGoal>(`/savings/goals/${id}`, {
    method: 'PATCH',
    body: { actualSavings },
  });
}

/** Lo anotado mes a mes, de la meta más antigua a la más reciente; los meses sin meta no aparecen. */
export type CumulativeSavings = {
  total: number;
  months: { period: string; actualSavings: number; cumulative: number }[];
};

/** GET /savings/cumulative hasta un mes (YYYY-MM, incluido): las sumas vienen del backend, sin redondear. */
export function getCumulativeSavings(to: string) {
  return authenticatedRequest<CumulativeSavings>(`/savings/cumulative?to=${to}`);
}

/** DELETE /savings/goals/:id: responde 204 sin cuerpo (un 409 si la meta ya tiene ahorro registrado). */
export async function deleteGoal(id: string) {
  await authenticatedRequest<null>(`/savings/goals/${id}`, { method: 'DELETE' });
}
