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

/** Lo que el backend calcula de una deuda, en pesos y sin redondear. `saldo` negativo: se abonó de más. */
export type CifrasDeDeuda = {
  prestado: number;
  intereses: number;
  abonado: number;
  saldo: number;
};

export type DeudaConCifras = Deuda & CifrasDeDeuda;

export type DeudaConPrestamos = DeudaConCifras & { prestamos: Prestamo[] };

/** Lo que responde GET /deudas: las deudas y lo que se debe en total, ya sumado por el backend. */
export type ResumenDeDeudas = { totalAdeudado: number; items: DeudaConPrestamos[] };

export type Abono = {
  id: string;
  monto: number;
  /** YYYY-MM-DD */
  fecha: string;
  descripcion: string;
  creadaEn: string;
};

export type DatosAbono = {
  monto: number;
  /** YYYY-MM-DD */
  fecha: string;
  descripcion?: string;
};

export type AbonoRegistrado = {
  abono: Abono;
  /** Con las cifras ya actualizadas; no trae `prestamos`. */
  deuda: DeudaConCifras;
};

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

/** Las deudas del usuario, activas y pagadas, en el orden en que las entrega el backend, con lo que se debe en total. */
export function consultarDeudas() {
  return requestAutenticado<ResumenDeDeudas>('/deudas');
}

/** Solo las deudas de `consultarDeudas`. */
export async function listarDeudas() {
  const { items } = await consultarDeudas();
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

export function registrarAbono(deudaId: string, datos: DatosAbono, claveIdempotencia: string) {
  return requestAutenticado<AbonoRegistrado>(`/deudas/${deudaId}/abonos`, {
    method: 'POST',
    body: datos,
    claveIdempotencia,
  });
}

/** Los abonos de una deuda, en el orden en que los entrega el backend. */
export async function listarAbonos(deudaId: string) {
  const { items } = await requestAutenticado<{ items: Abono[] }>(`/deudas/${deudaId}/abonos`);
  return items;
}

/** Elimina un abono y su movimiento; la deuda vuelve a calcular su saldo. */
export function eliminarAbono(deudaId: string, abonoId: string) {
  return requestAutenticado<void>(`/deudas/${deudaId}/abonos/${abonoId}`, {
    method: 'DELETE',
  });
}
