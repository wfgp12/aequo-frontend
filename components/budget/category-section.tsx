import { t } from '@/lib/domain/texts';
import { SectionTitle } from '@/components/budget/section-title';
import { Progress } from '@/components/ui/progress';
import { Text } from '@/components/ui/text';
import type { BudgetSummary, CategoryBudget } from '@/lib/api/budgets';
import { categoryRowLabel, overBy, projectedNote, spentText } from '@/lib/domain/budgets';
import { spendingName } from '@/lib/domain/categories';
import { signedPesos } from '@/lib/utils/money';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

/** Una categoría: lo gastado y el límite, la barra con el porcentaje del backend y, con palabras, si se pasó. */
function CategoryRow({ row }: { row: CategoryBudget }) {
  const over = overBy(row);
  const projected = projectedNote(row);

  return (
    <View accessible accessibilityLabel={categoryRowLabel(row)} className="gap-1">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1">{spendingName(row)}</Text>
        <Text className="shrink-0 font-semibold">{spentText(row)}</Text>
      </View>
      {row.percentage === null ? (
        <Text variant="muted" className="text-xs">
          {t('noLimit')}
        </Text>
      ) : (
        <Progress value={row.percentage} indicatorClassName={over ? 'bg-destructive' : undefined} />
      )}
      {over ? <Text className="text-xs font-semibold">{over}</Text> : null}
      {projected ? (
        <Text variant="muted" className="text-xs">
          {projected}
        </Text>
      ) : null}
    </View>
  );
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-row justify-between">
      <Text variant="muted">{label}</Text>
      <Text className="font-semibold">{signedPesos(value)}</Text>
    </View>
  );
}

type Props = {
  categories: BudgetSummary['categories'];
  totals: BudgetSummary['totals'];
  onEditLimits: () => void;
  /** El título de la sección: "Por categoría" en móvil y "Gastos variables" en escritorio. */
  title?: string;
};

/** Presupuestado frente a real por categoría, con los totales del mes y el paso a los límites. */
export function CategorySection({
  categories,
  totals,
  onEditLimits,
  title = t('byCategory'),
}: Props) {
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      {categories.length === 0 ? (
        <Text variant="muted" className="py-2 text-center">
          {t('noBudgetCategories')}
        </Text>
      ) : (
        <View className="gap-4 rounded-xl border border-border bg-card p-4">
          {categories.map((row) => (
            <CategoryRow key={row.categoryId ?? 'none'} row={row} />
          ))}
          <View className="gap-1 border-t border-border pt-3">
            <Total label={t('budgeted')} value={totals.budgeted} />
            <Total label={t('spent')} value={totals.actual} />
            <Total label={t('projected')} value={totals.projected} />
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('editLimits')}
        onPress={onEditLimits}
        className="min-h-11 justify-center"
      >
        <Text className="font-semibold">{`${t('editLimits')} →`}</Text>
      </Pressable>
    </>
  );
}
