import { t } from '@/lib/domain/texts';
import { LANGUAGE } from '@/lib/utils/language';

const IN_ENGLISH = LANGUAGE === 'en';

const SPANISH_MONTHS = [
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
const ENGLISH_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS = IN_ENGLISH ? ENGLISH_MONTHS : SPANISH_MONTHS;
const DAYS = IN_ENGLISH
  ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  : ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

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

/** "14 de septiembre" o "September 14" */
function dayAndMonthName(d: Date) {
  const month = MONTHS[d.getMonth()];
  return IN_ENGLISH ? `${month} ${d.getDate()}` : `${d.getDate()} de ${month}`;
}

/** "14 de septiembre de 2026" o "September 14, 2026" */
function dayMonthYear(d: Date) {
  return `${dayAndMonthName(d)}${IN_ENGLISH ? ',' : ' de'} ${d.getFullYear()}`;
}

/** "28 de octubre" u "October 28": una fecha cercana, sin el año. */
export function dayAndMonth(iso: string) {
  return dayAndMonthName(fromIsoDate(iso));
}

/** "jueves, 17 de septiembre de 2026" o "Thursday, September 17, 2026" */
export function longDate(iso: string) {
  const d = fromIsoDate(iso);
  return `${DAYS[d.getDay()]}, ${dayMonthYear(d)}`;
}

/** "Hoy", "Ayer" o "17 de septiembre de 2026". */
export function shortDate(iso: string, now = new Date()) {
  if (iso === today(now)) return t('today');
  if (iso === yesterday(now)) return t('yesterday');
  return dayMonthYear(fromIsoDate(iso));
}

export function monthName(month: number) {
  return MONTHS[month];
}

const SHORT_MONTHS = IN_ENGLISH
  ? ENGLISH_MONTHS.map((month) => month.slice(0, 3))
  : ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-04" → "abr": el mes abreviado en minúscula, sin año (etiqueta de las gráficas). */
export function shortMonth(period: string) {
  return SHORT_MONTHS[Number(period.slice(5, 7)) - 1];
}

/** "2026-12" → "diciembre 2026": el mes en minúscula con su año. */
export function monthInWords(period: string) {
  return `${MONTHS[Number(period.slice(5, 7)) - 1]} ${period.slice(0, 4)}`;
}

/** "2026-12" → "Diciembre 2026": para encabezados y filas. */
export function capitalizedMonth(period: string) {
  const text = monthInWords(period);
  return `${text[0].toUpperCase()}${text.slice(1)}`;
}

/** "2026-08" → "Agosto": solo el nombre del mes, con mayúscula inicial. */
export function capitalizedMonthName(period: string) {
  const name = MONTHS[Number(period.slice(5, 7)) - 1];
  return `${name[0].toUpperCase()}${name.slice(1)}`;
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

/** La fecha de los campos: "17/09/2026" (dd/mm/aaaa); en inglés "Sep 17, 2026", para no confundir día y mes. */
export function formatDdMmYyyy(iso: string) {
  const [year, month, day] = iso.split('-');
  if (IN_ENGLISH) return `${SHORT_MONTHS[Number(month) - 1]} ${Number(day)}, ${year}`;
  return `${day}/${month}/${year}`;
}

/** Encabezado de un día en la lista: "HOY · JUEVES 17 SEP", "AYER · MIÉRCOLES 16 SEP" o "LUNES 14 SEP". */
export function dayHeading(iso: string, now = new Date()) {
  const d = fromIsoDate(iso);
  const weekDay = DAYS[d.getDay()];
  const month = SHORT_MONTHS[d.getMonth()];
  const day = IN_ENGLISH
    ? `${weekDay}, ${month} ${d.getDate()}`
    : `${weekDay} ${d.getDate()} ${month}`;
  if (iso === today(now)) return `${t('today')} · ${day}`.toUpperCase();
  if (iso === yesterday(now)) return `${t('yesterday')} · ${day}`.toUpperCase();
  return day.toUpperCase();
}

/** "17 sep.", el día y el mes abreviado con que el diálogo de confirmación nombra un movimiento. */
export function dayAndShortMonth(iso: string) {
  const d = fromIsoDate(iso);
  const month = SHORT_MONTHS[d.getMonth()];
  return IN_ENGLISH ? `${month} ${d.getDate()}.` : `${d.getDate()} ${month}.`;
}
