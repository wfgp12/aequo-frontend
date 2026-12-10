import { useRemoteResource, type LoadFailure } from '@/lib/hooks/use-remote-resource';

export type { LoadFailure };

/**
 * Lista que se pide al backend al abrir la pantalla (y, con `onFocus`, cada vez que recupera el foco). `reload`
 * la vuelve a pedir: si ya había una lista se sigue mostrando mientras llega la nueva (sin parpadeo); si lo último
 * fue un fallo, se vuelve al indicador de carga. `load` y `describeFailure` deben ser estables entre renders.
 */
export function useRemoteList<T>(
  load: () => Promise<T[]>,
  describeFailure: (e: unknown) => LoadFailure,
  onFocus = false,
) {
  const { data, loading, failure, reload } = useRemoteResource('', load, describeFailure, onFocus);
  return { loading, items: data ?? [], failure, reload };
}
