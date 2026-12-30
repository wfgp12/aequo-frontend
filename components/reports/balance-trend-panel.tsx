import { t } from '@/lib/domain/texts';
import { ChartLine } from '@/components/charts/chart-line';
import { useChartTheme } from '@/components/charts/use-chart-theme';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { currentMonth, shortMonth, monthName, subtractMonths } from '@/lib/utils/dates';
import { useTrendReport } from '@/lib/hooks/use-trend-report';
import { ActivityIndicator, View } from 'react-native';

type Props = {
  /** Mes final (YYYY-MM); sin él, el mes actual del dispositivo. */
  month?: string;
};

/** "septiembre" o, si hace falta distinguir el año, "septiembre de 2025". */
function fullName(period: string, withYear: boolean) {
  const name = monthName(Number(period.slice(5, 7)) - 1);
  return withYear ? t('monthAndYear')(name, period.slice(0, 4)) : name;
}

/** Tarjeta "Evolución del balance" (RF-19): una línea con el balance de cada uno de los últimos 6 meses. */
export function BalanceTrendPanel({ month }: Props) {
  const to = month ?? currentMonth();
  const from = subtractMonths(to, 5);
  const { report, loading, error, retry } = useTrendReport({ from, to });
  const { colors } = useChartTheme();
  const crossesYear = from.slice(0, 4) !== to.slice(0, 4);

  return (
    <View className="min-h-80 gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">{t('balanceTrend')}</Text>
      <Text variant="muted">{t('lastSixMonths')(fullName(to, false))}</Text>
      {loading ? (
        <View className="items-center justify-center py-6">
          <ActivityIndicator accessibilityLabel={t('loadingTrend')} />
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
      ) : report && report.points.length === 0 ? (
        <Text variant="muted" className="py-6 text-center">
          {t('noTransactionsInMonths')}
        </Text>
      ) : report ? (
        <ChartLine
          data={report.points.map((p) => ({ label: shortMonth(p.period), value: p.balance }))}
          description={t('trendDescription')(
            fullName(from, crossesYear),
            fullName(to, crossesYear),
          )}
          color={colors.series[1]}
          // Relleno de la tarjeta (p-4 + borde), como en las otras tarjetas
          marginExtra={34}
        />
      ) : null}
    </View>
  );
}
