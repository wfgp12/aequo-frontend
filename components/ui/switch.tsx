import { Pressable, useLocked } from '@/components/ui/lock';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  /** El nombre con que lo anuncia el lector de pantalla, junto con su estado. */
  accessibilityLabel: string;
};

/**
 * Interruptor propio, igual en la web, Android y iOS (el nativo cambia de aspecto en cada una). Se anuncia como
 * interruptor con su estado; el área de toque es de 44 px aunque el dibujo sea más pequeño.
 */
export function Switch({ value, onValueChange, disabled, accessibilityLabel }: Props) {
  const locked = useLocked();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: locked || !!disabled }}
      aria-checked={value}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      className="min-h-11 min-w-12 items-center justify-center"
    >
      <View
        className={cn(
          'h-7 w-12 justify-center rounded-full px-0.5',
          value ? 'items-end bg-foreground' : 'items-start bg-muted-foreground',
          disabled && 'opacity-50',
        )}
      >
        <View className="size-6 rounded-full bg-background" />
      </View>
    </Pressable>
  );
}
