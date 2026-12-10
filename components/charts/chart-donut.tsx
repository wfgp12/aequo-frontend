import { Text } from '@/components/ui/text';
import { PieChart } from 'react-native-gifted-charts';
import { View } from 'react-native';
import { pesosLabel, useChartTheme, type ChartPoint } from './use-chart-theme';

type Props = { data: ChartPoint[]; description: string; center?: string };

/** Dona con su leyenda (RF-18). La leyenda repite el valor para no depender solo del color. */
export function ChartDonut({ data, description, center }: Props) {
  const { colors } = useChartTheme();
  const colorOf = (i: number) => colors.series[i % colors.series.length];

  return (
    <View className="items-center gap-4" accessible accessibilityLabel={description}>
      <PieChart
        donut
        radius={90}
        innerRadius={58}
        innerCircleColor={colors.background}
        data={data.map((d, i) => ({ value: d.value, color: colorOf(i) }))}
        centerLabelComponent={() => (
          <Text className="text-center text-sm font-semibold">{center}</Text>
        )}
      />
      <View className="w-full gap-2">
        {data.map((d, i) => (
          <View key={d.label} className="min-h-8 flex-row items-center gap-3">
            <View className="size-3 rounded-full" style={{ backgroundColor: colorOf(i) }} />
            <Text className="flex-1">{d.label}</Text>
            <Text className="font-semibold">{pesosLabel(d.value)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
