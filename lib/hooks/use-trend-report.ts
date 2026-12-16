import { getTrendReport, type ReportPeriod } from '@/lib/api/reports';
import { t } from '@/lib/domain/texts';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR = t('trendFailed');

// Función estable para el hook genérico; la evolución solo entiende rangos de meses, no un mes suelto
const get = (period?: ReportPeriod) =>
  getTrendReport(period && 'from' in period ? period : undefined);

/** El balance mes a mes del rango de meses (YYYY-MM) dado. */
export function useTrendReport(period: { from: string; to: string }) {
  return useReport(get, LOAD_ERROR, period);
}
