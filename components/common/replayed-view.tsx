import { Icon } from '@/components/ui/icon';
import { Button } from '@/components/ui/button';
import { Pressable } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useRef, type ReactNode } from 'react';
import { View } from 'react-native';

type Props = {
  onClose: () => void;
  /** Con él, se ofrece empezar otro registro del mismo tipo. */
  onAgain?: () => void;
  /** El enlace para ir a ver lo guardado, donde se habría creado un movimiento o una compra. */
  review?: ReactNode;
  /** En una pantalla entera no hay marco que ponga cómo salir: lleva su «✕». */
  cross?: boolean;
};

/**
 * El backend contestó que eso ya estaba guardado: se dice en lugar de «¡Listo!», sin marca de éxito ni cifras. Dos
 * toques seguidos cierran una sola vez.
 */
export function ReplayedView({ onClose, onAgain, review, cross }: Props) {
  const closed = useRef(false);

  function close() {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }

  return (
    <View className="flex-1">
      {cross ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={close}
          className="min-h-11 min-w-11 justify-center self-start"
        >
          <Icon name="close" size={20} />
        </Pressable>
      ) : null}
      <View className="flex-1 items-center justify-center gap-3 py-6">
        <Text role="alert" className="text-center text-xl font-semibold">
          {t('alreadySaved')}
        </Text>
        <Text role="alert" variant="muted" className="text-center">
          {t('alreadySavedHint')}
        </Text>
        {review ? <View>{review}</View> : null}
      </View>
      <Button className="mt-6 h-[50px] w-full" onPress={close}>
        <Text className="font-semibold">{t('done')}</Text>
      </Button>
      {onAgain ? (
        <Button variant="outline" className="mt-3 h-[50px] w-full" onPress={onAgain}>
          <Text className="font-semibold">{t('registerAnother')}</Text>
        </Button>
      ) : null}
    </View>
  );
}
