import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useSession } from '@/lib/session/session';
import { View } from 'react-native';

// Inicio mínimo: solo el saludo. El dashboard (indicadores, selector de mes, deuda pendiente) es el paquete 3.3.5.
export default function Home() {
  const { session } = useSession();

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <Text variant="h3">{t('greeting')(session?.user.name)}</Text>
    </View>
  );
}
