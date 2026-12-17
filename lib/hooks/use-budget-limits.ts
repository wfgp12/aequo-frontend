import { listBudgets } from '@/lib/api/budgets';
import { listCategories } from '@/lib/api/categories';
import { limitsLoadFailure } from '@/lib/domain/budgets';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

const loadCategories = () => listCategories('EXPENSE');

/**
 * Las categorías de egresos y los límites de un mes: hasta que llegan las dos se ve el indicador de carga, y si una
 * falla, un solo aviso. `retry` repite solo la que falló; `reload` las dos (tras guardar o quitar un límite).
 */
export function useBudgetLimits(month: string) {
  const loadBudgets = useCallback(() => listBudgets(month), [month]);
  const categories = useRemoteResource('categories', loadCategories, limitsLoadFailure);
  const budgets = useRemoteResource(month, loadBudgets, limitsLoadFailure);

  return {
    categories: categories.data ?? [],
    budgets: budgets.data ?? [],
    loading: categories.loading || budgets.loading,
    failure: categories.failure ?? budgets.failure,
    retry: () => {
      if (categories.failure) categories.reload();
      if (budgets.failure) budgets.reload();
    },
    reload: () => {
      categories.reload();
      budgets.reload();
    },
  };
}
