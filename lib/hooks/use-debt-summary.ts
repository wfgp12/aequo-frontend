import { getDebtSummary } from '@/lib/api/debt-summary';
import { debtSummaryLoadFailure } from '@/lib/domain/debts';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';

/** La deuda a hoy (no depende del mes elegido): se pide al abrir la pantalla y cada vez que vuelve a ella. */
export function useDebtSummary() {
  return useRemoteResource('', getDebtSummary, debtSummaryLoadFailure, true);
}
