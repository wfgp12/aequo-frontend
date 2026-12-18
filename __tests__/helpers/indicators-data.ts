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
