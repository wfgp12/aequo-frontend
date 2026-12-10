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
  const recordedText = notRecorded ? 'Sin anotar' : `Anotaste ${signedPesos(month.actualSavings)}`;
  const cumulativeText = `Llevas ${signedPesos(month.cumulative)}`;
  const action = notRecorded ? 'Anotar' : 'Cambiar';

  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2">
      <View
        accessible
        accessibilityLabel={`${name}, ${recordedText.toLowerCase()}, ${cumulativeText.toLowerCase()}`}
        className="flex-1"
      >
        <Text className="font-semibold">{name}</Text>
        <Text>{recordedText}</Text>
        <Text variant="muted">{cumulativeText}</Text>
      </View>
      <Button
        variant="outline"
        className="min-h-11"
        accessibilityRole="button"
        accessibilityLabel={`${action} el ahorro de ${name}`}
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
        <ActivityIndicator accessibilityLabel="Cargando tu ahorro anotado" />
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
          accessibilityLabel="Reintentar ahorro anotado"
          onPress={reload}
        >
          <Text>Reintentar</Text>
        </Button>
      </View>
    );

  if (data.months.length === 0)
    return (
      <Text variant="muted">
        Todavía no hay meses con meta. Cuando fijes tu meta, podrás anotar aquí cuánto ahorraste.
      </Text>
    );

  const total = signedPesos(data.total);
  return (
    <>
      <View accessible accessibilityLabel={`Total anotado, ${total}`}>
        <Text variant="muted">Total anotado</Text>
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
      <Text variant="large">Ahorro que has anotado</Text>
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
