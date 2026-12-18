import { authenticatedRequest } from './authenticated';

/** Cómo descuenta el usuario salud, pensión y ARL de su ingreso propio. */
export type ContributionSettings = {
  active: boolean;
  /** Pesos al mes (puede traer decimales: se redondea solo al mostrarlo). */
  contributionBase: number;
  /** De 0 a 100, hasta tres decimales. */
  healthPercentage: number;
  pensionPercentage: number;
  arlPercentage: number;
  /** null mientras nunca se haya guardado: los ceros entonces no son valores del usuario. */
  updatedAt: string | null;
};

/** GET /contributions/summary: lo que se descontó de un mes, todo calculado por el backend. */
export type ContributionsSummary = {
  /** YYYY-MM */
  period: string;
  active: boolean;
  ownIncome: number;
  health: number;
  pension: number;
  arl: number;
  total: number;
  /** Lo que de verdad se descontó: menor que `total` si los ingresos no alcanzan. */
  deducted: number;
  netOwnIncome: number;
};

/** Cuerpo de PUT /contributions/settings: siempre los cinco campos, sin `updatedAt`. */
export type ContributionSettingsData = Omit<ContributionSettings, 'updatedAt'>;

/** GET /contributions/settings: lectura sin efectos. */
export function getContributionSettings() {
  return authenticatedRequest<ContributionSettings>('/contributions/settings');
}

/** PUT /contributions/settings: crea o reemplaza; repetirlo es inofensivo, así que no lleva clave. */
export function putContributionSettings(settings: ContributionSettingsData) {
  return authenticatedRequest<ContributionSettings>('/contributions/settings', {
    method: 'PUT',
    body: settings,
  });
}

/** GET /contributions/summary?month=YYYY-MM: lectura sin efectos. */
export function getContributionsSummary(month: string) {
  return authenticatedRequest<ContributionsSummary>(`/contributions/summary?month=${month}`);
}
