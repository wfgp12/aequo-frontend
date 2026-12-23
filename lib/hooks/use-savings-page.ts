import { useCumulativeSavings } from '@/lib/hooks/use-cumulative-savings';
import { useMonthGoal } from '@/lib/hooks/use-month-goal';
import { useRecommendations } from '@/lib/hooks/use-recommendations';
import { useSavingsProgress } from '@/lib/hooks/use-savings-progress';

/** Todo lo que carga "Meta de ahorro" para un mes; cada carga es independiente: ninguna espera a otra. */
export function useSavingsPage(month: string) {
  return {
    month,
    goal: useMonthGoal(month),
    progress: useSavingsProgress(month),
    cumulative: useCumulativeSavings(month),
    recommendations: useRecommendations(month),
  };
}

export type SavingsPage = ReturnType<typeof useSavingsPage>;
