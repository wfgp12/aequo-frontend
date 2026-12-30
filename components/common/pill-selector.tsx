import { pressedState } from '@/lib/utils/a11y';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  /** La opción elegida; null mientras no hay ninguna. */
  value: T | null;
  onSelect: (value: T) => void;
};

/** Opciones en una fila de botones redondeados; la elegida se anuncia como seleccionada. */
export function PillSelector<T extends string>({ options, value, onSelect }: Props<T>) {
  return (
    <View className="flex-row gap-2">
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          {...pressedState(value === option.value)}
          onPress={() => onSelect(option.value)}
          className={cn(
            'min-h-11 flex-1 items-center justify-center rounded-full border border-border',
            value === option.value && 'border-foreground bg-foreground',
          )}
        >
          <Text className={cn('text-sm', value === option.value && 'text-background')}>
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
