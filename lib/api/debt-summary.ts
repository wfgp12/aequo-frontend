import { authenticatedRequest } from './authenticated';

/** Lo que se debe en tarjetas, a personas y en total, ya sumado por el backend y sin redondear. */
export type DebtSummary = { cards: number; loans: number; total: number };

/** GET /debt-summary: lectura sin clave de idempotencia. */
export function getDebtSummary() {
  return authenticatedRequest<DebtSummary>('/debt-summary');
}
