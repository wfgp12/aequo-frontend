import { getBudgetSummary, listFixedObligations } from '@/lib/api/budgets';
import { obligationsLoadFailure, summaryLoadFailure } from '@/lib/domain/budgets';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/**
 * Lo que muestra Presupuesto de un mes: el resumen y los gastos fijos se piden aparte, así que cada uno carga,
 * falla y reintenta por su cuenta. Al cambiar de mes no se ven las cifras del anterior y al volver a la pantalla
 * se piden de nuevo; `reload` repite las dos consultas (tras guardar un cambio).
 */
export function useBudget(month: string) {
  const loadSummary = useCallback(() => getBudgetSummary(month), [month]);
  const loadObligations = useCallback(() => listFixedObligations(month), [month]);
  const summary = useRemoteResource(month, loadSummary, summaryLoadFailure, true);
  const obligations = useRemoteResource(month, loadObligations, obligationsLoadFailure, true);

  return {
    summary,
    obligations,
    reload: () => {
      summary.reload();
      obligations.reload();
    },
  };
}
