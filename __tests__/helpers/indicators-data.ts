import type { Indicators } from '@/lib/api/indicators';

// Datos de ejemplo de los indicadores del mes (criteria/07-indicators.md, "Datos de ejemplo"). No son pruebas: Jest
// solo corre los archivos *.test.ts(x).

/** A. Con aportes y dinero recibido. */
export const WITH_CONTRIBUTIONS: Indicators = {
  period: '2026-12',
  ownIncome: 3500000,
  deductedContributions: 255660,
  netOwnIncome: 3244340,
  borrowedMoney: 1000000,
  expenses: 2000000,
  savings: 1244340,
  committedPercentage: 61.648,
  savedPercentage: 38.352,
};

/** B. Sin aportes ni dinero recibido. */
export const WITHOUT_CONTRIBUTIONS: Indicators = {
  period: '2026-12',
  ownIncome: 3000000,
  deductedContributions: 0,
  netOwnIncome: 3000000,
  borrowedMoney: 0,
  expenses: 2550000,
  savings: 450000,
  committedPercentage: 85,
  savedPercentage: 15,
};

/** C. Mes vacío: 200 con ceros y los dos porcentajes null. */
export const EMPTY_MONTH: Indicators = {
  period: '2026-12',
  ownIncome: 0,
  deductedContributions: 0,
  netOwnIncome: 0,
  borrowedMoney: 0,
  expenses: 0,
  savings: 0,
  committedPercentage: null,
  savedPercentage: null,
};

export const indicatorsAt = (month: string, changes: Partial<Indicators> = {}): Indicators => ({
  ...WITHOUT_CONTRIBUTIONS,
  period: month,
  ...changes,
});

// Textos de la pantalla en español
export const TITLE = 'Indicadores del mes';
export const LOADING = 'Cargando tus indicadores';
export const FAILED = 'No pudimos cargar tus indicadores. Inténtalo de nuevo en unos minutos.';
export const EMPTY_TEXT = 'No hay movimientos en este periodo.';
export const NO_BASE = 'Sin ingreso este mes, no podemos calcular los porcentajes.';
export const OVERSPENT = 'Este mes gastaste más de lo que ganaste.';
export const MONEY_HELP = 'Incluye lo que pagaste de tarjetas y a tus deudas.';
export const RECEIVED_NOTE = 'Préstamos y avances. No cuenta como ingreso propio.';
export const CONTRIBUTIONS_NOTE =
  'Los aportes de seguridad social se descuentan de tu ingreso propio. Los porcentajes se calculan sobre tu ingreso neto. Ya están tomados en cuenta: no necesitas registrarlos como egreso.';
export const SAVINGS_NOTE =
  'Aquí tu ahorro se calcula con tu ingreso neto. En «Meta de ahorro» se calcula con tu ingreso sin aportes.';

// --- Indicadores de un rango (GET /indicators?from&to, criteria/07-indicators-rango.md) ---

/** La respuesta por rango: `from` y `to` en lugar de `period`, y las mismas ocho cifras. */
export type RangeBody = Omit<Indicators, 'period'> & { from: string; to: string };

const { period: _month, ...FIGURES } = WITHOUT_CONTRIBUTIONS;

/** Un rango con las cifras del ejemplo B (sin aportes ni dinero recibido), salvo lo que se cambie. */
export const rangeAt = (from: string, to: string, changes: Partial<RangeBody> = {}): RangeBody => ({
  ...FIGURES,
  from,
  to,
  ...changes,
});

/** Un rango sin movimientos: 200 con ceros y los dos porcentajes null. */
export const emptyRange = (from: string, to: string): RangeBody =>
  rangeAt(from, to, {
    ownIncome: 0,
    deductedContributions: 0,
    netOwnIncome: 0,
    borrowedMoney: 0,
    expenses: 0,
    savings: 0,
    committedPercentage: null,
    savedPercentage: null,
  });

// Los textos del panel cuando el periodo es un rango (D4): ninguno dice «mes»
export const TITLE_RANGE = 'Indicadores del periodo';
export const LEFT_RANGE = 'Te quedó en el periodo';
export const OVERSPENT_RANGE = 'En este periodo gastaste más de lo que ganaste.';
export const NO_BASE_RANGE = 'Sin ingreso en este periodo, no podemos calcular los porcentajes.';

/**
 * Los textos de un bloque de Reportes: desde su título hasta el título del bloque que sigue. Si falta alguno de los
 * dos devuelve una lista vacía, así que una prueba que busca texto ahí falla en vez de pasar en vano. Sirve cuando
 * otras tarjetas dicen lo mismo («No hay movimientos en este periodo.»).
 */
export function textsOfBlock(all: string[], title: string, next: string) {
  const start = all.indexOf(title);
  const end = start < 0 ? -1 : all.indexOf(next, start + 1);
  return end < 0 ? [] : all.slice(start, end);
}
