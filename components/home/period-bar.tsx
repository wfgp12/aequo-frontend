import { ModeTabs, type PeriodMode } from '@/components/common/mode-tabs';
import { MonthStepper } from '@/components/common/month-stepper';
import { Text } from '@/components/ui/text';
import { RANGE_OPTIONS, type RangeMonths } from '@/lib/domain/home';
import { t } from '@/lib/domain/texts';
import { cn } from '@/lib/utils/utils';
import { Pressable, View } from 'react-native';

type Props = {
  mode: PeriodMode;
  onModeChange: (mode: PeriodMode) => void;
  month: string;
  onMonthChange: (month: string) => void;
  months: RangeMonths;
  onMonthsChange: (months: RangeMonths) => void;
  /** El texto del rango elegido («Julio – Septiembre 2026»). */
  rangeLabel: string;
  desktop: boolean;
};

/** Las pestañas Mes | Rango y, según la elegida, el selector de mes o las opciones de 3, 6 y 12 meses. */
export function PeriodBar({
  mode,
  onModeChange,
  month,
  onMonthChange,
  months,
  onMonthsChange,
  rangeLabel,
  desktop,
}: Props) {
  return (
    <View className={cn('gap-3', desktop && 'flex-row items-center justify-between')}>
      <ModeTabs mode={mode} onChange={onModeChange} className={desktop ? 'w-64' : undefined} />
      {mode === 'month' ? (
        <View className={desktop ? 'w-72' : undefined}>
          <MonthStepper month={month} onChange={onMonthChange} />
        </View>
      ) : (
        <View className={cn('items-center gap-2', desktop && 'w-72')}>
          <View accessibilityRole="radiogroup" className="flex-row gap-2 self-stretch">
            {RANGE_OPTIONS.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={t('homeMonthsOption')(option)}
                accessibilityState={{ checked: months === option }}
                aria-checked={months === option}
                onPress={() => onMonthsChange(option)}
                className={cn(
                  'min-h-11 flex-1 items-center justify-center rounded-lg border border-input',
                  months === option && 'border-primary bg-primary',
                )}
              >
                <Text
                  className={cn('font-semibold', months === option && 'text-primary-foreground')}
                >
                  {t('homeMonthsOption')(option)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text className="text-lg font-semibold">{rangeLabel}</Text>
        </View>
      )}
    </View>
  );
}
