const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Fecha local como YYYY-MM-DD: sin hora ni zona horaria, para que el día no se corra. */
export function toIsoDate(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Convierte YYYY-MM-DD en una fecha local (mediodía, para evitar saltos por horario de verano). */
export function fromIsoDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function today(now = new Date()) {
  return toIsoDate(now);
}

export function yesterday(now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return toIsoDate(d);
}

/** "jueves, 17 de septiembre de 2026" */
export function longDate(iso: string) {
  const d = fromIsoDate(iso);
  return `${DAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

/** "Hoy", "Ayer" o "17 de septiembre de 2026". */
export function shortDate(iso: string, now = new Date()) {
  if (iso === today(now)) return 'Hoy';
  if (iso === yesterday(now)) return 'Ayer';
  const d = fromIsoDate(iso);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

export function monthName(month: number) {
  return MONTHS[month];
}

const SHORT_MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** "2026-04" → "abr": el mes abreviado en minúscula, sin año (etiqueta de las gráficas). */
export function shortMonth(period: string) {
  return SHORT_MONTHS[Number(period.slice(5, 7)) - 1];
}

/** "2026-12" → "diciembre 2026": el mes en minúscula con su año. */
export function monthInWords(period: string) {
  return `${MONTHS[Number(period.slice(5, 7)) - 1]} ${period.slice(0, 4)}`;
}

/** Retrocede `count` meses un mes YYYY-MM, cruzando el año si hace falta (negativo: avanza). */
export function subtractMonths(period: string, count: number) {
  const [year, month] = period.split('-').map(Number);
  const index = year * 12 + (month - 1) - count;
  return `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}`;
}

/** Mes local del dispositivo como YYYY-MM. */
export function currentMonth(now = new Date()) {
  return toIsoDate(now).slice(0, 7);
}

/** "17/09/2026", el formato de los campos de fecha del diseño (dd/mm/aaaa). */
export function formatDdMmYyyy(iso: string) {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

/** Encabezado de un día en la lista: "HOY · JUEVES 17 SEP", "AYER · MIÉRCOLES 16 SEP" o "LUNES 14 SEP". */
export function dayHeading(iso: string, now = new Date()) {
  const d = fromIsoDate(iso);
  const day = `${DAYS[d.getDay()]} ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
  if (iso === today(now)) return `HOY · ${day}`.toUpperCase();
  if (iso === yesterday(now)) return `AYER · ${day}`.toUpperCase();
  return day.toUpperCase();
}

/** "17 sep.", el día y el mes abreviado con que el diálogo de confirmación nombra un movimiento. */
export function dayAndShortMonth(iso: string) {
  const d = fromIsoDate(iso);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}.`;
}
