import { pesosLabel } from '@/components/charts/use-chart-theme';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { ComparisonPeriod, ComparisonType } from '@/lib/api/reports';
import { currentMonth, monthInWords, monthName, subtractMonths } from '@/lib/utils/dates';
import { useComparisonReport } from '@/lib/hooks/use-comparison-report';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

type Props = {
  /** Mes final (YYYY-MM); sin él, el mes actual del dispositivo. */
  month?: string;
};

const TYPES: { value: ComparisonType; name: string }[] = [
  { value: 'balance', name: 'Balance' },
  { value: 'income-expenses', name: 'Ingresos y egresos' },
  { value: 'category', name: 'Por categoría' },
];

/** "2026-06" → "Junio 2026" */
const periodName = (period: string) => {
  const text = monthInWords(period);
  return `${text[0].toUpperCase()}${text.slice(1)}`;
};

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
  const month = periodName(p.period);
  const categories = p.categories ?? [];

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${month}, total ${pesosLabel(p.total ?? 0)}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((a) => !a)}
        className="min-h-14 flex-row items-center justify-between gap-2"
      >
        <Text className="font-semibold">{month}</Text>
        <Text>{pesosLabel(p.total ?? 0)}</Text>
        <Text variant="muted">{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? (
        categories.length === 0 ? (
          <Text variant="muted" className="pb-2">
            Sin gastos este mes.
          </Text>
        ) : (
          categories.map((c, i) => (
            <View
              key={c.categoryId ?? `no-category-${i}`}
              accessible
              accessibilityLabel={`${c.name}, ${pesosLabel(c.total)}`}
              className="min-h-11 flex-row items-center justify-between gap-2 pl-4"
            >
              <Text numberOfLines={1} className="flex-1">
                {c.name}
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
  const month = periodName(p.period);
  if (type === 'category') return <CategoryRow p={p} />;
  if (type === 'income-expenses') {
    const income = p.income ?? 0;
    const expenses = p.expenses ?? 0;
    return (
      <Row label={`${month}, ingresos ${pesosLabel(income)}, egresos ${pesosLabel(expenses)}`}>
        <Text className="font-semibold">{month}</Text>
        <Amount name="Ingresos" value={income} />
        <Amount name="Egresos" value={expenses} />
      </Row>
    );
  }
  const balance = p.balance ?? 0;
  return (
    <Row label={`${month}, balance ${pesosLabel(balance)}`}>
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
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">Comparar meses</Text>
      <Text variant="muted">Últimos 6 meses hasta {monthName(Number(to.slice(5, 7)) - 1)}</Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Tipo de comparación"
        className="flex-row gap-2"
      >
        {TYPES.map(({ value, name }) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: type === value }}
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
          <ActivityIndicator accessibilityLabel="Cargando comparación de meses" />
        </View>
      ) : error ? (
        <View className="items-center justify-center gap-4 py-6">
          <Text variant="muted" role="alert" className="text-center">
            {error}
          </Text>
          <Button variant="outline" onPress={retry}>
            <Text>Reintentar</Text>
          </Button>
        </View>
      ) : report && report.periods.length === 0 ? (
        <Text variant="muted" className="py-6 text-center">
          No hay movimientos en estos meses.
        </Text>
      ) : report ? (
        report.periods.map((p) => <MonthRow key={p.period} type={type} p={p} />)
      ) : null}
    </View>
  );
}
