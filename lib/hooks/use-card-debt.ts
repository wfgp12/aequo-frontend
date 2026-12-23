import type { Card } from '@/lib/api/cards';
import { getDebtSummary } from '@/lib/api/debt-summary';
import { cardDebtLoadFailure } from '@/lib/domain/cards';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import { useCallback } from 'react';

/**
 * La deuda en tarjetas del usuario. Cada lista nueva de tarjetas (al volver a la pantalla o tras un cambio) la
 * vuelve a pedir; mientras llega se sigue viendo la anterior.
 */
export function useCardDebt(cards: Card[]) {
  // `cards` no se usa dentro: está para que la consulta se repita cuando llega una lista nueva
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => getDebtSummary(), [cards]);
  return useRemoteResource('', load, cardDebtLoadFailure);
}
