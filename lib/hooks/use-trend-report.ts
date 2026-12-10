import { getTrendReport, type ReportPeriod } from '@/lib/api/reports';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR =
  'No pudimos cargar la evolución de tu balance. Inténtalo de nuevo en unos minutos.';

// Función estable para el hook genérico; la evolución solo entiende rangos de meses, no un mes suelto
const get = (period?: ReportPeriod) =>
  getTrendReport(period && 'from' in period ? period : undefined);

/** El balance mes a mes del rango de meses (YYYY-MM) dado. */
export function useTrendReport(period: { from: string; to: string }) {
  return useReport(get, LOAD_ERROR, period);
}
