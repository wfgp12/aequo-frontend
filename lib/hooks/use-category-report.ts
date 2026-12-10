import { getCategoryReport } from '@/lib/api/reports';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR =
  'No pudimos cargar tus egresos por categoría. Inténtalo de nuevo en unos minutos.';

/** Los egresos del periodo por categoría (un mes, un rango o, sin nada, el mes actual). */
export function useCategoryReport(period: { month?: string; from?: string; to?: string }) {
  return useReport(getCategoryReport, LOAD_ERROR, period);
}
