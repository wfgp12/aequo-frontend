import type {
  DatosAbono,
  DatosPrestamo,
  Deuda,
  DeudaConPrestamos,
  TipoInteres,
} from '@/lib/api/deudas';
import { formatearPesos } from '@/lib/utilidades/dinero';
import {
  esCaso,
  mensajeAlCambiar,
  mensajeDeFallo,
  textoEnProceso,
  tieneCodigo,
  yaNoExiste,
  claveGastada,
  esApi,
} from '@/lib/dominio/errores';
import { fraccionAPorcentaje, porcentajeAFraccion } from '@/lib/dominio/tasa';
import type { Lectura } from '@/lib/hooks/use-guardar-hoja';
import type { Fallo } from '@/lib/hooks/use-lista-remota';

// Reglas de presentación de los préstamos recibidos: qué se envía, cómo se dicen las condiciones y cómo se le
// explica cada fallo al usuario (RNF-04). No suma ni calcula montos (RNF-11).

export const MAX_ACREEDOR = 50;

export const YA_NO_EXISTE = 'Este préstamo ya no existe.';
export const YA_PAGADA = 'Esta deuda ya está pagada: no necesita más abonos.';

/** "$ 550.000": se redondea al peso solo al mostrar. */
export const pesos = (valor: number) => `$ ${formatearPesos(valor)}`;

/**
 * El saldo como lo lee el usuario. Es "a favor" solo si, ya redondeado al peso, queda por debajo de cero: un residuo
 * como −0,4 se ve "$ 0" y nunca con signo.
 */
export function saldoDe(saldo: number) {
  const redondeado = Math.round(saldo);
  return { favor: redondeado < 0, pesos: pesos(Math.abs(redondeado)) };
}

/** "Sin interés", "Interés: 1,5 % al mes" o "Interés total: $ 50.000". */
export function textoDeInteres(tipo: TipoInteres, valor: number) {
  if (tipo === 'TASA') return `Interés: ${fraccionAPorcentaje(valor)} % al mes`;
  if (tipo === 'MONTO_FIJO') return `Interés total: $ ${formatearPesos(valor)}`;
  return 'Sin interés';
}

/** La línea bajo el nombre en la lista: "Sin interés · 2 préstamos · Pagada". Sin montos. */
export function resumenDeDeuda({
  tipoInteres,
  valorInteres,
  prestamos,
  saldada,
}: DeudaConPrestamos) {
  const cantidad = prestamos.length === 1 ? '1 préstamo' : `${prestamos.length} préstamos`;
  return [textoDeInteres(tipoInteres, valorInteres), cantidad, saldada ? 'Pagada' : '']
    .filter(Boolean)
    .join(' · ');
}

// Como compara el backend: sin distinguir mayúsculas, pero sí tildes
const clave = (nombre: string) => nombre.trim().toLowerCase();

/** Cada persona a la que se le ha pedido prestado, una sola vez y en el orden en que llegan. */
export function personasDe(deudas: DeudaConPrestamos[]) {
  const nombres = new Map<string, string>();
  for (const { acreedor } of deudas) {
    if (!nombres.has(clave(acreedor))) nombres.set(clave(acreedor), acreedor);
  }
  return [...nombres.values()];
}

/** Quién prestó. Con `deuda`, el monto se suma a ella y se conservan sus condiciones. */
export type Persona = { acreedor: string; deuda: Deuda | null };

/** La persona elegida o escrita: si ya se le debe, es esa deuda (con el nombre como está guardado). */
export function buscarPersona(deudas: DeudaConPrestamos[], nombre: string): Persona {
  const deuda = deudas.find((d) => !d.saldada && clave(d.acreedor) === clave(nombre)) ?? null;
  return { acreedor: deuda?.acreedor ?? nombre.trim(), deuda };
}

/** Lo escrito en "¿Tiene interés?": el porcentaje mensual como texto y el valor total en pesos, solo dígitos. */
export type InteresEscrito = { tipo: TipoInteres; porcentaje: string; fijo: string };

/** Lo que se envía del interés; null mientras falte el dato o se salga de lo que acepta el backend. */
export function leerInteres({ tipo, porcentaje, fijo }: InteresEscrito) {
  if (tipo === 'SIN_INTERES') return { tipoInteres: tipo };
  const valorInteres = tipo === 'TASA' ? porcentajeAFraccion(porcentaje) : Number(fijo);
  const maximo = tipo === 'TASA' ? 1 : Infinity;
  if (valorInteres === null || !(valorInteres > 0 && valorInteres <= maximo)) return null;
  return { tipoInteres: tipo, valorInteres };
}

export type EleccionDePrestamo = {
  valor: string;
  persona: Persona;
  interes: InteresEscrito;
  fecha: string;
  descripcion: string;
};

/** Lo que recibe la API: el interés solo viaja en una deuda nueva y la nota solo si se escribió. */
export function datosDelPrestamo({
  valor,
  persona,
  interes,
  fecha,
  descripcion,
}: EleccionDePrestamo): DatosPrestamo {
  const nota = descripcion.trim();
  return {
    acreedor: persona.acreedor,
    monto: Number(valor),
    fecha,
    ...(nota ? { descripcion: nota } : {}),
    ...(persona.deuda ? {} : leerInteres(interes)),
  };
}

/** Las condiciones del resumen: las que ya tiene la deuda o las que se acaban de elegir. */
export function condicionesDe({ persona, interes }: EleccionDePrestamo) {
  if (persona.deuda) return textoDeInteres(persona.deuda.tipoInteres, persona.deuda.valorInteres);
  const elegido = leerInteres(interes);
  return textoDeInteres(interes.tipo, elegido?.valorInteres ?? 0);
}

// --- Cómo se explica cada fallo ---

export const fallosDePrestamos = (e: unknown): Fallo => ({
  mensaje: mensajeDeFallo(
    e,
    'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
  ),
  reintentar: true,
});

export function mensajeAlGuardarPrestamo(e: unknown) {
  if (tieneCodigo(e, 'IDEMPOTENCIA_EN_PROCESO')) return textoEnProceso('préstamo');
  if (tieneCodigo(e, 'DEUDA_INTERES_DISTINTO')) {
    return 'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.';
  }
  if (tieneCodigo(e, 'DEUDA_REGISTRO_SIMULTANEO')) {
    return 'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.';
  }
  return mensajeAlCambiar(
    e,
    'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
  );
}

export const mensajeAlEliminarPrestamo = (e: unknown) =>
  esCaso(e, 409, 'DEUDA_CON_ABONOS')
    ? 'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.'
    : mensajeAlCambiar(e, 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.');

/** Al cargar el detalle: que la deuda ya no exista no se arregla reintentando. */
export const fallosDeDetalleDeuda = (e: unknown): Fallo =>
  yaNoExiste(e) ? { mensaje: YA_NO_EXISTE, reintentar: false } : fallosDePrestamos(e);

// --- Abonos ---

/** Lo escrito en la hoja "Pago de deuda": el monto en pesos enteros; la nota solo viaja si trae algo. */
export function leerAbono(monto: string, fecha: string, nota: string): Lectura<DatosAbono> {
  if (!(Number(monto) > 0)) return { error: 'Escribe un valor mayor que cero.' };
  const descripcion = nota.trim();
  return { datos: { monto: Number(monto), fecha, ...(descripcion ? { descripcion } : {}) } };
}

/** El servidor ya decidió que ese abono no se guardó: el siguiente intento es una acción nueva y lleva otra clave. */
export const rechazoDeAbono = (e: unknown) =>
  claveGastada(e) ||
  tieneCodigo(e, 'ABONO_EXCEDE_SALDO') ||
  tieneCodigo(e, 'DEUDA_SALDADA') ||
  esApi(e, 400);

/** La deuda cambió o se fue desde que se abrió el detalle: al cerrar la hoja debe volver a pedirse. */
export const deudaDesactualizada = (e: unknown) => tieneCodigo(e, 'DEUDA_SALDADA') || yaNoExiste(e);

export function mensajeAlGuardarAbono(e: unknown) {
  if (tieneCodigo(e, 'IDEMPOTENCIA_EN_PROCESO')) return textoEnProceso('abono');
  if (tieneCodigo(e, 'ABONO_EXCEDE_SALDO')) {
    return 'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.';
  }
  if (tieneCodigo(e, 'DEUDA_SALDADA')) return YA_PAGADA;
  if (yaNoExiste(e)) return YA_NO_EXISTE;
  return mensajeAlCambiar(e, 'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.');
}

export const mensajeAlEliminarAbono = (e: unknown) =>
  tieneCodigo(e, 'DEUDA_ACTIVA_EXISTENTE')
    ? 'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.'
    : mensajeAlCambiar(e, 'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.');
