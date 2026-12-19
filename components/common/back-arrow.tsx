import { Text } from '@/components/ui/text';
import type { SectionPath } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useShowBack } from '@/lib/hooks/use-show-back';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

/** La flecha «Volver» de la cabecera; `section` es la ruta de la pantalla si la barra de navegación ya la enlaza. */
export function BackArrow({ section, disabled }: { section?: SectionPath; disabled?: boolean }) {
  const router = useRouter();
  const show = useShowBack(section);

  if (!show) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('goBack')}
      onPress={() => router.back()}
      disabled={disabled}
      hitSlop={12}
    >
      <Text className="text-2xl">‹</Text>
    </Pressable>
  );
}
