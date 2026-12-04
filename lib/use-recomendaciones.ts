import { ApiError, NetworkError } from '@/lib/api/client';
import { obtenerRecomendaciones, type Recomendacion } from '@/lib/api/recomendaciones';
import { useEffect, useState } from 'react';

type Datos = {
  /** Identifica la consulta a la que pertenecen estos datos (mes e intento de recarga). */
  clave: string;
  recomendaciones: Recomendacion[];
  error: string | null;
};

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function mensajeDeError(e: unknown) {
  return e instanceof NetworkError
    ? 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    : 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.';
}

/**
 * Las recomendaciones de ahorro de un mes, con su estado de carga y error. `recargar` las pide de nuevo
 * (reintento o después de cambiar la meta) y mientras llegan no se ven las viejas.
 */
export function useRecomendaciones(mes: string) {
  const [intento, setIntento] = useState(0);
  const [datos, setDatos] = useState<Datos | null>(null);

  const clave = `${mes}|${intento}`;
  // Los datos son de otra consulta (o aún no hay ninguno): se está cargando
  const vigente = datos?.clave === clave ? datos : null;

  useEffect(() => {
    let activo = true;
    obtenerRecomendaciones(mes)
      .then(({ recomendaciones }) => {
        if (activo) setDatos({ clave, recomendaciones, error: null });
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio, se queda cargando
        if (activo && !(e instanceof ApiError && e.status === 401))
          setDatos({ clave, recomendaciones: [], error: mensajeDeError(e) });
      });
    return () => {
      activo = false;
    };
  }, [clave, mes]);

  return {
    cargando: vigente === null,
    recomendaciones: vigente?.recomendaciones ?? [],
    error: vigente?.error ?? null,
    recargar: () => setIntento((n) => n + 1),
  };
}
