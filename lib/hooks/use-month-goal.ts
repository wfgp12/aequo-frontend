import { getMonthGoal, type SavingsGoal } from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';
import { useEffect, useState } from 'react';

type Data = {
  /** Identifica la consulta a la que pertenecen estos datos (mes e intento de recarga). */
  key: string;
  goal: SavingsGoal | null;
  error: string | null;
};

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  return e instanceof NetworkError
    ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    : 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.';
}

/** La meta de ahorro de un mes (null si todavía no hay), con su estado de carga y error y la opción de reintentar. */
export function useMonthGoal(month: string) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data | null>(null);

  const key = `${month}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando
  const current = data?.key === key ? data : null;

  useEffect(() => {
    let active = true;
    getMonthGoal(month)
      .then((goal) => {
        if (active) setData({ key, goal, error: null });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio, se queda cargando
        if (active && !(e instanceof ApiError && e.status === 401))
          setData({ key, goal: null, error: errorMessage(e) });
      });
    return () => {
      active = false;
    };
  }, [key, month]);

  return {
    loading: current === null,
    goal: current?.goal ?? null,
    error: current?.error ?? null,
    reload: () => setAttempt((n) => n + 1),
  };
}
