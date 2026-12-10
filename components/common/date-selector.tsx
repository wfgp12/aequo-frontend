import { t } from '@/lib/domain/texts';
import { Calendar } from '@/components/common/calendar';
import { PillSelector } from '@/components/common/pill-selector';
import { Text } from '@/components/ui/text';
import { yesterday, longDate, today } from '@/lib/utils/dates';
import { useState } from 'react';
import { View } from 'react-native';

type Mode = 'today' | 'yesterday' | 'other';

const OPTIONS: { value: Mode; label: string }[] = [
  { value: 'today', label: t('today') },
  { value: 'yesterday', label: t('yesterday') },
  { value: 'other', label: t('otherDate') },
];

type Props = {
  /** Fecha elegida, en formato YYYY-MM-DD. */
  date: string;
  onChange: (iso: string) => void;
};

function initialMode(date: string): Mode {
  if (date === today()) return 'today';
  if (date === yesterday()) return 'yesterday';
  return 'other';
}

/** Hoy, ayer u otra fecha con calendario, con la fecha elegida en letras debajo. */
export function DateSelector({ date, onChange }: Props) {
  const [mode, setMode] = useState<Mode>(() => initialMode(date));

  function select(next: Mode) {
    setMode(next);
    if (next === 'today') onChange(today());
    if (next === 'yesterday') onChange(yesterday());
  }

  return (
    <View>
      <PillSelector options={OPTIONS} value={mode} onSelect={select} />
      <Text variant="muted" className="mt-3 text-xs">
        {longDate(date)}
      </Text>
      {mode === 'other' ? (
        <View className="mt-3">
          <Calendar value={date} onSelect={onChange} />
        </View>
      ) : null}
    </View>
  );
}
