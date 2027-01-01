import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { formatCents } from '@/lib/utils/money';
import { Keyboard, Pressable, View } from 'react-native';

type Props = {
  type: 'INCOME' | 'EXPENSE';
  /** Monto en pesos; vacío si no hay nada escrito. */
  value: string;
  onChange: (value: string) => void;
  onNext: () => void;
  /** Otra pregunta en lugar de la del tipo ("¿Cuánto dinero necesitas?" en el avance en efectivo). */
  question?: string;
  /** Con él, se ofrece «Atrás». */
  onBack?: () => void;
};

/** Paso 1: "¿Cuánto gastaste?" con el monto grande y el teclado numérico del sistema. */
export function AmountStep({ type, value, onChange, onNext, question, onBack }: Props) {
  // A 36 px caben 15 caracteres en una pantalla de 320 px; con más, la letra baja en proporción (mínimo 27, con 20)
  const length = `$ ${formatCents(Number(value))}`.length;
  const fontSize = Math.min(36, Math.floor((36 * 15) / length));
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
        <View className="mt-4 w-full">
          <AmountField
            value={value}
            onChange={onChange}
            autoFocus
            // Tamaño sin altura de línea: con ella iOS descuadra el siguiente campo
            className="w-full text-center font-bold"
            style={{ fontSize }}
          />
        </View>
        <Text variant="muted" className="mt-2 text-xs">
          {t('colombianPesos')}
        </Text>
      </Pressable>
      <View className="flex-row gap-3">
        {onBack ? (
          <Button variant="outline" className="h-[50px] flex-1" onPress={onBack}>
            <Text className="font-semibold">{t('back')}</Text>
          </Button>
        ) : null}
        <Button className="h-[50px] flex-1" disabled={Number(value) <= 0} onPress={onNext}>
          <Text className="font-semibold">{t('next')}</Text>
        </Button>
      </View>
    </View>
  );
}
