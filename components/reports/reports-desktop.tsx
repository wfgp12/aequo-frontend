import { BackArrow } from '@/components/common/back-arrow';
import { ModeTabs, type PeriodMode } from '@/components/common/mode-tabs';
import { MonthStepper } from '@/components/common/month-stepper';
import { DebtTotalPanel } from '@/components/reports/debt-total-panel';
import { BalanceTrendPanel } from '@/components/reports/balance-trend-panel';
import { ExpensesByCategoryPanel } from '@/components/reports/expenses-by-category-panel';
import { IncomeExpensesPanel } from '@/components/reports/income-expenses-panel';
import { PeriodIndicators } from '@/components/reports/indicators-panel';
import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { DateFilters } from '@/components/transactions/date-filters';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { cn } from '@/lib/utils/utils';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

export type ReportsViewProps = {
  mode: PeriodMode;
  onModeChange: (mode: PeriodMode) => void;
  month: string;
  onMonthChange: (month: string) => void;
  from: string;
  to: string;
  onDateChange: (field: 'from' | 'to', iso: string) => void;
  /** El aviso del rango ("elige las dos fechas"); si hay, reemplaza las tarjetas. */
  notice: string | null;
  period: { month: string } | { from: string; to: string };
  /** El mes en que terminan las tarjetas de 6 meses. */
  endMonth: string;
};

/** Una celda de la cuadrícula: media fila, o la fila entera para lo que pide todo el ancho. */
function Cell({ children, full }: { children?: ReactNode; full?: boolean }) {
  return (
    <View className={cn('min-w-[320px] flex-1 basis-[45%]', full && 'basis-full')}>{children}</View>
  );
}

/** Las tarjetas del periodo elegido en dos columnas; los indicadores (del mes o del rango), a todo el ancho. */
function Cards({ period, endMonth }: ReportsViewProps) {
  return (
    <View className="flex-row flex-wrap gap-4">
      <Cell full>
        <PeriodIndicators period={period} />
      </Cell>
      <Cell>
        <IncomeExpensesPanel {...period} />
      </Cell>
      <Cell>
        <BalanceTrendPanel month={endMonth} />
      </Cell>
      <Cell>
        <ExpensesByCategoryPanel {...period} />
      </Cell>
      <Cell>
        <PeriodComparisonPanel month={endMonth} />
      </Cell>
      {'month' in period ? (
        <>
          <Cell>
            <DebtTotalPanel />
          </Cell>
          {/* Hueco de «Presupuesto» del Figma: deja la deuda a media fila */}
          <Cell />
        </>
      ) : null}
    </View>
  );
}

/** Reportes en escritorio (Figma 37:836): título, pestañas y mes en una fila, y las tarjetas en dos columnas. */
export function ReportsDesktop(props: ReportsViewProps) {
  const { mode, onModeChange, month, onMonthChange, from, to, onDateChange, notice } = props;

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <ScrollView
        className="w-full max-w-[1040px] flex-1 self-center"
        contentContainerClassName="gap-6 pb-8"
      >
        <View className="flex-row flex-wrap items-center gap-4">
          <BackArrow section="/reports" />
          <Text className="text-3xl font-bold">{t('reports')}</Text>
          <View className="flex-1" />
          <ModeTabs mode={mode} onChange={onModeChange} className="w-[200px]" />
          {mode === 'month' ? (
            <View className="w-[260px]">
              <MonthStepper month={month} onChange={onMonthChange} />
            </View>
          ) : null}
        </View>

        {mode === 'range' ? <DateFilters from={from} to={to} onChange={onDateChange} /> : null}

        {notice ? (
          <Text variant="muted" className="text-center">
            {notice}
          </Text>
        ) : (
          <Cards {...props} />
        )}
      </ScrollView>
    </View>
  );
}
