import { getSavingsProgress, type SavingsProgress } from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';
import { useEffect, useState } from 'react';

type Data = {
  /** Identifica la consulta a la que pertenecen estos datos (mes e intento de recarga). */
  key: string;
  progress: SavingsProgress | null;
  error: string | null;
};

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  return e instanceof NetworkError
    ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    : 'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.';
}

/**
 * El progreso del ahorro de un mes, con su estado de carga y error. `reload` lo pide de nuevo (reintento o
 * después de cambiar la meta) y mientras llega no se ven las cifras viejas.
 */
export function useSavingsProgress(month: string) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data | null>(null);

  const key = `${month}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando
  const current = data?.key === key ? data : null;

  useEffect(() => {
    let active = true;
    getSavingsProgress(month)
      .then((progress) => {
        if (active) setData({ key, progress, error: null });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio, se queda cargando
        if (active && !(e instanceof ApiError && e.status === 401))
          setData({ key, progress: null, error: errorMessage(e) });
      });
    return () => {
      active = false;
    };
  }, [key, month]);

  return {
    loading: current === null,
    progress: current?.progress ?? null,
    error: current?.error ?? null,
    reload: () => setAttempt((n) => n + 1),
  };
}
