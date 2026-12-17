import { listTransactions, type ListedTransaction } from '@/lib/api/transactions';
import { choicesLoadFailure } from '@/lib/domain/budgets';
import { isApiStatus } from '@/lib/domain/errors';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import { useCallback, useEffect, useRef, useState } from 'react';

const PAGE = 100;

type Data = {
  /** A qué consulta pertenecen estos datos (desde qué fecha e intento de recarga). */
  key: string;
  items: ListedTransaction[];
  nextCursor: string | null;
  failure: LoadFailure | null;
  /** Falló "Ver más": las filas ya mostradas se conservan. */
  moreFailure: LoadFailure | null;
};

/**
 * Los egresos desde `from` para elegir con cuál se pagó un gasto fijo: la primera página al abrir y las siguientes con
 * `loadMore` (el cursor es opaco). Si "Ver más" falla se conservan las filas y `loadMore` vuelve a pedir esa misma página.
 */
export function useExpenseChoices(from: string) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);

  const key = `${from}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando la primera página
  const current = data?.key === key ? data : null;

  useEffect(() => {
    let active = true;
    listTransactions({ from, type: 'EXPENSE', limit: PAGE })
      .then((page) => {
        if (active) {
          setData({
            key,
            items: page.items,
            nextCursor: page.nextCursor,
            failure: null,
            moreFailure: null,
          });
        }
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio
        if (active && !isApiStatus(e, 401)) {
          setData({
            key,
            items: [],
            nextCursor: null,
            failure: choicesLoadFailure(e),
            moreFailure: null,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [key, from]);

  const loadMore = useCallback(async () => {
    if (!current?.nextCursor || inFlight.current) return;
    inFlight.current = true;
    setLoadingMore(true);
    try {
      const page = await listTransactions({
        from,
        type: 'EXPENSE',
        limit: PAGE,
        cursor: current.nextCursor,
      });
      setData((d) => {
        if (d?.key !== key) return d;
        const known = new Set(d.items.map((item) => item.id));
        const items = [...d.items, ...page.items.filter((item) => !known.has(item.id))];
        return { ...d, items, nextCursor: page.nextCursor, moreFailure: null };
      });
    } catch (e) {
      if (!isApiStatus(e, 401)) {
        setData((d) => (d?.key === key ? { ...d, moreFailure: choicesLoadFailure(e) } : d));
      }
    } finally {
      inFlight.current = false;
      setLoadingMore(false);
    }
  }, [current, from, key]);

  return {
    items: current?.items ?? [],
    loading: current === null,
    failure: current?.failure ?? null,
    hasMore: Boolean(current?.nextCursor),
    moreFailure: current?.moreFailure ?? null,
    loadingMore,
    loadMore,
    reload: () => setAttempt((n) => n + 1),
  };
}
