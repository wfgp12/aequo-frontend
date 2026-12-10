import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { SavingsProgress } from '@/lib/api/savings';
import { signedPesos } from '@/lib/utils/money';
import { monthName } from '@/lib/utils/dates';
import { ActivityIndicator, View } from 'react-native';

/** "2026-09" → "Septiembre 2026" */
function monthWithYear(month: string) {
  const name = monthName(Number(month.slice(5, 7)) - 1);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

/** Barra de avance: solo su largo se limita de 0 a 100; el texto del porcentaje muestra el valor real. */
function ProgressBar({ percentage }: { percentage: number }) {
  const now = Math.min(100, Math.max(0, Math.round(percentage)));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Avance de tu meta de ahorro"
      accessibilityValue={{ min: 0, max: 100, now: now }}
      className="h-3 overflow-hidden rounded-full bg-muted"
    >
      <View className="h-full rounded-full bg-primary" style={{ width: `${now}%` }} />
    </View>
  );
}

/** Lo que dice la tarjeta de la meta: lo que falta o que ya se cumplió. Lee `available`, no calcula nada. */
function Progress({ progress, percentage }: { progress: SavingsProgress; percentage: number }) {
  const available = Math.round(progress.available);
  return (
    <>
      <Text className="text-3xl font-bold">{`${Math.round(percentage)}%`}</Text>
      <ProgressBar percentage={percentage} />
      {available < 0 ? (
        <Text variant="muted">{`Te faltan ${signedPesos(-available)} para tu meta`}</Text>
      ) : (
        <>
          <Text className="font-semibold">¡Cumpliste tu meta de este mes!</Text>
          {available > 0 ? (
            <Text variant="muted">{`Ahorraste ${signedPesos(available)} más de lo que querías.`}</Text>
          ) : null}
        </>
      )}
    </>
  );
}

function Details({ progress }: { progress: SavingsProgress }) {
  if (!progress.goal)
    return (
      <Text variant="muted">
        Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.
      </Text>
    );
  // Sin porcentaje (el mes no tiene ingresos) no se mide nada: no se divide ni se inventa
  if (progress.progressPercentage === null)
    return (
      <Text variant="muted">
        Todavía no hay ingresos este mes para medir tu meta. Cuando registres uno, verás tu avance.
      </Text>
    );
  return <Progress progress={progress} percentage={progress.progressPercentage} />;
}

type Props = {
  /** YYYY-MM */
  month: string;
  loading: boolean;
  progress: SavingsProgress | null;
  error: string | null;
  onRetry: () => void;
};

/** Tarjeta de progreso del ahorro del mes (RF-22): las cifras las calcula el backend, aquí solo se presentan. */
export function SavingsProgressPanel({ month, loading, progress, error, onRetry }: Props) {
  if (loading)
    return (
      <View className="items-center rounded-xl border border-border bg-card p-4 py-10">
        <ActivityIndicator accessibilityLabel="Cargando tu progreso de ahorro" />
      </View>
    );

  if (error || !progress)
    return (
      <View className="items-center gap-3 rounded-xl border border-border bg-card p-4">
        <Text variant="muted" role="alert" className="text-center">
          {error}
        </Text>
        <Button
          variant="outline"
          accessibilityRole="button"
          accessibilityLabel="Reintentar progreso de ahorro"
          onPress={onRetry}
        >
          <Text>Reintentar</Text>
        </Button>
      </View>
    );

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">{monthWithYear(month)}</Text>
      <View>
        <Text variant="muted">Ahorro de este mes</Text>
        <Text className="text-xl font-bold">{signedPesos(progress.monthSavings)}</Text>
      </View>
      <Details progress={progress} />
    </View>
  );
}
