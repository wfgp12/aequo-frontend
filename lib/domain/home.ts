import { failureMessage } from '@/lib/domain/errors';
import type { LoadFailure } from '@/lib/hooks/use-remote-resource';
import { capitalizedMonthName, currentMonth, subtractMonths, today } from '@/lib/utils/dates';

// Reglas de presentación del Inicio. No calcula dinero (RNF-11): elige qué periodo se pide y cómo se nombra.

/** Cuántos movimientos recientes se ven en el Inicio. */
export const LATEST_COUNT = 5;

export const RANGE_OPTIONS = [3, 6, 12] as const;
export type RangeMonths = (typeof RANGE_OPTIONS)[number];

/** Un fallo de una consulta del Inicio: solo se guarda si fue falta de conexión; cada tarjeta pone su propio aviso. */
export const sourceFailure = (e: unknown): LoadFailure => ({
  message: failureMessage(e, ''),
  retry: true,
});

/** El aviso de una tarjeta: el de falta de conexión si fue eso, y si no el propio de la tarjeta. */
export const failureText = (failure: LoadFailure, general: string) => failure.message || general;

/** "Julio – Septiembre 2026", o con el año en cada extremo si el periodo cruza de año. */
function rangeLabel(fromMonth: string, toMonth: string) {
  const fromYear = fromMonth.slice(0, 4);
  const toYear = toMonth.slice(0, 4);
  const start = capitalizedMonthName(fromMonth);
  const end = capitalizedMonthName(toMonth);
  return fromYear === toYear
    ? `${start} – ${end} ${toYear}`
    : `${start} ${fromYear} – ${end} ${toYear}`;
}

/** Los últimos N meses: desde el día 1 del mes que está N − 1 meses antes del actual hasta hoy. */
export function rangeOf(months: RangeMonths, now = new Date()) {
  const end = currentMonth(now);
  const start = subtractMonths(end, months - 1);
  return { from: `${start}-01`, to: today(now), label: rangeLabel(start, end) };
}
