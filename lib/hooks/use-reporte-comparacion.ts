import {
  obtenerReporteComparacion,
  type PeriodoReporte,
  type TipoComparacion,
} from '@/lib/api/reportes';
import { useReporte } from '@/lib/hooks/use-reporte';

const ERROR = 'No pudimos cargar la comparación entre meses. Inténtalo de nuevo en unos minutos.';

// Funciones estables para el hook genérico; la comparación solo entiende rangos de meses, no un mes suelto
const para = (tipo: TipoComparacion) => (periodo?: PeriodoReporte) =>
  obtenerReporteComparacion(tipo, periodo && 'desde' in periodo ? periodo : undefined);
const OBTENER = {
  balance: para('balance'),
  'ingresos-egresos': para('ingresos-egresos'),
  categoria: para('categoria'),
};

/** La comparación entre meses del tipo y el rango de meses (YYYY-MM) dados. */
export function useReporteComparacion(
  tipo: TipoComparacion,
  periodo: { desde: string; hasta: string },
) {
  return useReporte(OBTENER[tipo], ERROR, periodo, tipo);
}
