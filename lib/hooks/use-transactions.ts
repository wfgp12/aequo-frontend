import { t } from '@/lib/domain/texts';
import { failureMessage } from '@/lib/domain/errors';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { onGenerated } from '@/lib/session/recurring-generation';
import { useCallback, useEffect, useRef, useState } from 'react';

type Filters = { from?: string; to?: string };

type Data = {
  /** Identifica la consulta a la que pertenecen estos datos (filtros e intento de recarga). */
  key: string;
  items: ListedTransaction[];
  nextCursor: string | null;
  error: string | null;
  loadMoreError: string | null;
};

// Lo que ve la pantalla de una consulta: vacío mientras carga la primera página
function view(current: Data | null) {
  return {
    items: current?.items ?? [],
    loading: current === null,
    error: current?.error ?? null,
    hasMore: Boolean(current?.nextCursor),
    loadMoreError: current?.loadMoreError ?? null,
  };
}

/**
 * Lista progresiva de movimientos: la primera página al abrir o al cambiar los filtros, y las siguientes
 * con loadMore() usando el cursor opaco del backend, hasta que ya no haya más.
 */
export function useTransactions({ from, to }: Filters) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreInFlight = useRef(false);

  // Si la generación de ingresos recurrentes creó movimientos, se vuelve a pedir desde la primera página (D15)
  useEffect(() => onGenerated(() => setAttempt((n) => n + 1)), []);

  const key = `${from ?? ''}|${to ?? ''}|${attempt}`;
  // Un rango al revés no se le pide al backend: la pantalla lo explica (CA-RF08-28)
  const inverted = Boolean(from && to && from > to);
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando la primera página
  const current = data?.key === key ? data : null;

  useEffect(() => {
    if (inverted) return;
    let active = true;
    listTransactions({ from, to })
      .then((page) => {
        if (active)
          setData({
            key,
            items: page.items,
            nextCursor: page.nextCursor,
            error: null,
            loadMoreError: null,
          });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
        if (active)
          setData({
            key,
            items: [],
            nextCursor: null,
            error: failureMessage(e, t('transactionsLoadFailed')),
            loadMoreError: null,
          });
      });
    return () => {
      active = false;
    };
  }, [key, from, to, inverted]);

  const loadMore = useCallback(async () => {
    if (!current?.nextCursor || loadingMoreInFlight.current) return;
    loadingMoreInFlight.current = true;
    setLoadingMore(true);
    try {
      const page = await listTransactions({ from, to, cursor: current.nextCursor });
      setData((d) =>
        d?.key === key
          ? {
              ...d,
              items: [...d.items, ...page.items],
              nextCursor: page.nextCursor,
              loadMoreError: null,
            }
          : d,
      );
    } catch (e) {
      const loadMoreError = failureMessage(e, t('moreTransactionsLoadFailed'));
      setData((d) => (d?.key === key ? { ...d, loadMoreError } : d));
    } finally {
      loadingMoreInFlight.current = false;
      setLoadingMore(false);
    }
  }, [current, from, to, key]);

  return {
    ...view(current),
    inverted,
    loadingMore,
    loadMore,
    reload: () => setAttempt((n) => n + 1),
  };
}
