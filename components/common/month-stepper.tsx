import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { capitalizedMonth, currentMonth, subtractMonths } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { Pressable, View } from 'react-native';

/** "‹ Septiembre 2026 ›": cambia el mes de uno en uno; hacia atrás no hay tope y hacia adelante se detiene en el actual. */
export function MonthStepper({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  const isCurrentMonth = month >= currentMonth();

  return (
    <View className="flex-row items-center justify-between">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('previousMonth')}
        onPress={() => onChange(subtractMonths(month, 1))}
        hitSlop={12}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <Icon name="back" />
      </Pressable>
      <Text className="text-lg font-semibold">{capitalizedMonth(month)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('nextMonth')}
        accessibilityState={{ disabled: isCurrentMonth }}
        disabled={isCurrentMonth}
        onPress={() => onChange(subtractMonths(month, -1))}
        hitSlop={12}
        className={cn(
          'min-h-11 min-w-11 items-center justify-center',
          isCurrentMonth && 'opacity-30',
        )}
      >
        <Icon name="chevron" />
      </Pressable>
    </View>
  );
}
