import { ApiError, NetworkError } from '@/lib/api/client';
import type { ReportPeriod } from '@/lib/api/reports';
import { useEffect, useState } from 'react';

type Data<T> = {
  /** Identifica la consulta a la que pertenecen estos datos (periodo e intento de recarga). */
  key: string;
  report: T | null;
  error: string | null;
};

/**
 * Carga un reporte del backend para un periodo (un mes, un rango o, sin nada, el mes actual).
 * `get` debe ser estable (una función del adaptador). Ignora respuestas de periodos viejos.
 * `variant` distingue consultas del mismo periodo (por ejemplo, el tipo de comparación elegido).
 */
export function useReport<T>(
  get: (period?: ReportPeriod) => Promise<T>,
  errorText: string,
  { month, from, to }: { month?: string; from?: string; to?: string },
  variant = '',
) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Data<T> | null>(null);

  const key = `${variant}|${month ?? ''}|${from ?? ''}|${to ?? ''}|${attempt}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando
  const current = data?.key === key ? data : null;

  useEffect(() => {
    let active = true;
    const period: ReportPeriod | undefined = month
      ? { month }
      : from && to
        ? { from, to }
        : undefined;
    get(period)
      .then((report) => {
        if (active) setData({ key, report, error: null });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio. Los demás fallos se explican (RNF-04).
        if (!active) return;
        const error =
          e instanceof ApiError && e.status === 401
            ? null
            : e instanceof NetworkError
              ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
              : errorText;
        setData({ key, report: null, error });
      });
    return () => {
      active = false;
    };
  }, [key, month, from, to, get, errorText]);

  return {
    report: current?.report ?? null,
    loading: current === null,
    error: current?.error ?? null,
    retry: () => setAttempt((n) => n + 1),
  };
}
