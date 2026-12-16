import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { SavingsProgress } from '@/lib/api/savings';
import { signedPesos } from '@/lib/utils/money';
import { capitalizedMonth } from '@/lib/utils/dates';
import { ActivityIndicator, View } from 'react-native';

/** Barra de avance: solo su largo se limita de 0 a 100; el texto del porcentaje muestra el valor real. */
function ProgressBar({ percentage }: { percentage: number }) {
  const now = Math.min(100, Math.max(0, Math.round(percentage)));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('goalProgress')}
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
        <Text variant="muted">{t('amountLeft')(signedPesos(-available))}</Text>
      ) : (
        <>
          <Text className="font-semibold">{t('goalMet')}</Text>
          {available > 0 ? (
            <Text variant="muted">{t('savedExtra')(signedPesos(available))}</Text>
          ) : null}
        </>
      )}
    </>
  );
}

function Details({ progress }: { progress: SavingsProgress }) {
  if (!progress.goal) return <Text variant="muted">{t('noGoalYet')}</Text>;
  // Sin porcentaje (el mes no tiene ingresos) no se mide nada: no se divide ni se inventa
  if (progress.progressPercentage === null)
    return <Text variant="muted">{t('noIncomeForGoal')}</Text>;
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
        <ActivityIndicator accessibilityLabel={t('loadingProgress')} />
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
          accessibilityLabel={t('retryProgress')}
          onPress={onRetry}
        >
          <Text>{t('retry')}</Text>
        </Button>
      </View>
    );

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <Text variant="large">{capitalizedMonth(month)}</Text>
      <View>
        <Text variant="muted">{t('thisMonthSavings')}</Text>
        <Text className="text-xl font-bold">{signedPesos(progress.monthSavings)}</Text>
      </View>
      <Details progress={progress} />
    </View>
  );
}
