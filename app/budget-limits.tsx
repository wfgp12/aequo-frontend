import { t } from '@/lib/domain/texts';
import { LimitSheet } from '@/components/budget/limit-sheet';
import { ListRow, ListScreen } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { Category } from '@/lib/api/categories';
import { monthFromRoute } from '@/lib/domain/budgets';
import { categoryName } from '@/lib/domain/categories';
import { useBudgetLimits } from '@/lib/hooks/use-budget-limits';
import { monthInWords } from '@/lib/utils/dates';
import { signedPesos } from '@/lib/utils/money';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

/**
 * Límites por categoría de un mes (no está en el Figma): todas las categorías de egresos con su límite propio o
 * "Sin límite"; tocar una abre su hoja. El mes llega como parámetro de la ruta (YYYY-MM).
 */
export default function BudgetLimits() {
  const params = useLocalSearchParams<{ month?: string }>();
  const month = monthFromRoute(params.month);
  const limits = useBudgetLimits(month);
  const [selected, setSelected] = useState<Category | null>(null);

  return (
    <ListScreen
      title={t('categoryLimits')}
      subtitle={monthInWords(month)}
      loadingLabel={t('loadingLimits')}
      loading={limits.loading}
      failure={limits.failure}
      onRetry={limits.retry}
      sheet={
        selected ? (
          <LimitSheet
            key={selected.id}
            category={selected}
            budget={limits.budgets.find((b) => b.categoryId === selected.id) ?? null}
            month={month}
            onClose={() => setSelected(null)}
            onChanged={limits.reload}
          />
        ) : null
      }
    >
      {limits.categories.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noExpenseCategories')}
        </Text>
      ) : (
        <>
          <Text variant="muted">{t('limitsHelp')}</Text>
          <Text variant="muted">{t('limitsFallback')}</Text>
          {limits.categories.map((category) => {
            const budget = limits.budgets.find((b) => b.categoryId === category.id);
            return (
              <ListRow
                key={category.id}
                title={categoryName(category)}
                right={budget ? signedPesos(budget.amount) : t('noLimit')}
                onPress={() => setSelected(category)}
              />
            );
          })}
        </>
      )}
    </ListScreen>
  );
}
