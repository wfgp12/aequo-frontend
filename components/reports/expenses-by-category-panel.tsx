import { spendingName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { pesosLabel, useChartTheme } from '@/components/charts/use-chart-theme';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { CategorySpending } from '@/lib/api/reports';
import { useCategoryReport } from '@/lib/hooks/use-category-report';
import { ActivityIndicator, Pressable, View } from 'react-native';

type Props = {
  month?: string;
  from?: string;
  to?: string;
  /** Si llega, las categorías con id se pueden tocar para ver sus movimientos (3.3.1 lo conecta). */
  onSelectCategory?: (categoryId: string, name: string) => void;
};

type RowProps = {
  category: CategorySpending;
  barColor: string;
  trackColor: string;
  onPress?: () => void;
};

/** Una categoría: nombre y monto, con su barra (el porcentaje ya viene calculado por el backend). */
function Row({ category, barColor, trackColor, onPress }: RowProps) {
  const name = spendingName(category);
  const content = (
    <>
      <View className="flex-row items-center gap-2">
        <Text numberOfLines={1} className="flex-1">
          {name}
        </Text>
        <Text>{pesosLabel(category.total)}</Text>
        {onPress ? <Text variant="muted">&gt;</Text> : null}
      </View>
      <View
        testID="category-track"
        className="h-2 overflow-hidden rounded-full"
        style={{ backgroundColor: trackColor }}
      >
        <View
          testID="category-bar"
          className="h-2 rounded-full"
          style={{ width: `${category.percentage}%`, backgroundColor: barColor }}
        />
      </View>
    </>
  );
  const label = `${name}, ${pesosLabel(category.total)}`;

  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-14 justify-center gap-2"
    >
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} className="min-h-14 justify-center gap-2">
      {content}
    </View>
  );
}

/** Tarjeta "Egresos por categoría" del periodo (RF-18): una barra por categoría con lo que calcula el backend. */
export function ExpensesByCategoryPanel({ onSelectCategory, ...period }: Props) {
  const { report, loading, error, retry } = useCategoryReport(period);
  const { colors } = useChartTheme();
  const hasExpenses = report !== null && report.total !== 0 && report.categories.length > 0;

  return (
    <View className="min-h-96 gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">{t('expensesByCategory')}</Text>
      {hasExpenses && onSelectCategory ? <Text variant="muted">{t('tapCategory')}</Text> : null}
      {loading ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator accessibilityLabel={t('loadingExpensesByCategory')} />
        </View>
      ) : error ? (
        <View className="items-center justify-center gap-4 py-6">
          <Text variant="muted" role="alert" className="text-center">
            {error}
          </Text>
          <Button variant="outline" onPress={retry}>
            <Text>{t('retry')}</Text>
          </Button>
        </View>
      ) : report && !hasExpenses ? (
        <Text variant="muted" className="py-6 text-center">
          {t('noExpenses')}
        </Text>
      ) : report ? (
        report.categories.map((c, i) => (
          <Row
            key={c.categoryId ?? `no-category-${i}`}
            category={c}
            barColor={colors.series[1]}
            trackColor={colors.lines}
            // "Sin categoría" no tiene movimientos que listar por id: no es botón
            onPress={
              onSelectCategory && c.categoryId !== null
                ? () => onSelectCategory(c.categoryId as string, spendingName(c))
                : undefined
            }
          />
        ))
      ) : null}
    </View>
  );
}
