import { authenticatedRequest } from './authenticated';

/** GET /indicators: los indicadores de un mes, todos calculados por el backend (nada se redondea allá). */
export type Indicators = {
  /** YYYY-MM */
  period: string;
  /** Ingreso propio bruto del mes. */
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

/** GET /indicators?month=YYYY-MM: lectura sin efectos; sin mes, el backend usa el mes actual del usuario. */
export function getIndicators(month?: string) {
  return authenticatedRequest<Indicators>(month ? `/indicators?month=${month}` : '/indicators');
}
