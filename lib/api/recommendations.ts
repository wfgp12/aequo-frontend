import { authenticatedRequest } from './authenticated';

/** Una recomendación de ahorro: el `message` ya viene redactado por el backend; `data` solo acompaña al código. */
export type Recommendation = {
  code: string;
  message: string;
  data: Record<string, unknown>;
};

export type RecommendationsResponse = {
  /** YYYY-MM */
  period: string;
  recommendations: Recommendation[];
};

/** GET /savings/recommendations del mes (YYYY-MM): se entrega el cuerpo tal cual, sin filtrar ni redondear. */
export function getRecommendations(month: string) {
  return authenticatedRequest<RecommendationsResponse>(`/savings/recommendations?month=${month}`);
}
