import { pressedState } from '@/lib/utils/a11y';
import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { toIsoDate, fromIsoDate, longDate, monthName, currentMonth } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

type Props = {
  /** Fecha elegida, en formato YYYY-MM-DD; vacía si todavía no hay ninguna (no se resalta ningún día). */
  value: string;
  onSelect: (iso: string) => void;
  /** El mes (YYYY-MM) con que abre cuando no hay fecha elegida; por defecto, el mes de hoy. */
  initialMonth?: string;
};

/** Calendario mensual simple (semana desde el lunes), igual en web, Android e iPhone y sin dependencias. */
export function Calendar({ value, onSelect, initialMonth = currentMonth() }: Props) {
  const selectedDate = fromIsoDate(value || `${initialMonth}-01`);
  const [year, setYear] = useState(selectedDate.getFullYear());
  const [month, setMonth] = useState(selectedDate.getMonth());

  const firstDay = new Date(year, month, 1, 12);
  const gaps = (firstDay.getDay() + 6) % 7; // lunes = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(gaps).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function shiftMonth(delta: number) {
    const next = new Date(year, month + delta, 1, 12);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  }

  return (
    <View className="rounded-xl border border-border bg-card p-3">
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('previousMonth')}
          onPress={() => shiftMonth(-1)}
          className="min-h-11 min-w-11 items-center justify-center"
        >
          <Icon name="back" />
        </Pressable>
        <Text className="font-semibold">{t('calendarTitle')(monthName(month), year)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('nextMonth')}
          onPress={() => shiftMonth(1)}
          className="min-h-11 min-w-11 items-center justify-center"
        >
          <Icon name="chevron" />
        </Pressable>
      </View>

      <View className="mt-2 flex-row">
        {t('weekDays').map((d) => (
          <Text key={d} variant="muted" className="flex-1 text-center text-xs">
            {d}
          </Text>
        ))}
      </View>

      <View className="mt-1 flex-row flex-wrap">
        {cells.map((day, i) => {
          if (day === null) return <View key={`gap-${i}`} className="h-10 w-[14.2857%]" />;
          const iso = toIsoDate(new Date(year, month, day, 12));
          const active = iso === value;
          return (
            <View key={iso} className="h-10 w-[14.2857%] items-center justify-center">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={longDate(iso)}
                {...pressedState(active)}
                onPress={() => onSelect(iso)}
                className={cn(
                  'size-9 items-center justify-center rounded-full',
                  active && 'bg-primary',
                )}
              >
                <Text className={cn('text-sm', active && 'font-semibold text-primary-foreground')}>
                  {day}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}
