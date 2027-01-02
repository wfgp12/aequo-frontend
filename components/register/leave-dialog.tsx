import { FeedbackModal } from '@/components/common/feedback';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { Pressable, View } from 'react-native';

type Props = {
  onKeep: () => void;
  onLeave: () => void;
  title?: string;
  confirmLabel?: string;
};

/**
 * Confirmación antes de borrar lo escrito (al cancelar o al empezar de nuevo). Lo seguro es lo principal: tocar fuera
 * o el atrás de Android es seguir registrando.
 */
export function LeaveDialog({
  onKeep,
  onLeave,
  title = t('leaveQuestion'),
  confirmLabel = t('leave'),
}: Props) {
  return (
    <FeedbackModal onRequestClose={onKeep}>
      <View className="flex-1 items-center justify-center px-6">
        <Pressable
          accessible={false}
          tabIndex={-1}
          testID="dialog-backdrop"
          onPress={onKeep}
          className="absolute inset-0 bg-black/50"
        />
        <View
          accessibilityViewIsModal
          className="w-full max-w-[312px] rounded-2xl bg-card p-5"
          accessibilityLabel={title}
        >
          <Text className="text-lg font-semibold">{title}</Text>
          <Text variant="muted" className="mt-2">
            {t('leaveDetail')}
          </Text>
          <View className="mt-4 gap-3">
            <Button className="h-11" onPress={onKeep}>
              <Text>{t('keepRegistering')}</Text>
            </Button>
            <Button variant="outline" className="h-11" onPress={onLeave}>
              <Text>{confirmLabel}</Text>
            </Button>
          </View>
        </View>
      </View>
    </FeedbackModal>
  );
}
