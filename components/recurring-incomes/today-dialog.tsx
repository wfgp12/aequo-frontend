import { t } from '@/lib/domain/texts';
import { FeedbackModal } from '@/components/common/feedback';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { View } from 'react-native';

type Props = {
  /** Qué dice según se crea o se reactiva el ingreso. */
  detail: string;
  onBack: () => void;
  onConfirm: () => void;
};

/** La pregunta sola, para ponerla dentro de una ventana que ya está abierta. */
export function TodayQuestion({ detail, onBack, onConfirm }: Props) {
  return (
    <View
      accessibilityViewIsModal
      accessibilityLabel={t('todayIsTheDay')}
      className="w-full max-w-[312px] rounded-2xl bg-card p-5"
    >
      <Text className="text-lg font-semibold">{t('todayIsTheDay')}</Text>
      <Text variant="muted" className="mt-2">
        {detail}
      </Text>
      <View className="mt-4 flex-row gap-3">
        <Button variant="outline" className="min-h-11 flex-1" onPress={onBack}>
          <Text>{t('goBack')}</Text>
        </Button>
        <Button className="min-h-11 flex-1" onPress={onConfirm}>
          <Text>{t('saveAnyway')}</Text>
        </Button>
      </View>
    </View>
  );
}

/** "Hoy es el día de este ingreso": se avisa antes de enviar, porque si ya lo anotó a mano quedaría dos veces. */
export function TodayDialog(props: Props) {
  return (
    <FeedbackModal onRequestClose={props.onBack}>
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <TodayQuestion {...props} />
      </View>
    </FeedbackModal>
  );
}
