import type { DebtSummary } from '@/lib/api/debt-summary';

// Ayuda de las pruebas de la deuda total del Inicio y de Reportes (criteria/11-deuda-inicio-reportes.md). No es una
// prueba: Jest solo corre los archivos *.test.ts(x). Las cifras son las del Figma («Deuda total»: tarjetas
// $ 1.850.000, préstamos $ 6.000.000, total $ 7.850.000).

export const DEBT: DebtSummary = { cards: 1850000, loans: 6000000, total: 7850000 };

/** Lo que se ve con `DEBT`. */
export const SHOWN = { cards: '$ 1.850.000', loans: '$ 6.000.000', total: '$ 7.850.000' };

/** Los textos nuevos (CA-RF48-G): es y en. */
export const TEXT_DEBT = {
  loading: 'Cargando tu deuda',
  failed: 'No pudimos cargar tu deuda. Inténtalo de nuevo en unos minutos.',
  retry: 'Reintentar deuda',
  note: 'Incluye los intereses de las cuotas futuras.',
  asOfToday: 'A hoy, sin importar el mes elegido.',
  title: 'Deuda total',
  homeTitle: 'Deuda pendiente',
};
export const TEXT_DEBT_EN = {
  loading: 'Loading your debt',
  failed: "We couldn't load your debt. Try again in a few minutes.",
  retry: 'Retry debt',
  note: 'Includes interest on future installments.',
  asOfToday: 'As of today, whatever month you pick.',
  title: 'Total debt',
  homeTitle: 'Debt you owe',
};

/** Lo que el usuario nunca debe leer en estas tarjetas. */
export const TECHNICAL_DEBT =
  /\b(cards|loans|total)\b:|DebtSummary|debt-summary|undefined|NaN|null|\b(401|404|500)\b/;
