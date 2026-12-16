import { t } from '@/lib/domain/texts';
import { ActualSavingsSheet } from '@/components/savings/actual-savings-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { CumulativeSavings } from '@/lib/api/savings';
import { signedPesos } from '@/lib/utils/money';
import { monthInWords } from '@/lib/utils/dates';
import type { useCumulativeSavings } from '@/lib/hooks/use-cumulative-savings';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

type Month = CumulativeSavings['months'][number];

/** Un mes con meta: lo anotado, lo que se lleva hasta ese mes y el botón para anotarlo o cambiarlo. */
function MonthRow({ month, onSelect }: { month: Month; onSelect: () => void }) {
  const name = monthInWords(month.period);
  // El backend no distingue "no lo escribí" de 0
  const notRecorded = month.actualSavings === 0;
  const amount = signedPesos(month.actualSavings);
  const cumulative = signedPesos(month.cumulative);
  const recordedText = notRecorded ? t('notRecorded') : t('youRecorded')(amount);
  const action = notRecorded ? t('record') : t('change');

  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2">
      <View
        accessible
        accessibilityLabel={
          notRecorded
            ? t('notRecordedRow')(name, cumulative)
            : t('recordedRow')(name, amount, cumulative)
        }
        className="flex-1"
      >
        <Text className="font-semibold">{name}</Text>
        <Text>{recordedText}</Text>
        <Text variant="muted">{t('soFar')(cumulative)}</Text>
      </View>
      <Button
        variant="outline"
        className="min-h-11"
        accessibilityRole="button"
        accessibilityLabel={notRecorded ? t('recordFor')(name) : t('changeFor')(name)}
        onPress={onSelect}
      >
        <Text>{action}</Text>
      </Button>
    </View>
  );
}

type Props = ReturnType<typeof useCumulativeSavings>;

function Content({
  loading,
  data,
  failure,
  reload,
  onSelect,
}: Props & { onSelect: (month: Month) => void }) {
  if (loading)
    return (
      <View className="items-center py-6">
        <ActivityIndicator accessibilityLabel={t('loadingRecorded')} />
      </View>
    );

  if (!data)
    return (
      <View className="items-center gap-3 py-2">
        <Text variant="muted" role="alert" className="text-center">
          {failure?.message}
        </Text>
        <Button
          variant="outline"
          accessibilityRole="button"
          accessibilityLabel={t('retryRecorded')}
          onPress={reload}
        >
          <Text>{t('retry')}</Text>
        </Button>
      </View>
    );

  if (data.months.length === 0) return <Text variant="muted">{t('noGoalMonths')}</Text>;

  const total = signedPesos(data.total);
  return (
    <>
      <View accessible accessibilityLabel={t('totalRecordedLabel')(total)}>
        <Text variant="muted">{t('totalRecorded')}</Text>
        <Text className="text-xl font-bold">{total}</Text>
      </View>
      {/* El backend los entrega del más antiguo al más reciente */}
      {[...data.months].reverse().map((month) => (
        <MonthRow key={month.period} month={month} onSelect={() => onSelect(month)} />
      ))}
    </>
  );
}

/** "Ahorro que has anotado" (RF-23): lo que el usuario escribió cada mes; las sumas las calcula el backend. */
export function ActualSavings(cumulative: Props) {
  // Copia de la fila elegida: la hoja sigue abierta aunque la fila desaparezca al recargar
  const [selected, setSelected] = useState<Month | null>(null);

  return (
    <View className="mt-2 gap-3">
      <Text variant="large">{t('recordedSavings')}</Text>
      <Content {...cumulative} onSelect={setSelected} />
      {selected ? (
        <ActualSavingsSheet
          period={selected.period}
          actualSavings={selected.actualSavings}
          onClose={() => setSelected(null)}
          onChanged={cumulative.reload}
        />
      ) : null}
    </View>
  );
}
