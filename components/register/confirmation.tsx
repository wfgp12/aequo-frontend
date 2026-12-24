import { t } from '@/lib/domain/texts';
import { SuccessCheck } from '@/components/common/success-check';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { ReactNode } from 'react';
import { View } from 'react-native';

type Props = {
  /** Lo que se registró, en una frase. */
  message: string;
  /** Una frase más que explica qué significa lo registrado. */
  note?: string;
  /** Más líneas bajo el mensaje (por ejemplo, lo pagado frente a lo estimado). */
  children?: ReactNode;
  /** Con él, se ofrece empezar otro registro igual de tipo. */
  onAgain?: () => void;
  onClose: () => void;
};

/** "¡Listo!" al terminar un registro (movimiento, compra con tarjeta o avance). */
export function Confirmation({ message, note, children, onAgain, onClose }: Props) {
  return (
    <View className="flex-1">
      <View className="flex-1 items-center justify-center gap-3">
        <SuccessCheck />
        <Text className="text-2xl font-semibold">{t('allSet')}</Text>
        <Text variant="muted" className="text-center">
          {message}
        </Text>
        {note ? (
          <Text variant="muted" className="text-center">
            {note}
          </Text>
        ) : null}
        {children}
      </View>
      <View className="mt-6 gap-3">
        <Button className="h-[50px] w-full" onPress={onClose}>
          <Text className="font-semibold">{t('done')}</Text>
        </Button>
        {onAgain ? (
          <Button variant="outline" className="h-[50px] w-full" onPress={onAgain}>
            <Text className="font-semibold">{t('registerAnother')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}
