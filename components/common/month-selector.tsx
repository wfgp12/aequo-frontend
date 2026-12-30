import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { monthInWords, subtractMonths } from '@/lib/utils/dates';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

/** "‹ noviembre 2026 ›": cambia el mes (YYYY-MM) de uno en uno, sin tope hacia ningún lado. */
export function MonthSelector({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <View className="mt-2 flex-row items-center justify-between">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('previousMonth')}
        onPress={() => onChange(subtractMonths(month, 1))}
        hitSlop={12}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <Icon name="back" />
      </Pressable>
      <Text className="text-lg font-semibold">{monthInWords(month)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('nextMonth')}
        onPress={() => onChange(subtractMonths(month, -1))}
        hitSlop={12}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <Icon name="chevron" />
      </Pressable>
    </View>
  );
}
