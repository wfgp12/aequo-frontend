import { fetchDebts, listDebts } from '@/lib/api/debts';
import { loansLoadFailure } from '@/lib/domain/debts';
import { useRemoteList } from '@/lib/hooks/use-remote-list';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';

/** Las deudas del usuario; con `onFocus` se piden de nuevo al volver a la pantalla. */
export const useDebts = (onFocus = false) => useRemoteList(listDebts, loansLoadFailure, onFocus);

/** Las deudas con lo que se debe en total (como las dio el backend); se piden de nuevo al volver a la pantalla. */
export const useDebtsSummary = () => useRemoteResource('', fetchDebts, loansLoadFailure, true);
