import { NetworkError } from '@/lib/api/client';
import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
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

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown, whatLoaded: string) {
  return e instanceof NetworkError
    ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    : `No pudimos cargar ${whatLoaded}. Inténtalo de nuevo en unos minutos.`;
}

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

  const key = `${from ?? ''}|${to ?? ''}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando la primera página
  const current = data?.key === key ? data : null;

  useEffect(() => {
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
            error: errorMessage(e, 'tus movimientos'),
            loadMoreError: null,
          });
      });
    return () => {
      active = false;
    };
  }, [key, from, to]);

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
      setData((d) =>
        d?.key === key ? { ...d, loadMoreError: errorMessage(e, 'más movimientos') } : d,
      );
    } finally {
      loadingMoreInFlight.current = false;
      setLoadingMore(false);
    }
  }, [current, from, to, key]);

  return {
    ...view(current),
    loadingMore,
    loadMore,
    reload: () => setAttempt((n) => n + 1),
  };
}
