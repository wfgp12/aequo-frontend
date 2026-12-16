import { getPeriodReport } from '@/lib/api/reports';
import { t } from '@/lib/domain/texts';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR = t('periodReportFailed');

/** Los totales del periodo (un mes, un rango o, sin nada, el mes actual). */
export function usePeriodReport(period: { month?: string; from?: string; to?: string }) {
  return useReport(getPeriodReport, LOAD_ERROR, period);
}
