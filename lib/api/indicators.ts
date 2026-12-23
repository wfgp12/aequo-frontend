import { authenticatedRequest } from './authenticated';

/** Las ocho cifras de los indicadores, las mismas para un mes y para un rango. Todas las calcula el backend (nada se redondea allá). */
export type IndicatorFigures = {
  /** Ingreso propio bruto del periodo. */
  ownIncome: number;
  /** Lo que le quitan los aportes; 0 si están inactivos. */
  deductedContributions: number;
  netOwnIncome: number;
  /** Préstamos y avances: dinero recibido, aparte del ingreso propio. */
  borrowedMoney: number;
  /** Lo que salió: egresos, pagos de tarjeta y abonos a deudas. */
  expenses: number;
  /** Ingreso neto menos lo que salió: puede ser negativo. */
  savings: number;
  /** Sin tope hacia arriba (125 = gastó 25 % más que su ingreso neto); null si el ingreso neto es 0. */
  committedPercentage: number | null;
  /** Hacia abajo sin tope hasta 100; null si el ingreso neto es 0. */
  savedPercentage: number | null;
};

/** GET /indicators?month=YYYY-MM: las cifras de un mes. */
export type Indicators = IndicatorFigures & {
  /** YYYY-MM */
  period: string;
};

/** GET /indicators?from=…&to=…: las cifras de un rango, con las fechas de la petición en lugar de `period`. */
export type IndicatorsRange = IndicatorFigures & {
  /** YYYY-MM-DD */
  from: string;
  /** YYYY-MM-DD */
  to: string;
};

/** GET /indicators?month=YYYY-MM: lectura sin efectos; sin mes, el backend usa el mes actual del usuario. */
export function getIndicators(month?: string) {
  return authenticatedRequest<Indicators>(month ? `/indicators?month=${month}` : '/indicators');
}

/** GET /indicators?from=…&to=…: lectura sin efectos; las dos fechas (YYYY-MM-DD, ambas incluidas) van juntas. */
export function getIndicatorsRange(from: string, to: string) {
  return authenticatedRequest<IndicatorsRange>(`/indicators?from=${from}&to=${to}`);
}
