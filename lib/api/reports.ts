import { authenticatedRequest } from './authenticated';
import type { SystemKey } from './categories';

/** Un mes (YYYY-MM) o un rango de fechas (YYYY-MM-DD, ambas incluidas). Sin periodo, el backend usa el mes actual. */
export type ReportPeriod = { month: string } | { from: string; to: string };

/** Totales del periodo ya calculados por el backend; el frontend solo los muestra (RNF-11). */
export type PeriodReport = {
  from: string;
  to: string;
  income: number;
  expenses: number;
  cardPayments: number;
  debtPayments: number;
  borrowedMoney: number;
  balance: number;
};

/** Un gasto por categoría ya calculado por el backend; `categoryId` es null en "Sin categoría". */
export type CategorySpending = {
  categoryId: string | null;
  name: string;
  /** Clave de las categorías generales, para traducirlas; el backend aún puede no enviarla. */
  systemKey?: SystemKey | null;
  total: number;
  /** Porcentaje del total de egresos del periodo, ya calculado por el backend. */
  percentage: number;
};

/** Egresos del periodo por categoría, en el orden que manda el backend (RNF-11). */
export type CategoryReport = {
  from: string;
  to: string;
  total: number;
  categories: CategorySpending[];
};

/** Balance de un mes (YYYY-MM) ya calculado por el backend; el frontend solo lo presenta (RNF-11). */
export type TrendPoint = {
  period: string;
  balance: number;
};

/** Balance mes a mes, en el orden que manda el backend; `from` y `to` son null si no hay movimientos ni rango. */
export type TrendReport = {
  from: string | null;
  to: string | null;
  points: TrendPoint[];
};

export type ComparisonType = 'balance' | 'income-expenses' | 'category';

/** Un mes (YYYY-MM) de la comparación; según el tipo trae solo algunos de estos campos (ya calculados, RNF-11). */
export type ComparisonPeriod = {
  period: string;
  balance?: number;
  income?: number;
  expenses?: number;
  total?: number;
  categories?: CategorySpending[];
};

/** Comparación entre meses, en el orden que manda el backend; los meses sin movimientos no vienen. */
export type ComparisonReport = {
  type: ComparisonType;
  from: string | null;
  to: string | null;
  periods: ComparisonPeriod[];
};

/** Ruta del reporte con la consulta del periodo (sin periodo, el backend usa el mes actual). */
function reportPath(route: string, period?: Record<string, string>) {
  const text = new URLSearchParams(period).toString();
  return `${route}${text ? `?${text}` : ''}`;
}

/** GET /reports/periodo: se devuelve el cuerpo tal cual, sin redondear (el redondeo es al mostrar). */
export function getPeriodReport(period?: ReportPeriod) {
  return authenticatedRequest<PeriodReport>(reportPath('/reports/period', period));
}

/** GET /reports/categories: se devuelve el cuerpo tal cual, sin reordenar ni recalcular. */
export function getCategoryReport(period?: ReportPeriod) {
  return authenticatedRequest<CategoryReport>(reportPath('/reports/categories', period));
}

/** GET /reports/evolucion con meses YYYY-MM: solo se envían los extremos definidos; el cuerpo llega tal cual. */
export function getTrendReport(period: { from?: string; to?: string } = {}) {
  const ends = Object.fromEntries(
    Object.entries(period).filter((pair): pair is [string, string] => pair[1] !== undefined),
  );
  return authenticatedRequest<TrendReport>(reportPath('/reports/trend', ends));
}

/** GET /reports/comparacion con meses YYYY-MM: consulta en orden tipo, desde, hasta, sin extremos vacíos; cuerpo tal cual. */
export function getComparisonReport(
  type: ComparisonType,
  { from, to }: { from?: string; to?: string } = {},
) {
  const query = {
    type,
    ...(from !== undefined && { from }),
    ...(to !== undefined && { to }),
  };
  return authenticatedRequest<ComparisonReport>(reportPath('/reports/comparison', query));
}
