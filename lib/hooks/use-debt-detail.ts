import { listDebtPayments, listDebts } from '@/lib/api/debts';
import { debtDetailLoadFailure } from '@/lib/domain/debts';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/**
 * El detalle de una deuda: ella y sus abonos, pedidos juntos para que el resumen y el historial salgan del mismo
 * momento. No hay consulta de una sola deuda: se busca en la lista (`debt` es null si ya no viene).
 */
export function useDebtDetail(id: string) {
  const load = useCallback(async () => {
    const [debts, payments] = await Promise.all([listDebts(), listDebtPayments(id)]);
    return { debt: debts.find((d) => d.id === id) ?? null, payments };
  }, [id]);
  return useRemoteResource(id, load, debtDetailLoadFailure);
}
