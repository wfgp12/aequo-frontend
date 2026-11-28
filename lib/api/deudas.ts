import { requestAutenticado } from './autenticado';

export type TipoInteres = 'SIN_INTERES' | 'TASA' | 'MONTO_FIJO';

export type Prestamo = {
  /** Es el id de su movimiento. */
  id: string;
  monto: number;
  /** YYYY-MM-DD */
  fecha: string;
  descripcion: string;
  creadaEn: string;
};

export type Deuda = {
  id: string;
  acreedor: string;
  tipoInteres: TipoInteres;
  /** TASA: fracción mensual (0.02 es 2 % al mes). MONTO_FIJO: pesos de interés total. SIN_INTERES: 0. */
  valorInteres: number;
  saldada: boolean;
  creadaEn: string;
};

export type DeudaConPrestamos = Deuda & { prestamos: Prestamo[] };

export type DatosPrestamo = {
  acreedor: string;
  monto: number;
  /** YYYY-MM-DD */
  fecha: string;
  descripcion?: string;
  /** Se omiten al sumar a una deuda: conserva el interés que ya tiene. */
  tipoInteres?: TipoInteres;
  valorInteres?: number;
};

export type PrestamoRegistrado = {
  /** false: el monto se sumó a una deuda que ya existía. */
  deudaCreada: boolean;
  deuda: Deuda;
  prestamo: Prestamo;
};

/** Las deudas del usuario, activas y pagadas, en el orden en que las entrega el backend. */
export async function listarDeudas() {
  const { items } = await requestAutenticado<{ items: DeudaConPrestamos[] }>('/deudas');
  return items;
}

export function registrarPrestamo(datos: DatosPrestamo, claveIdempotencia: string) {
  return requestAutenticado<PrestamoRegistrado>('/deudas/prestamos', {
    method: 'POST',
    body: datos,
    claveIdempotencia,
  });
}

/** Elimina un monto prestado y su movimiento; si era el único, también se va la deuda. */
export function eliminarPrestamo(deudaId: string, prestamoId: string) {
  return requestAutenticado<void>(`/deudas/${deudaId}/prestamos/${prestamoId}`, {
    method: 'DELETE',
  });
}
