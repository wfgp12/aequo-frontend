import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import type { User } from '@/lib/api/auth';
import { Image, View } from 'react-native';

/** La foto de la cuenta de Google o, si no hay, la inicial del nombre. */
export function ProfilePhoto({ user }: { user: User }) {
  if (user.photoUrl) {
    return (
      <Image
        source={{ uri: user.photoUrl }}
        accessibilityLabel={t('profilePhoto')}
        className="size-[72px] rounded-full bg-muted"
      />
    );
  }
  return (
    <View className="size-[72px] items-center justify-center rounded-full bg-muted">
      <Text className="text-2xl font-semibold">{user.name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}
