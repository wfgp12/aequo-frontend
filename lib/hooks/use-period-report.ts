import { getPeriodReport } from '@/lib/api/reports';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR = 'No pudimos cargar tus ingresos y egresos. Inténtalo de nuevo en unos minutos.';

/** Los totales del periodo (un mes, un rango o, sin nada, el mes actual). */
export function usePeriodReport(period: { month?: string; from?: string; to?: string }) {
  return useReport(getPeriodReport, LOAD_ERROR, period);
}
