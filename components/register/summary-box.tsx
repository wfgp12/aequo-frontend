import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { View } from 'react-native';

export type SummaryRow = { label: string; value: string };

function Row({ label, value }: SummaryRow) {
  return (
    <View className="flex-row items-center justify-between py-1">
      <Text variant="muted" className="text-xs">
        {label}
      </Text>
      <Text className="text-xs font-semibold">{value}</Text>
    </View>
  );
}

/** El cuadro "Resumen" para revisar lo registrado antes de guardar, una fila por dato. */
export function SummaryBox({ rows }: { rows: SummaryRow[] }) {
  return (
    <View className="rounded-xl bg-muted p-3">
      <Text className="text-xs font-semibold">{t('summary')}</Text>
      {rows.map(({ label, value }) => (
        <Row key={label} label={label} value={value} />
      ))}
    </View>
  );
}
