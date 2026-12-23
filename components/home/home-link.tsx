import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils/utils';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

type Href = '/cards' | '/loans' | '/savings-goal' | '/reports' | '/transactions';

/** Un acceso del Inicio a otra pantalla: se anuncia como enlace y su nombre dice a dónde va. */
export function HomeLink({
  label,
  name,
  href,
  className,
}: {
  label: string;
  /** Nombre para el lector de pantalla, si es más claro que el texto visible. */
  name?: string;
  href: Href;
  className?: string;
}) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={name ?? label}
      onPress={() => router.push(href)}
      className={cn('min-h-11 justify-center', className)}
    >
      <Text className="font-semibold">{label}</Text>
    </Pressable>
  );
}
