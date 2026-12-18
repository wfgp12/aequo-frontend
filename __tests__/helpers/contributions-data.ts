import type { ContributionSettings, ContributionsSummary } from '@/lib/api/contributions';

// Datos de ejemplo de criteria/07-income-contributions.md (aportes). No son pruebas: Jest solo corre los archivos
// *.test.ts(x).

/** La configuración de ejemplo, ya guardada. */
export const SETTINGS: ContributionSettings = {
  active: true,
  contributionBase: 3000000,
  healthPercentage: 4,
  pensionPercentage: 4,
  arlPercentage: 0.522,
  updatedAt: '2026-12-10T15:00:00.000Z',
};

/** Lo que responde el backend si nunca se guardó nada: no es un cero guardado. */
export const NEVER_SAVED: ContributionSettings = {
  active: false,
  contributionBase: 0,
  healthPercentage: 0,
  pensionPercentage: 0,
  arlPercentage: 0,
  updatedAt: null,
};

/** Guardada, con todo en cero y apagada: los ceros sí son valores. */
export const SAVED_ZEROS: ContributionSettings = {
  ...NEVER_SAVED,
  updatedAt: '2026-12-10T15:00:00.000Z',
};

export const SUMMARY: ContributionsSummary = {
  period: '2026-12',
  active: true,
  ownIncome: 3500000,
  health: 120000,
  pension: 120000,
  arl: 15660,
  total: 255660,
  deducted: 255660,
  netOwnIncome: 3244340,
};

/** Un mes sin descuentos: todo en cero y el neto es el ingreso propio. */
export const SUMMARY_OFF: ContributionsSummary = {
  period: '2026-12',
  active: false,
  ownIncome: 3500000,
  health: 0,
  pension: 0,
  arl: 0,
  total: 0,
  deducted: 0,
  netOwnIncome: 3500000,
};

/** Un mes en que los ingresos no alcanzan para todos los aportes. */
export const SUMMARY_SHORT: ContributionsSummary = {
  ...SUMMARY,
  ownIncome: 100000,
  deducted: 100000,
  netOwnIncome: 0,
};
