import { Text } from '@/components/ui/text';
import type { SectionPath } from '@/lib/domain/navigation';
import { t } from '@/lib/domain/texts';
import { useShowBack } from '@/lib/hooks/use-show-back';
import { useRouter } from 'expo-router';
import { Pressable } from '@/components/ui/lock';

/** La flecha «Volver» de la cabecera, con un objetivo táctil de al menos 44 × 44 px; `section` es la ruta de la pantalla si la barra de navegación ya la enlaza. */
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
      className="min-h-11 min-w-11 items-center justify-center"
    >
      <Text className="text-2xl">‹</Text>
    </Pressable>
  );
}
