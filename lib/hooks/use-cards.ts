import { listFixedCharges, listCards, listCardPurchases } from '@/lib/api/cards';
import {
  fixedChargesLoadFailure,
  cardsLoadFailure,
  purchasesLoadFailure,
} from '@/lib/domain/cards';
import { useRemoteList } from '@/lib/hooks/use-remote-list';
import { useCallback } from 'react';

/** Las tarjetas del usuario, ya ordenadas por el backend; con `onFocus` se piden de nuevo al volver a la pantalla. */
export const useCards = (onFocus = false) => useRemoteList(listCards, cardsLoadFailure, onFocus);

/** Todos los cargos fijos de una tarjeta (activos e inactivos), en el orden en que llegan. */
export function useFixedCharges(cardId: string) {
  const load = useCallback(() => listFixedCharges(cardId), [cardId]);
  return useRemoteList(load, fixedChargesLoadFailure);
}

/** Todas las compras y avances de una tarjeta, en el orden en que llegan. */
export function useCardPurchases(cardId: string) {
  const load = useCallback(() => listCardPurchases(cardId), [cardId]);
  return useRemoteList(load, purchasesLoadFailure);
}
