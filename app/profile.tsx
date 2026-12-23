import { t } from '@/lib/domain/texts';
import { DeleteAccountDialog } from '@/components/profile/delete-account-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/lib/api/client';
import type { User } from '@/lib/api/auth';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { changeErrorMessage, failureMessage } from '@/lib/domain/errors';
import { useSession } from '@/lib/session/session';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';

function Photo({ user }: { user: User }) {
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

// Wireframe "Perfil" de Figma. Quedan fuera por ahora "Miembro desde" y "Movimientos registrados" (el backend aún
// no los entrega), "Seguridad social" (otro módulo) y la zona de peligro (eliminar cuenta es el paquete 1.3.4).
export default function Profile() {
  const router = useRouter();
  const { signOut } = useSession();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Bandera síncrona: evita que dos toques seguidos confirmen la eliminación dos veces
  const deletionInProgress = useRef(false);

  useEffect(() => {
    let current = true;
    getProfile()
      .then((u) => {
        if (current) setUser(u);
      })
      .catch((e: unknown) => {
        // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
        if (current) setError(failureMessage(e, t('profileLoadFailed')));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [attempt]);

  function retry() {
    setError(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }

  function closeDialog() {
    setDialogOpen(false);
    setDeleteError(null);
  }

  async function confirmDelete() {
    if (deletionInProgress.current) return;
    deletionInProgress.current = true;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAccount();
      // Cuenta eliminada: el JWT ya no sirve, así que se borra la sesión local y la app vuelve al login
      await signOut();
    } catch (e) {
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (e instanceof ApiError && e.status === 401) return;
      setDeleteError(changeErrorMessage(e, t('deleteAccountFailed')));
      deletionInProgress.current = false;
      setDeleting(false);
    }
  }

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('goBack')}
          onPress={() => router.back()}
          className="min-h-11 min-w-11 items-center justify-center"
        >
          <Text className="text-2xl">‹</Text>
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
          <Button variant="outline" onPress={retry}>
            <Text>{t('retry')}</Text>
          </Button>
        </View>
      ) : (
        <View className="mt-8 w-full max-w-[360px] items-center self-center">
          <Photo user={user} />
          <Text variant="large" className="mt-4">
            {user.name}
          </Text>
          <Text variant="muted" className="mt-1">
            {user.email}
          </Text>

          <View className="mt-8 w-full rounded-xl border border-border bg-card px-4 py-3">
            <View className="flex-row items-center justify-between">
              <Text variant="muted">{t('signInMethod')}</Text>
              <Text className="font-semibold">Google</Text>
            </View>
          </View>
          <Text variant="muted" className="mt-3 w-full text-xs">
            {t('googleAccountNote')}
          </Text>

          <Button
            variant="outline"
            className="mt-10 h-[50px] w-full"
            onPress={() => {
              void signOut();
            }}
          >
            <Text className="font-semibold">{t('signOut')}</Text>
          </Button>

          <View className="mt-12 w-full">
            <Text className="text-xs font-semibold">{t('dangerZone')}</Text>
            <Text variant="muted" className="mt-1 text-xs">
              {t('dangerZoneNote')}
            </Text>
            <Button
              variant="outline"
              className="mt-3 h-[50px] w-full"
              onPress={() => setDialogOpen(true)}
            >
              <Text className="font-semibold">{t('deleteMyAccount')}</Text>
            </Button>
          </View>
        </View>
      )}

      {dialogOpen ? (
        <DeleteAccountDialog
          deleting={deleting}
          error={deleteError}
          onCancel={closeDialog}
          onConfirm={() => {
            void confirmDelete();
          }}
        />
      ) : null}
    </View>
  );
}
