import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { Calendar } from '@/components/common/calendar';
import { Text } from '@/components/ui/text';
import { formatDdMmYyyy, today } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { useState } from 'react';
import { Pressable } from '@/components/ui/lock';
import { Platform, View } from 'react-native';

type Field = 'from' | 'to';

type Props = {
  /** Fechas en formato YYYY-MM-DD; vacío significa sin límite. */
  from: string;
  to: string;
  onChange: (field: Field, iso: string) => void;
};

/** Filtros "Desde" y "Hasta" de la lista de movimientos, cada uno con su calendario. */
export function DateFilters({ from, to, onChange }: Props) {
  const [open, setOpen] = useState<Field | null>(null);
  const values = { from, to };

  function toggle(field: Field) {
    setOpen((current) => (current === field ? null : field));
  }

  return (
    <View>
      <View className="flex-row gap-3">
        {(['from', 'to'] as const).map((field) => (
          <View key={field} className="flex-1">
            <Text className="text-xs font-semibold">{t(field)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t(field)}: ${
                values[field] ? formatDdMmYyyy(values[field]) : t('noDate')
              }`}
              accessibilityState={{ expanded: open === field }}
              aria-expanded={open === field}
              onPress={() => toggle(field)}
              className={cn(
                'mt-1 h-11 flex-row items-center justify-between rounded-lg border border-input bg-background px-3',
                open === field && 'border-foreground',
              )}
            >
              <Text
                // En Android e iOS el control se lee entero por su nombre; en la web, también su texto
                aria-hidden={Platform.OS === 'web' && !values[field]}
                className={cn('text-sm', !values[field] && 'text-muted-foreground')}
              >
                {values[field] ? formatDdMmYyyy(values[field]) : t('emptyDate')}
              </Text>
              <Icon name="calendar" size={16} tone="muted" />
            </Pressable>
          </View>
        ))}
      </View>

      {open ? (
        <View className="mt-3 gap-2">
          <Calendar
            value={values[open] || today()}
            onSelect={(iso) => {
              onChange(open, iso);
              setOpen(null);
            }}
          />
          {values[open] ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onChange(open, '');
                setOpen(null);
              }}
              className="min-h-11 justify-center"
            >
              <Text variant="muted" className="text-center text-xs underline">
                {t('clearDate')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
