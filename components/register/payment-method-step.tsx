import { pressedState } from '@/lib/utils/a11y';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { paymentMethodOptions, type PaymentMethodOption } from '@/lib/domain/payment-methods';
import { cn } from '@/lib/utils/utils';
import { Pressable, View } from 'react-native';

type Props = {
  type: TransactionType;
  /** El ya elegido, si se vuelve a este paso. */
  selected?: PaymentMethodOption['value'] | null;
  /** La tarjeta de crédito avanza como cualquier otra opción: el flujo pide después la tarjeta y las cuotas. */
  onSelect: (method: PaymentMethodOption['value']) => void;
  onBack: () => void;
};

/** Paso 3: "¿Cómo pagaste?". La lista avanza al tocar una opción. */
export function PaymentMethodStep({ type, selected, onSelect, onBack }: Props) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">
        {type === 'EXPENSE' ? t('howDidYouPay') : t('howDidYouReceive')}
      </Text>
      <View className="mt-3 flex-1 gap-2">
        {paymentMethodOptions(type).map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            {...pressedState(o.value === selected)}
            onPress={() => onSelect(o.value)}
            className={cn(
              'h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-3',
              o.value === selected && 'border-foreground',
            )}
          >
            <View className="size-5 rounded-full bg-muted dark:bg-muted-foreground/25" />
            <Text className="flex-1">{o.label}</Text>
            {o.value === selected ? (
              <View testID="selected-mark">
                <Icon name="check" size={20} />
              </View>
            ) : null}
          </Pressable>
        ))}
      </View>
      <Button variant="outline" className="h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">{t('back')}</Text>
      </Button>
    </View>
  );
}
