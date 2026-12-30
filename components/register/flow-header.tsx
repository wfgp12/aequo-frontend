import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

export const TOTAL_STEPS = 5;

type Props = { title: string; step: number; onClose: () => void; disabled?: boolean };

/** Encabezado del registro: ✕, título, "N de 5" y la barra de progreso de cinco tramos. */
export function FlowHeader({ title, step, onClose, disabled }: Props) {
  return (
    <View>
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={onClose}
          disabled={disabled}
          className={cn('min-h-11 min-w-11 justify-center', disabled && 'opacity-50')}
        >
          <Icon name="close" size={20} />
        </Pressable>
        <Text className="font-semibold">{title}</Text>
        <Text variant="muted" className="text-xs">
          {t('stepCount')(step, TOTAL_STEPS)}
        </Text>
      </View>
      <View
        className="mt-3 flex-row gap-1"
        accessibilityRole="progressbar"
        accessibilityLabel={t('stepLabel')(step, TOTAL_STEPS)}
        accessibilityValue={{ min: 0, max: TOTAL_STEPS, now: step }}
      >
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <View
            key={i}
            className={cn('h-[3px] flex-1 rounded-full', i < step ? 'bg-foreground' : 'bg-border')}
          />
        ))}
      </View>
    </View>
  );
}
