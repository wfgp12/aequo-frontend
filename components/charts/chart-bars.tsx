import { Text } from '@/components/ui/text';
import { BarChart } from 'react-native-gifted-charts';
import { View } from 'react-native';
import { Y_AXIS_WIDTH, pesosLabel, useChartTheme, type ChartPoint } from './use-chart-theme';

type Props = {
  data: ChartPoint[];
  description: string;
  /** Relleno del contenedor que hay que restar al ancho disponible. */
  marginExtra?: number;
};

/** Barras de un valor por categoría o periodo (RF-17), con su valor en pesos encima. Los datos llegan calculados. */
export function ChartBars({ data, description, marginExtra }: Props) {
  const { colors, width, onLayout } = useChartTheme(marginExtra);
  const slot = (width - Y_AXIS_WIDTH) / Math.max(data.length, 1);
  const axisText = { color: colors.secondaryText, fontSize: 11 };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={description}
      className="self-stretch"
      onLayout={onLayout}
    >
      <BarChart
        data={data.map((d) => ({
          value: d.value,
          label: d.label,
          frontColor: d.color ?? colors.accent,
          // Más ancho que la barra y en una línea, para que el monto no se parta cuando la barra es angosta
          topLabelComponent: () => (
            <Text
              numberOfLines={1}
              className="mb-1 text-center text-xs font-semibold"
              // En la web el texto de una línea trae un máximo del ancho de la barra: se sube al del hueco
              style={{ width: slot, maxWidth: slot }}
            >
              {pesosLabel(d.value)}
            </Text>
          ),
        }))}
        width={width - Y_AXIS_WIDTH}
        barWidth={slot * 0.55}
        spacing={slot * 0.45}
        initialSpacing={slot * 0.2}
        endSpacing={0}
        barBorderRadius={4}
        noOfSections={4}
        // Sitio para el valor encima de la barra más alta
        overflowTop={24}
        yAxisLabelWidth={Y_AXIS_WIDTH}
        formatYLabel={(value) => pesosLabel(Number(value))}
        yAxisTextStyle={axisText}
        xAxisLabelTextStyle={axisText}
        xAxisColor={colors.lines}
        yAxisColor="transparent"
        rulesColor={colors.lines}
        disableScroll
      />
    </View>
  );
}
