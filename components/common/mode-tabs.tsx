import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { cn } from '@/lib/utils/utils';
import { Pressable, View } from 'react-native';

export type PeriodMode = 'month' | 'range';

/** Las pestañas «Mes» | «Rango» que eligen cómo se ve el periodo (Reportes e Inicio). */
export function ModeTabs({
  mode,
  onChange,
  className,
}: {
  mode: PeriodMode;
  onChange: (mode: PeriodMode) => void;
  className?: string;
}) {
  return (
    <View accessibilityRole="tablist" className={cn('flex-row gap-2', className)}>
      {(['month', 'range'] as const).map((value) => (
        <Pressable
          key={value}
          accessibilityRole="tab"
          accessibilityLabel={value === 'month' ? t('month') : t('range')}
          accessibilityState={{ selected: mode === value }}
          aria-selected={mode === value}
          onPress={() => onChange(value)}
          className={cn(
            'min-h-11 flex-1 items-center justify-center rounded-lg border border-input',
            mode === value && 'border-primary bg-primary',
          )}
        >
          <Text className={cn('font-semibold', mode === value && 'text-primary-foreground')}>
            {value === 'month' ? t('month') : t('range')}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
