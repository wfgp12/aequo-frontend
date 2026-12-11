import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: t('notFoundTitle') }} />
      <View className="flex-1 items-center justify-center gap-4 bg-background p-4">
        <Text>{t('notFoundMessage')}</Text>
        <Link href="/">
          <Text variant="muted">{t('backToHome')}</Text>
        </Link>
      </View>
    </>
  );
}
