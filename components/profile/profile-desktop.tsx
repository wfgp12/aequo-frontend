import { t } from '@/lib/domain/texts';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import { ProfilePhoto } from '@/components/profile/profile-photo';
import type { ProfileViewProps } from '@/components/profile/profile-view';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { User } from '@/lib/api/auth';
import { capitalizedMonthName } from '@/lib/utils/dates';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[140px] flex-1 gap-1 rounded-lg border border-border bg-card px-3 py-2">
      <Text variant="muted" className="text-xs">
        {label}
      </Text>
      <Text className="font-semibold">{value}</Text>
    </View>
  );
}

/** "Septiembre 2026" a partir de la fecha de alta; el mes se toma en la zona del dispositivo. */
function sinceLabel(memberSince: string) {
  const date = new Date(memberSince);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${capitalizedMonthName(`${year}-${month}`)} ${year}`;
}

/** Las fichas de la cuenta. Las dos últimas solo salen si el backend entrega la fecha de alta y la cantidad de movimientos. */
function Tiles({ user, testSession }: { user: User; testSession?: boolean }) {
  const since = user.memberSince ? sinceLabel(user.memberSince) : null;
  const count = user.transactionCount;
  const stats = since !== null && count !== undefined;

  return (
    <View className="flex-row flex-wrap gap-3">
      <Tile label={t('signInMethod')} value={testSession ? t('testSession') : 'Google'} />
      {stats ? <Tile label={t('memberSince')} value={since} /> : null}
      {stats ? <Tile label={t('transactionsRecorded')} value={String(count)} /> : null}
    </View>
  );
}

function AccountPanel({ user, testSession }: { user: User; testSession?: boolean }) {
  return (
    <>
      <View className="flex-row items-center gap-4">
        <ProfilePhoto user={user} />
        <View className="flex-1 gap-1">
          <Text variant="large">{user.name}</Text>
          <Text variant="muted">{user.email}</Text>
        </View>
      </View>
      <Tiles user={user} testSession={testSession} />
      {testSession ? null : (
        <Text variant="muted" className="text-xs">
          {t('googleAccountNote')}
        </Text>
      )}
    </>
  );
}

type SideProps = Pick<ProfileViewProps, 'onSignOut' | 'onDelete' | 'testSession'>;

/** A la derecha: la puerta a la seguridad social (su formulario ya existe en su pantalla) y la zona de peligro. */
function SidePanels({ onSignOut, onDelete, testSession }: SideProps) {
  const router = useRouter();

  return (
    <>
      <View className="gap-2 rounded-xl border border-border bg-card p-4">
        <Text className="font-semibold">{t('socialSecurity')}</Text>
        <Text variant="muted">{t('contributionsIntro')}</Text>
        <Button variant="outline" onPress={() => router.push('/contributions')}>
          <Text className="font-semibold">{t('setUp')}</Text>
        </Button>
      </View>

      {/* El usuario de prueba lo comparte el desarrollo: ni se cierra su sesión ni se elimina */}
      {testSession ? null : (
        <View className="gap-2 rounded-xl border border-destructive bg-card p-4">
          <Text className="font-semibold">{t('dangerZone')}</Text>
          <Text variant="muted">{t('dangerZoneNote')}</Text>
          <Button variant="outline" onPress={onSignOut}>
            <Text className="font-semibold">{t('signOut')}</Text>
          </Button>
          <Button variant="destructive" onPress={onDelete}>
            <Text className="font-semibold">{t('deleteMyAccount')}</Text>
          </Button>
        </View>
      )}
    </>
  );
}

/** El perfil en escritorio (Figma 140:424): la cuenta a la izquierda; seguridad social y zona de peligro a la derecha. */
export function ProfileDesktop({
  user,
  loading,
  error,
  onRetry,
  onSignOut,
  onDelete,
  dialog,
  testSession,
}: ProfileViewProps) {
  const failure = error ? { message: error, retry: true } : null;

  return (
    <ScreenFrame
      title={t('profile')}
      wide
      aside={
        user ? (
          <SidePanels onSignOut={onSignOut} onDelete={onDelete} testSession={testSession} />
        ) : undefined
      }
    >
      <ListState
        loadingLabel={t('loadingProfile')}
        loading={loading}
        failure={failure}
        onRetry={onRetry}
      >
        {user ? <AccountPanel user={user} testSession={testSession} /> : null}
      </ListState>
      {dialog}
    </ScreenFrame>
  );
}
