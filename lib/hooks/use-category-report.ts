import { getCategoryReport } from '@/lib/api/reports';
import { t } from '@/lib/domain/texts';
import { useReport } from '@/lib/hooks/use-report';

const LOAD_ERROR = t('categoryReportFailed');

/** Los egresos del periodo por categoría (un mes, un rango o, sin nada, el mes actual). */
export function useCategoryReport(period: { month?: string; from?: string; to?: string }) {
  return useReport(getCategoryReport, LOAD_ERROR, period);
}
