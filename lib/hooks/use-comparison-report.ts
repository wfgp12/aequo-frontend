import { getComparisonReport, type ReportPeriod, type ComparisonType } from '@/lib/api/reports';
import { t } from '@/lib/domain/texts';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR = t('comparisonFailed');

// Funciones estables para el hook genérico; la comparación solo entiende rangos de meses, no un mes suelto
const forType = (type: ComparisonType) => (period?: ReportPeriod) =>
  getComparisonReport(type, period && 'from' in period ? period : undefined);
const FETCHERS = {
  balance: forType('balance'),
  'income-expenses': forType('income-expenses'),
  category: forType('category'),
};

/** La comparación entre meses del tipo y el rango de meses (YYYY-MM) dados. */
export function useComparisonReport(type: ComparisonType, period: { from: string; to: string }) {
  return useReport(FETCHERS[type], LOAD_ERROR, period, type);
}
