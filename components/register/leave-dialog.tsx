import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { Modal, Pressable, View } from 'react-native';

/** «¿Salir sin guardar?». Lo seguro es lo principal: tocar fuera o el atrás de Android es seguir registrando. */
export function LeaveDialog({ onKeep, onLeave }: { onKeep: () => void; onLeave: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onKeep}>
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
          accessibilityLabel={t('leaveQuestion')}
        >
          <Text className="text-lg font-semibold">{t('leaveQuestion')}</Text>
          <Text variant="muted" className="mt-2">
            {t('leaveDetail')}
          </Text>
          <View className="mt-4 gap-3">
            <Button className="h-11" onPress={onKeep}>
              <Text>{t('keepRegistering')}</Text>
            </Button>
            <Button variant="outline" className="h-11" onPress={onLeave}>
              <Text>{t('leave')}</Text>
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
