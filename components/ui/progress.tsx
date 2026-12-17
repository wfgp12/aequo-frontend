import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

type Props = {
  /** Porcentaje que manda el backend; se limita a 0–100 para la barra y para el lector de pantalla. */
  value: number;
  /** Clases del relleno, para cambiar su color. */
  indicatorClassName?: string;
};

/** Barra de avance: se anuncia como barra de progreso con su valor. */
export function Progress({ value, indicatorClassName }: Props) {
  const now = Math.min(100, Math.max(0, value));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now }}
      className="h-2 w-full overflow-hidden rounded-full bg-muted dark:bg-background"
    >
      <View
        className={cn('h-full rounded-full bg-foreground', indicatorClassName)}
        style={{ width: `${now}%` }}
      />
    </View>
  );
}
