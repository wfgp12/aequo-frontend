import { pressedState } from '@/lib/utils/a11y';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { paymentMethodOptions, type PaymentMethodOption } from '@/lib/domain/payment-methods';
import { cn } from '@/lib/utils/utils';
import { Pressable, View } from 'react-native';

type Method = PaymentMethodOption['value'];

type Props<M extends Method> = {
  question: string;
  options: { value: M; label: string }[];
  /** El ya elegido, si se vuelve a este paso. */
  selected?: M | null;
  onSelect: (method: M) => void;
  onBack: () => void;
};

/**
 * Paso 3 de un ingreso o un egreso. La tarjeta de crédito avanza como cualquier otra opción: el flujo pide después la
 * tarjeta y las cuotas.
 */
export function PaymentMethodStep({
  type,
  ...props
}: { type: TransactionType } & Omit<Props<Method>, 'question' | 'options'>) {
  return (
    <MethodStep
      question={t(type === 'EXPENSE' ? 'howDidYouPay' : 'howDidYouReceive')}
      options={paymentMethodOptions(type)}
      {...props}
    />
  );
}

/** Paso 3: "¿Cómo pagaste?". La lista avanza al tocar una opción. */
export function MethodStep<M extends Method>({
  question,
  options,
  selected,
  onSelect,
  onBack,
}: Props<M>) {
  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{question}</Text>
      <View className="mt-3 flex-1 gap-2">
        {options.map((o) => (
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
