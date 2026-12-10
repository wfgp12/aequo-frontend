import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { View } from 'react-native';

type Props = {
  type: 'INCOME' | 'EXPENSE';
  /** Monto en pesos, solo dígitos. */
  value: string;
  onChange: (digits: string) => void;
  onNext: () => void;
  /** Otra pregunta en lugar de la del tipo ("¿Cuánto dinero necesitas?" en el avance en efectivo). */
  question?: string;
};

/** Paso 1: "¿Cuánto gastaste?" con el monto grande y el teclado numérico del sistema. */
export function AmountStep({ type, value, onChange, onNext, question }: Props) {
  return (
    <View className="flex-1">
      <View className="flex-1 items-center justify-center">
        <Text className="text-lg font-semibold">
          {question ?? (type === 'EXPENSE' ? t('howMuchSpent') : t('howMuchReceived'))}
        </Text>
        <AmountField
          value={value}
          onChange={onChange}
          autoFocus
          className="mt-4 w-full text-center text-4xl font-bold"
        />
        <Text variant="muted" className="mt-2 text-xs">
          {t('colombianPesos')}
        </Text>
      </View>
      <Button className="h-[50px] w-full" disabled={Number(value) <= 0} onPress={onNext}>
        <Text className="font-semibold">{t('next')}</Text>
      </Button>
    </View>
  );
}
