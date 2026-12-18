import { generateRecurringIncomes } from '@/lib/api/recurring-incomes';
import { today } from '@/lib/utils/dates';
import { randomUUID } from 'expo-crypto';

// Los ingresos recurrentes no los agrega ninguna tarea del servidor: los agrega esta petición (RF-44). El estado
// se guarda en memoria, compartido por toda la app, para que nunca haya dos peticiones a la vez y para que las
// acciones del usuario esperen a la que ya está en curso. Nada se guarda en el dispositivo (RNF-12).

let inFlight: Promise<void> | null = null;
// El día (del dispositivo) de la última generación exitosa que cuenta como "la de hoy"
let lastSuccessDay: string | null = null;
// Los errores que vienen de la generación: la pantalla los explica distinto a los del cambio que el usuario pidió
const failures = new WeakSet<object>();
const listeners = new Set<() => void>();

const noop = () => {};

/** El fallo viene de la generación que precede a un cambio, no del cambio mismo. */
export const isPrepareFailure = (e: unknown) =>
  typeof e === 'object' && e !== null && failures.has(e);

/** Avisa cada vez que una generación crea movimientos (Movimientos se vuelve a pedir). Devuelve cómo dejar de escuchar. */
export function onGenerated(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function start(countsAsToday: boolean) {
  const day = today();
  try {
    const created = await generateRecurringIncomes(randomUUID());
    if (countsAsToday) lastSuccessDay = day;
    if (created.length > 0) listeners.forEach((notify) => notify());
  } catch (e) {
    if (typeof e === 'object' && e !== null) failures.add(e);
    throw e;
  }
}

/** Una sola generación a la vez: quien la pide mientras hay una en curso espera esa misma. */
function run(countsAsToday: boolean) {
  if (inFlight) return inFlight;
  const request = start(countsAsToday);
  inFlight = request;
  const done = () => {
    if (inFlight === request) inFlight = null;
  };
  request.then(done, done);
  return request;
}

/** Antes de editar, desactivar o eliminar: se genera lo pendiente (o se espera a que termine) y, si falla, no se sigue. */
export const prepareChange = () => run(true);

/**
 * Después de crear o reactivar: siempre se pide una generación que empiece después del cambio y, si falla, nadie se
 * entera (queda para la próxima apertura). Si ya hay una en curso, empezó antes y no ve el ingreso: se espera a que
 * termine y se pide otra, con clave nueva y sin que nunca haya dos a la vez.
 */
export function generateAfterChange() {
  const running = inFlight;
  const next = running ? running.then(noop, noop).then(() => run(false)) : run(false);
  next.catch(noop);
}

/** Al abrir la app (`force`) o al volver a primer plano: sin avisos, y solo si hoy todavía no salió bien una. */
export function generateInBackground(force = false) {
  if (!force && lastSuccessDay === today()) return;
  run(true).catch(() => {});
}

/** Al cerrar la sesión: la siguiente persona que entre empieza de cero. */
export function forgetGeneration() {
  lastSuccessDay = null;
  inFlight = null;
}
