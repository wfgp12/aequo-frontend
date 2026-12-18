import { Text } from '@/components/ui/text';
import { View } from 'react-native';

/** Una nota fija sobre fondo suave: un título pequeño ("Qué son") y debajo lo que explica. */
export function NoteBox({ title, children }: { title: string; children: string }) {
  return (
    <View className="mt-4 gap-1 rounded-xl bg-muted p-4">
      <Text variant="muted" className="text-xs font-semibold">
        {title}
      </Text>
      <Text className="font-semibold">{children}</Text>
    </View>
  );
}
