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
  /** Fecha elegida, en formato YYYY-MM-DD; vacía si todavía no hay ninguna (no se marca ninguna opción). */
  date: string;
  onChange: (iso: string) => void;
  /** Qué opción se tocó, después de `onChange` (para quien avanza con «Hoy» o «Ayer»). */
  onPick?: (mode: Mode) => void;
  /** El mes (YYYY-MM) con que abre el calendario cuando no hay fecha elegida. */
  initialMonth?: string;
  /** Un rótulo sobre la fecha en letras ("Fecha seleccionada"); sin él, la fecha va sola. */
  caption?: string;
  /** Mientras algo se guarda, tocar una opción no cambia nada. */
  disabled?: boolean;
};

function initialMode(date: string): Mode | null {
  if (date === '') return null;
  if (date === today()) return 'today';
  if (date === yesterday()) return 'yesterday';
  return 'other';
}

/** Hoy, ayer u otra fecha con calendario, con la fecha elegida en letras debajo. */
export function DateSelector({ date, onChange, onPick, initialMonth, caption, disabled }: Props) {
  const [mode, setMode] = useState<Mode | null>(() => initialMode(date));

  function select(next: Mode) {
    if (disabled) return;
    setMode(next);
    if (next === 'today') onChange(today());
    if (next === 'yesterday') onChange(yesterday());
    onPick?.(next);
  }

  return (
    <View>
      <PillSelector options={OPTIONS} value={mode} onSelect={select} />
      {date && caption ? (
        <Text variant="muted" className="mt-3 text-xs">
          {caption}
        </Text>
      ) : null}
      {date ? (
        <Text variant="muted" className={caption ? 'mt-1' : 'mt-3 text-xs'}>
          {longDate(date)}
        </Text>
      ) : null}
      {mode === 'other' ? (
        <View className="mt-3">
          <Calendar value={date} onSelect={onChange} initialMonth={initialMonth} />
        </View>
      ) : null}
    </View>
  );
}
