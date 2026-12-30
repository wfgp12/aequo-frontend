import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Keyboard, Pressable, View } from 'react-native';

type Props = {
  type: 'INCOME' | 'EXPENSE';
  /** Monto en pesos; vacío si no hay nada escrito. */
  value: string;
  onChange: (value: string) => void;
  onNext: () => void;
  /** Otra pregunta en lugar de la del tipo ("¿Cuánto dinero necesitas?" en el avance en efectivo). */
  question?: string;
};

/** Paso 1: "¿Cuánto gastaste?" con el monto grande y el teclado numérico del sistema. */
export function AmountStep({ type, value, onChange, onNext, question }: Props) {
  return (
    <View className="flex-1">
      {/* El teclado numérico de iOS no tiene tecla para cerrarlo: tocar fuera del monto lo cierra */}
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        className="flex-1 items-center justify-center"
      >
        <Text className="text-lg font-semibold">
          {question ?? (type === 'EXPENSE' ? t('howMuchSpent') : t('howMuchReceived'))}
        </Text>
        <AmountField
          value={value}
          onChange={onChange}
          autoFocus
          // Tamaño sin altura de línea: con ella iOS descuadra el siguiente campo
          className="mt-4 w-full text-center text-[36px] font-bold"
        />
        <Text variant="muted" className="mt-2 text-xs">
          {t('colombianPesos')}
        </Text>
      </Pressable>
      <Button className="h-[50px] w-full" disabled={Number(value) <= 0} onPress={onNext}>
        <Text className="font-semibold">{t('next')}</Text>
      </Button>
    </View>
  );
}
