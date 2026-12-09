import { listarCargos, listarTarjetas } from '@/lib/api/tarjetas';
import { fallosDeCargos, fallosDeTarjetas } from '@/lib/dominio/tarjetas';
import { useListaRemota } from '@/lib/hooks/use-lista-remota';
import { useCallback } from 'react';

/** Las tarjetas del usuario, ya ordenadas por el backend; con `alEnfocar` se piden de nuevo al volver a la pantalla. */
export const useTarjetas = (alEnfocar = false) =>
  useListaRemota(listarTarjetas, fallosDeTarjetas, alEnfocar);

/** Todos los cargos fijos de una tarjeta (activos e inactivos), en el orden en que llegan. */
export function useCargos(tarjetaId: string) {
  const cargar = useCallback(() => listarCargos(tarjetaId), [tarjetaId]);
  return useListaRemota(cargar, fallosDeCargos);
}
