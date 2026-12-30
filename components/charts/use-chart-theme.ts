import { formatPesos } from '@/lib/utils/money';
import { chartColors } from '@/lib/utils/theme';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';

/** Un punto ya calculado por el backend: solo se presenta. */
export type ChartPoint = {
  label: string;
  value: number;
  /** Color propio de la barra; si falta, se usa el acento. */
  color?: string;
};

const MARGIN = 48;
const MAX_WIDTH = 640;
export const Y_AXIS_WIDTH = 72;

/** "$1.500.000"; los negativos llevan el signo delante ("-$1.500.000"), salvo si se redondean a cero. */
export const pesosLabel = (value: number) => {
  const rounded = Math.round(value);
  return `${rounded < 0 ? '-' : ''}$${formatPesos(Math.abs(rounded))}`;
};

/**
 * Colores reales según el modo del sistema y el ancho de la gráfica: el de su contenedor, que se pasa a `onLayout`.
 * Antes de medirlo se estima con la ventana menos `marginExtra` (el relleno de una tarjeta, por ejemplo).
 */
export function useChartTheme(marginExtra = 0) {
  const { colorScheme } = useColorScheme();
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  return {
    colors: chartColors(colorScheme),
    width: measured || Math.min(window.width - MARGIN - marginExtra, MAX_WIDTH),
    onLayout: (event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.width),
  };
}
