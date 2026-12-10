import { ChartBars } from '@/components/charts/chart-bars';
import { pesosLabel, useChartTheme } from '@/components/charts/use-chart-theme';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { usePeriodReport } from '@/lib/hooks/use-period-report';
import { ActivityIndicator, View } from 'react-native';

// Relleno (p-4) y borde de la tarjeta: se descuentan para que la gráfica no se salga de ella
const PANEL_PADDING = 34;

type Props = { month?: string; from?: string; to?: string };

/** Tarjeta "Ingresos vs egresos" del periodo (RF-17): dos barras con los totales que calcula el backend. */
export function IncomeExpensesPanel(period: Props) {
  const { report, loading, error, retry } = usePeriodReport(period);
  // De la serie de la paleta: grafito (blanco en oscuro) para Ingresos y gris para Egresos
  const [, incomeColor, expensesColor] = useChartTheme().colors.series;

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">Ingresos vs egresos</Text>
      {loading ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator accessibilityLabel="Cargando ingresos y egresos" />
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
      ) : report && report.income === 0 && report.expenses === 0 ? (
        <Text variant="muted" className="py-6 text-center">
          No hay movimientos en este periodo.
        </Text>
      ) : report ? (
        <ChartBars
          marginExtra={PANEL_PADDING}
          description={`Ingresos de ${pesosLabel(report.income)} y egresos de ${pesosLabel(report.expenses)}`}
          data={[
            { label: 'Ingresos', value: report.income, color: incomeColor },
            { label: 'Egresos', value: report.expenses, color: expensesColor },
          ]}
        />
      ) : null}
    </View>
  );
}
