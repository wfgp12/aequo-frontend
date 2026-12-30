import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { ProfilePhoto } from '@/components/profile/profile-photo';
import type { ProfileViewProps } from '@/components/profile/profile-view';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

/** El perfil en móvil: una columna con la cuenta, "Cerrar sesión" y la zona de peligro. */
export function ProfileMobile({
  user,
  loading,
  error,
  onRetry,
  onSignOut,
  onDelete,
  dialog,
  testSession,
}: ProfileViewProps) {
  const router = useRouter();

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('goBack')}
          onPress={() => router.back()}
          className="min-h-11 min-w-11 items-center justify-center"
        >
          <Icon name="back" />
        </Pressable>
        <Text variant="large">{t('profile')}</Text>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator accessibilityLabel={t('loadingProfile')} />
        </View>
      ) : error || !user ? (
        <View className="flex-1 items-center justify-center gap-4">
          <Text variant="muted" role="alert" className="text-center">
            {error}
          </Text>
          <Button variant="outline" onPress={onRetry}>
            <Text>{t('retry')}</Text>
          </Button>
        </View>
      ) : (
        <View className="mt-8 w-full max-w-[360px] items-center self-center">
          <ProfilePhoto user={user} />
          <Text variant="large" className="mt-4">
            {user.name}
          </Text>
          <Text variant="muted" className="mt-1">
            {user.email}
          </Text>

          <View className="mt-8 w-full rounded-xl border border-border bg-card px-4 py-3">
            <View className="flex-row items-center justify-between">
              <Text variant="muted">{t('signInMethod')}</Text>
              <Text className="font-semibold">{testSession ? t('testSession') : 'Google'}</Text>
            </View>
          </View>
          {testSession ? null : (
            <Text variant="muted" className="mt-3 w-full text-xs">
              {t('googleAccountNote')}
            </Text>
          )}

          {testSession ? null : (
            <Button variant="outline" className="mt-10 h-[50px] w-full" onPress={onSignOut}>
              <Text className="font-semibold">{t('signOut')}</Text>
            </Button>
          )}

          {/* El usuario de prueba lo comparte el desarrollo: ni se cierra su sesión ni se elimina */}
          {testSession ? null : (
            <View className="mt-12 w-full">
              <Text className="text-xs font-semibold">{t('dangerZone')}</Text>
              <Text variant="muted" className="mt-1 text-xs">
                {t('dangerZoneNote')}
              </Text>
              <Button variant="outline" className="mt-3 h-[50px] w-full" onPress={onDelete}>
                <Text className="font-semibold">{t('deleteMyAccount')}</Text>
              </Button>
            </View>
          )}
        </View>
      )}

      {dialog}
    </View>
  );
}
