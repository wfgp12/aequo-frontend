import { requestAutenticado } from './autenticado';

/** Una recomendación de ahorro: el `mensaje` ya viene redactado por el backend; `datos` solo acompaña al código. */
export type Recomendacion = {
  codigo: string;
  mensaje: string;
  datos: Record<string, unknown>;
};

export type RecomendacionesAhorro = {
  /** YYYY-MM */
  periodo: string;
  recomendaciones: Recomendacion[];
};

/** GET /ahorro/recomendaciones del mes (YYYY-MM): se entrega el cuerpo tal cual, sin filtrar ni redondear. */
export function obtenerRecomendaciones(mes: string) {
  return requestAutenticado<RecomendacionesAhorro>(`/ahorro/recomendaciones?mes=${mes}`);
}
