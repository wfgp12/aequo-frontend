import { LineChart } from 'react-native-gifted-charts';
import { View } from 'react-native';
import { Y_AXIS_WIDTH, pesosLabel, useChartTheme, type ChartPoint } from './use-chart-theme';

type Props = {
  data: ChartPoint[];
  description: string;
  /** Color de la línea y los puntos; si falta, el acento. */
  color?: string;
  /** Relleno del contenedor que hay que restar al ancho disponible. */
  marginExtra?: number;
};

/** Línea de tiempo de un valor a lo largo de los periodos (RF-19). Los datos llegan calculados. */
export function ChartLine({ data, description, color, marginExtra }: Props) {
  const { colors, width, onLayout } = useChartTheme(marginExtra);
  const lineColor = color ?? colors.accent;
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
      <LineChart
        data={data.map((d) => ({ value: d.value, label: d.label }))}
        width={width - Y_AXIS_WIDTH}
        spacing={slot}
        initialSpacing={slot / 2}
        endSpacing={0}
        color={lineColor}
        thickness={3}
        dataPointsColor={lineColor}
        areaChart
        startFillColor={lineColor}
        endFillColor={lineColor}
        startOpacity={0.3}
        endOpacity={0}
        noOfSections={4}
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
