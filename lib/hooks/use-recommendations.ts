import { ApiError, NetworkError } from '@/lib/api/client';
import { getRecommendations, type Recommendation } from '@/lib/api/recommendations';
import { useEffect, useState } from 'react';

type Data = {
  /** Identifica la consulta a la que pertenecen estos datos (mes e intento de recarga). */
  key: string;
  recommendations: Recommendation[];
  error: string | null;
};

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  return e instanceof NetworkError
    ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    : 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.';
}

/**
 * Las recomendaciones de ahorro de un mes, con su estado de carga y error. `reload` las pide de nuevo
 * (reintento o después de cambiar la meta) y mientras llegan no se ven las viejas.
 */
export function useRecommendations(month: string) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data | null>(null);

  const key = `${month}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando
  const current = data?.key === key ? data : null;

  useEffect(() => {
    let active = true;
    getRecommendations(month)
      .then(({ recommendations }) => {
        if (active) setData({ key, recommendations, error: null });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio, se queda cargando
        if (active && !(e instanceof ApiError && e.status === 401))
          setData({ key, recommendations: [], error: errorMessage(e) });
      });
    return () => {
      active = false;
    };
  }, [key, month]);

  return {
    loading: current === null,
    recommendations: current?.recommendations ?? [],
    error: current?.error ?? null,
    reload: () => setAttempt((n) => n + 1),
  };
}
