import { t } from '@/lib/domain/texts';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Pressable, View } from 'react-native';

/** Con `onPress`, la fila lleva al paso donde se corrige ese dato. */
export type SummaryRow = { label: string; value: string; onPress?: () => void };

function Row({ label, value, onPress, disabled }: SummaryRow & { disabled?: boolean }) {
  const name = (
    <Text variant="muted" className="text-xs">
      {label}
    </Text>
  );
  const data = <Text className="text-xs font-semibold">{value}</Text>;

  if (!onPress) {
    return (
      <View className="flex-row items-center justify-between py-1">
        {name}
        {data}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      disabled={disabled}
      onPress={onPress}
      className="min-h-11 flex-row items-center justify-between active:opacity-60"
    >
      {name}
      <View className="flex-row items-center gap-1">
        {data}
        <Icon name="chevron" size={14} tone="muted" />
      </View>
    </Pressable>
  );
}

/** El cuadro "Resumen" para revisar lo registrado antes de guardar, una fila por dato. */
export function SummaryBox({ rows, disabled }: { rows: SummaryRow[]; disabled?: boolean }) {
  return (
    <View className="rounded-xl bg-muted p-3">
      <Text className="text-xs font-semibold">{t('summary')}</Text>
      {rows.map((row) => (
        <Row key={row.label} {...row} disabled={disabled} />
      ))}
    </View>
  );
}
