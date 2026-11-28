import type { DatosPrestamo, Deuda, DeudaConPrestamos, TipoInteres } from '@/lib/api/deudas';
import { formatearPesos } from '@/lib/dinero';
import {
  esCaso,
  mensajeAlCambiar,
  mensajeDeFallo,
  textoEnProceso,
  tieneCodigo,
} from '@/lib/errores';
import { fraccionAPorcentaje, porcentajeAFraccion } from '@/lib/tasa';
import type { Fallo } from '@/lib/use-lista-remota';

// Reglas de presentación de los préstamos recibidos: qué se envía, cómo se dicen las condiciones y cómo se le
// explica cada fallo al usuario (RNF-04). No suma ni calcula montos (RNF-11).

export const MAX_ACREEDOR = 50;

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
    ? 'Este préstamo ya tiene abonos y no se puede eliminar.'
    : mensajeAlCambiar(e, 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.');
