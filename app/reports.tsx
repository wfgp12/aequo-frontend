import { DateFilters } from '@/components/transactions/date-filters';
import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { ExpensesByCategoryPanel } from '@/components/reports/expenses-by-category-panel';
import { BalanceTrendPanel } from '@/components/reports/balance-trend-panel';
import { IncomeExpensesPanel } from '@/components/reports/income-expenses-panel';
import { Text } from '@/components/ui/text';
import { today, currentMonth, monthName, subtractMonths } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

type Mode = 'month' | 'range';

const fullName = (month: string) => {
  const name = monthName(Number(month.slice(5, 7)) - 1);
  return `${name[0].toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
};

/**
 * Reportes (wireframe "Reportes" de Figma): las tres tarjetas del periodo elegido, por mes o por rango de
 * fechas. Cada pestaña recuerda lo elegido mientras la pantalla esté abierta; al salir se pierde.
 */
export default function Reports() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('month');
  const [month, setMonth] = useState(currentMonth());
  const [from, setFrom] = useState(`${currentMonth()}-01`);
  const [to, setTo] = useState(today());

  const isCurrentMonth = month >= currentMonth();
  const notice =
    mode !== 'range'
      ? null
      : !from || !to
        ? 'Elige las dos fechas para ver tu reporte.'
        : from > to
          ? 'La fecha Desde no puede ser posterior a la fecha Hasta.'
          : null;
  const period = mode === 'month' ? { month } : { from, to };
  // Las tarjetas de 6 meses terminan en el mes elegido o, en un rango, en el mes de "Hasta"
  const endMonth = mode === 'month' ? month : to.slice(0, 7);

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[420px] flex-1 self-center"
        contentContainerClassName="gap-4 pb-8"
      >
        <View className="flex-row items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => router.back()}
            hitSlop={12}
          >
            <Text className="text-2xl">‹</Text>
          </Pressable>
          <Text className="text-xl font-bold">Reportes</Text>
        </View>

        <View accessibilityRole="tablist" className="flex-row gap-2">
          {(['month', 'range'] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityLabel={value === 'month' ? 'Mes' : 'Rango'}
              accessibilityState={{ selected: mode === value }}
              onPress={() => setMode(value)}
              className={cn(
                'min-h-11 flex-1 items-center justify-center rounded-lg border border-input',
                mode === value && 'border-primary bg-primary',
              )}
            >
              <Text className={cn('font-semibold', mode === value && 'text-primary-foreground')}>
                {value === 'month' ? 'Mes' : 'Rango'}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'month' ? (
          <View className="flex-row items-center justify-between">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mes anterior"
              onPress={() => setMonth(subtractMonths(month, 1))}
              hitSlop={12}
              className="min-h-11 min-w-11 items-center justify-center"
            >
              <Text className="text-2xl">‹</Text>
            </Pressable>
            <Text className="text-lg font-semibold">{fullName(month)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mes siguiente"
              accessibilityState={{ disabled: isCurrentMonth }}
              disabled={isCurrentMonth}
              onPress={() => setMonth(subtractMonths(month, -1))}
              hitSlop={12}
              className={cn(
                'min-h-11 min-w-11 items-center justify-center',
                isCurrentMonth && 'opacity-30',
              )}
            >
              <Text className="text-2xl">›</Text>
            </Pressable>
          </View>
        ) : (
          <DateFilters
            from={from}
            to={to}
            onChange={(field, iso) => (field === 'from' ? setFrom(iso) : setTo(iso))}
          />
        )}

        {notice ? (
          <Text variant="muted" className="text-center">
            {notice}
          </Text>
        ) : (
          <>
            <IncomeExpensesPanel {...period} />
            <ExpensesByCategoryPanel {...period} />
            <BalanceTrendPanel month={endMonth} />
            <PeriodComparisonPanel month={endMonth} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
