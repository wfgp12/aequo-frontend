import type { SystemKey } from '@/lib/api/categories';
import type { Recommendation } from '@/lib/api/recommendations';
import { categoryName } from '@/lib/domain/categories';
import { LANGUAGE } from '@/lib/utils/language';
import { signedPesos } from '@/lib/utils/money';

// La frase en inglés de cada código, armada con las cifras de `data` (aquí solo se redondean, RNF-11)
const IN_ENGLISH: Record<string, (data: Recommendation['data']) => string> = {
  NO_GOAL: () =>
    "You haven't set a savings goal for this month. Set one to know how much you can spend without touching your savings.",
  EXPENSES_EXCEED_INCOME: (d) =>
    `This month your expenses are ${signedPesos(Number(d.excess))} higher than your own income.`,
  GOAL_AT_RISK: (d) =>
    `Your savings goal is at risk: you're ${signedPesos(Number(d.missing))} short.`,
  CATEGORY_SPIKE: (d) => {
    const name = categoryName({
      name: String(d.name),
      systemKey: d.systemKey as SystemKey | null | undefined,
    });
    const increase = signedPesos(Number(d.increase));
    return `Your ${name} spending went up ${increase} (${Math.round(Number(d.increasePercentage))} %) compared with last month.`;
  },
  GOAL_MET: (d) => `You've already covered your ${signedPesos(Number(d.goalAmount))} savings goal.`,
};

/** Los avisos que la app sabe mostrar: un código nuevo del backend se ignora hasta que se agregue aquí. */
export const KNOWN_CODES = Object.keys(IN_ENGLISH);

/** En español, el `message` del backend; en inglés la frase se arma en la app. Solo para códigos conocidos. */
export function recommendationText({ code, data, message }: Recommendation) {
  return LANGUAGE === 'en' ? IN_ENGLISH[code](data) : message;
}
