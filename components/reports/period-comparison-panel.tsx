import { Icon } from '@/components/ui/icon';
import { spendingName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { pesosLabel } from '@/components/charts/use-chart-theme';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { ComparisonPeriod, ComparisonType } from '@/lib/api/reports';
import { currentMonth, capitalizedMonth, monthName, subtractMonths } from '@/lib/utils/dates';
import { useComparisonReport } from '@/lib/hooks/use-comparison-report';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

type Props = {
  /** Mes final (YYYY-MM); sin él, el mes actual del dispositivo. */
  month?: string;
};

const TYPES: { value: ComparisonType; name: string }[] = [
  { value: 'balance', name: t('balance') },
  { value: 'income-expenses', name: t('incomeAndExpenses') },
  { value: 'category', name: t('byCategory') },
];

/** Una fila de solo lectura: un solo elemento para el lector de pantalla. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} className="min-h-14 justify-center gap-1">
      {children}
    </View>
  );
}

const Amount = ({ name, value }: { name?: string; value: number }) => (
  <View className="flex-row items-center justify-between gap-2">
    {name ? <Text variant="muted">{name}</Text> : null}
    <Text>{pesosLabel(value)}</Text>
  </View>
);

/** Un mes con su total; al tocarlo se despliegan sus categorías (cada mes se abre por separado). */
function CategoryRow({ p }: { p: ComparisonPeriod }) {
  const [open, setOpen] = useState(false);
  const month = capitalizedMonth(p.period);
  const categories = p.categories ?? [];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('monthTotal')(month, pesosLabel(p.total ?? 0))}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen((a) => !a)}
        className="min-h-14 flex-row items-center justify-between gap-2"
      >
        <Text className="font-semibold">{month}</Text>
        <Text>{pesosLabel(p.total ?? 0)}</Text>
        <Icon name={open ? 'up' : 'down'} size={20} tone="muted" />
      </Pressable>
      {open ? (
        categories.length === 0 ? (
          <Text variant="muted" className="pb-2">
            {t('noExpensesThisMonth')}
          </Text>
        ) : (
          categories.map((c, i) => (
            <View
              key={c.categoryId ?? `no-category-${i}`}
              accessible
              accessibilityLabel={`${spendingName(c)}, ${pesosLabel(c.total)}`}
              className="min-h-11 flex-row items-center justify-between gap-2 pl-4"
            >
              <Text numberOfLines={1} className="flex-1">
                {spendingName(c)}
              </Text>
              <Text>{pesosLabel(c.total)}</Text>
            </View>
          ))
        )
      ) : null}
    </View>
  );
}

function MonthRow({ type, p }: { type: ComparisonType; p: ComparisonPeriod }) {
  const month = capitalizedMonth(p.period);
  if (type === 'category') return <CategoryRow p={p} />;
  if (type === 'income-expenses') {
    const income = p.income ?? 0;
    const expenses = p.expenses ?? 0;
    return (
      <Row label={t('monthIncomeExpenses')(month, pesosLabel(income), pesosLabel(expenses))}>
        <Text className="font-semibold">{month}</Text>
        <Amount name={t('incomePlural')} value={income} />
        <Amount name={t('expensePlural')} value={expenses} />
      </Row>
    );
  }
  const balance = p.balance ?? 0;
  return (
    <Row label={t('monthBalance')(month, pesosLabel(balance))}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-semibold">{month}</Text>
        <Text>{pesosLabel(balance)}</Text>
      </View>
    </Row>
  );
}

/** Tarjeta "Comparar meses" (RF-15 y RF-16): los últimos 6 meses con movimientos, por balance, ingresos y egresos o categoría. */
export function PeriodComparisonPanel({ month }: Props) {
  const to = month ?? currentMonth();
  const from = subtractMonths(to, 5);
  const [type, setType] = useState<ComparisonType>('balance');
  const { report, loading, error, retry } = useComparisonReport(type, { from, to });

  return (
    <View className="min-h-52 gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">{t('compareMonths')}</Text>
      <Text variant="muted">{t('lastSixMonths')(monthName(Number(to.slice(5, 7)) - 1))}</Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel={t('comparisonType')}
        className="flex-row gap-2"
      >
        {TYPES.map(({ value, name }) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: type === value }}
            aria-selected={type === value}
            onPress={() => setType(value)}
            className={cn(
              'min-h-11 flex-1 items-center justify-center rounded-lg border border-input px-1',
              type === value && 'border-primary bg-primary',
            )}
          >
            <Text
              className={cn(
                'text-center text-sm font-semibold',
                type === value && 'text-primary-foreground',
              )}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      {loading ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator accessibilityLabel={t('loadingComparison')} />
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
      ) : report && report.periods.length === 0 ? (
        <Text variant="muted" className="py-6 text-center">
          {t('noTransactionsInMonths')}
        </Text>
      ) : report ? (
        report.periods.map((p) => <MonthRow key={p.period} type={type} p={p} />)
      ) : null}
    </View>
  );
}
