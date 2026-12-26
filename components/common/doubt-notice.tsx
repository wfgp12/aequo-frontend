import { ReviewLink } from '@/components/common/review-link';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/** Cierra el formulario y va a Movimientos; `replace` la monta de nuevo, así pide los datos al servidor. */
export function SeeTransactions({ onClose }: { onClose?: () => void }) {
  const router = useRouter();
  return (
    <ReviewLink
      label={t('seeTransactions')}
      onFollow={() => {
        onClose?.();
        router.replace('/transactions');
      }}
    />
  );
}

type Props = {
  show: boolean;
  text: string;
  /** Lo guardado sería un movimiento: lleva «Ver Movimientos». */
  review?: boolean;
  /** Cómo se cierra la hoja al ir a revisar (una pantalla entera se cierra sola al navegar). */
  onClose?: () => void;
};

/** El aviso de que lo enviado puede estar ya guardado. */
export function DoubtNotice({ show, text, review, onClose }: Props) {
  if (!show) return null;
  return (
    <View className="mt-4 gap-2 rounded-xl bg-muted p-3">
      <Text role="alert" className="text-sm font-semibold">
        {text}
      </Text>
      {review ? <SeeTransactions onClose={onClose} /> : null}
    </View>
  );
}
