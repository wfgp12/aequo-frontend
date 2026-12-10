import { listFixedCharges, listCards } from '@/lib/api/cards';
import { fixedChargesLoadFailure, cardsLoadFailure } from '@/lib/domain/cards';
import { useRemoteList } from '@/lib/hooks/use-remote-list';
import { useCallback } from 'react';

/** Las tarjetas del usuario, ya ordenadas por el backend; con `onFocus` se piden de nuevo al volver a la pantalla. */
export const useCards = (onFocus = false) => useRemoteList(listCards, cardsLoadFailure, onFocus);

/** Todos los cargos fijos de una tarjeta (activos e inactivos), en el orden en que llegan. */
export function useFixedCharges(cardId: string) {
  const load = useCallback(() => listFixedCharges(cardId), [cardId]);
  return useRemoteList(load, fixedChargesLoadFailure);
}
