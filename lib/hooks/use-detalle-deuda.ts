import { listarAbonos, listarDeudas } from '@/lib/api/deudas';
import { fallosDeDetalleDeuda } from '@/lib/dominio/deudas';
import { useRecursoRemoto } from '@/lib/hooks/use-recurso-remoto';
import { useCallback } from 'react';

/**
 * El detalle de una deuda: ella y sus abonos, pedidos juntos para que el resumen y el historial salgan del mismo
 * momento. No hay consulta de una sola deuda: se busca en la lista (`deuda` es null si ya no viene).
 */
export function useDetalleDeuda(id: string) {
  const cargar = useCallback(async () => {
    const [deudas, abonos] = await Promise.all([listarDeudas(), listarAbonos(id)]);
    return { deuda: deudas.find((d) => d.id === id) ?? null, abonos };
  }, [id]);
  return useRecursoRemoto(id, cargar, fallosDeDetalleDeuda);
}
