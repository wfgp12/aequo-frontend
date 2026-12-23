import { Text } from '@/components/ui/text';
import type { DebtSummary } from '@/lib/api/debt-summary';
import { t } from '@/lib/domain/texts';
import { signedPesos } from '@/lib/utils/money';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

/** Una cifra que el lector de pantalla lee como «etiqueta, valor», aunque la etiqueta no se vea. */
function Figure({
  label,
  value,
  hideLabel,
  big,
  inline,
}: {
  label: string;
  value: number;
  hideLabel?: boolean;
  big?: boolean;
  /** Rótulo y cifra pequeños en una sola línea (el total de Reportes). */
  inline?: boolean;
}) {
  const amount = signedPesos(value);
  return (
    <View
      accessible
      accessibilityLabel={`${label}, ${amount}`}
      className={cn(inline && 'flex-row items-center gap-2')}
    >
      {hideLabel ? null : <Text variant="muted">{label}</Text>}
      <Text className={cn('text-xl font-bold', big && 'text-2xl', inline && 'text-sm')}>
        {amount}
      </Text>
    </View>
  );
}

/**
 * Lo que se debe, tal cual lo sumó el backend (RNF-11). Con `totalFirst` (Inicio) el total encabeza la tarjeta
 * como cifra grande; sin él (Reportes) va debajo de las dos partes, con su rótulo.
 */
export function DebtFigures({ data, totalFirst }: { data: DebtSummary; totalFirst?: boolean }) {
  const total = (
    <Figure
      label={t('total')}
      value={data.total}
      hideLabel={totalFirst}
      big={totalFirst}
      inline={!totalFirst}
    />
  );
  return (
    <View className="gap-2">
      {totalFirst ? total : null}
      <View className="flex-row flex-wrap gap-6">
        <Figure label={t('cards')} value={data.cards} />
        <Figure label={t('loans')} value={data.loans} />
      </View>
      {totalFirst ? null : total}
      <Text variant="muted">{t('debtInterestNote')}</Text>
    </View>
  );
}
