import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { paymentMethodOptions, type PaymentMethodOption } from '@/lib/domain/payment-methods';
import { Pressable, View } from 'react-native';

type Props = {
  type: TransactionType;
  /** La tarjeta de crédito avanza como cualquier otra opción: el flujo pide después la tarjeta y las cuotas. */
  onSelect: (method: PaymentMethodOption['value']) => void;
  onBack: () => void;
};

/** Paso 3: "¿Cómo pagaste?". La lista avanza al tocar una opción. */
export function PaymentMethodStep({ type, onSelect, onBack }: Props) {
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
            onPress={() => onSelect(o.value)}
            className="h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-3"
          >
            <View className="size-5 rounded-full bg-muted" />
            <Text>{o.label}</Text>
          </Pressable>
        ))}
      </View>
      <Button variant="outline" className="h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">{t('back')}</Text>
      </Button>
    </View>
  );
}
