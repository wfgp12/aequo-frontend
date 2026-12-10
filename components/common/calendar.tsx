import { Text } from '@/components/ui/text';
import { toIsoDate, fromIsoDate, longDate, monthName } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

const capitalized = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const WEEK = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

type Props = {
  /** Fecha elegida, en formato YYYY-MM-DD. */
  value: string;
  onSelect: (iso: string) => void;
};

/** Calendario mensual simple (semana desde el lunes), igual en web, Android e iPhone y sin dependencias. */
export function Calendar({ value, onSelect }: Props) {
  const selectedDate = fromIsoDate(value);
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
          accessibilityLabel="Mes anterior"
          onPress={() => shiftMonth(-1)}
          hitSlop={12}
        >
          <Text className="px-2 text-xl">‹</Text>
        </Pressable>
        <Text className="font-semibold">
          {capitalized(monthName(month))} de {year}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          onPress={() => shiftMonth(1)}
          hitSlop={12}
        >
          <Text className="px-2 text-xl">›</Text>
        </Pressable>
      </View>

      <View className="mt-2 flex-row">
        {WEEK.map((d) => (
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
                accessibilityState={{ selected: active }}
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
