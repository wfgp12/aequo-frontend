import { BackArrow } from '@/components/common/back-arrow';
import { ModeTabs, type PeriodMode } from '@/components/common/mode-tabs';
import { MonthStepper } from '@/components/common/month-stepper';
import { t } from '@/lib/domain/texts';
import { DateFilters } from '@/components/transactions/date-filters';
import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { ExpensesByCategoryPanel } from '@/components/reports/expenses-by-category-panel';
import { BalanceTrendPanel } from '@/components/reports/balance-trend-panel';
import { IncomeExpensesPanel } from '@/components/reports/income-expenses-panel';
import { IndicatorsPanel } from '@/components/reports/indicators-panel';
import { ReportsDesktop } from '@/components/reports/reports-desktop';
import { Text } from '@/components/ui/text';
import { isDesktop } from '@/lib/domain/navigation';
import { useSharedMonth } from '@/lib/hooks/use-shared-month';
import { today, currentMonth } from '@/lib/utils/dates';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

type Mode = PeriodMode;

type PanelsProps = {
  mode: Mode;
  month: string;
  period: { month: string } | { from: string; to: string };
  endMonth: string;
};

/** Las tarjetas del periodo elegido; los indicadores solo salen por mes, porque el backend no los da por rango. */
function Panels({ mode, month, period, endMonth }: PanelsProps) {
  return (
    <>
      {mode === 'month' ? <IndicatorsPanel month={month} /> : null}
      <IncomeExpensesPanel {...period} />
      <ExpensesByCategoryPanel {...period} />
      <BalanceTrendPanel month={endMonth} />
      <PeriodComparisonPanel month={endMonth} />
    </>
  );
}

/**
 * Reportes (wireframe "Reportes" de Figma): las tarjetas del periodo elegido, por mes o por rango de fechas. En
 * escritorio (`ReportsDesktop`) la cabecera va en una fila y las tarjetas en dos columnas. Cada
 * pestaña recuerda lo elegido mientras la pantalla esté abierta; al salir se pierde, salvo el mes, que comparte con el
 * Inicio. Los indicadores del mes (RF-43)
 * solo se ven en la pestaña "Mes": el backend los da por mes.
 */
export default function Reports() {
  const desktop = isDesktop(useWindowDimensions().width);
  const [mode, setMode] = useState<Mode>('month');
  // El mes se comparte con el Inicio; el modo y el rango de fechas son solo de esta pantalla
  const [month, setMonth] = useSharedMonth();
  const [from, setFrom] = useState(`${currentMonth()}-01`);
  const [to, setTo] = useState(today());

  const notice =
    mode !== 'range'
      ? null
      : !from || !to
        ? t('chooseBothDates')
        : from > to
          ? t('fromAfterTo')
          : null;
  const period = mode === 'month' ? { month } : { from, to };
  // Las tarjetas de 6 meses terminan en el mes elegido o, en un rango, en el mes de "Hasta"
  const endMonth = mode === 'month' ? month : to.slice(0, 7);
  const onDateChange = (field: 'from' | 'to', iso: string) =>
    field === 'from' ? setFrom(iso) : setTo(iso);

  if (desktop) {
    return (
      <ReportsDesktop
        mode={mode}
        onModeChange={setMode}
        month={month}
        onMonthChange={setMonth}
        from={from}
        to={to}
        onDateChange={onDateChange}
        notice={notice}
        period={period}
        endMonth={endMonth}
      />
    );
  }

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[420px] flex-1 self-center"
        contentContainerClassName="gap-4 pb-8"
      >
        <View className="flex-row items-center gap-3">
          <BackArrow section="/reports" />
          <Text className="text-xl font-bold">{t('reports')}</Text>
        </View>

        <ModeTabs mode={mode} onChange={setMode} />

        {mode === 'month' ? (
          <MonthStepper month={month} onChange={setMonth} />
        ) : (
          <DateFilters from={from} to={to} onChange={onDateChange} />
        )}

        {notice ? (
          <Text variant="muted" className="text-center">
            {notice}
          </Text>
        ) : (
          <Panels mode={mode} month={month} period={period} endMonth={endMonth} />
        )}
      </ScrollView>
    </View>
  );
}
