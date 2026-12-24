import { t } from '@/lib/domain/texts';
import { DeleteAccountDialog } from '@/components/profile/delete-account-dialog';
import { ProfileDesktop } from '@/components/profile/profile-desktop';
import { ProfileMobile } from '@/components/profile/profile-mobile';
import { ApiError } from '@/lib/api/client';
import type { User } from '@/lib/api/auth';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { changeErrorMessage, failureMessage } from '@/lib/domain/errors';
import { isDesktop } from '@/lib/domain/navigation';
import { useSession } from '@/lib/session/session';
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';

// Wireframe "Perfil" de Figma. En escritorio (dos columnas) "Miembro desde" y "Movimientos registrados" salen solo
// cuando el backend los entrega (su issue #108); la seguridad social es otra pantalla y se abre desde su tarjeta.
export default function Profile() {
  const desktop = isDesktop(useWindowDimensions().width);
  const { session, signOut } = useSession();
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

  const ProfileView = desktop ? ProfileDesktop : ProfileMobile;

  return (
    <ProfileView
      user={user}
      testSession={session?.test}
      loading={loading}
      error={error}
      onRetry={retry}
      onSignOut={() => {
        void signOut();
      }}
      onDelete={() => setDialogOpen(true)}
      dialog={
        dialogOpen ? (
          <DeleteAccountDialog
            deleting={deleting}
            error={deleteError}
            onCancel={closeDialog}
            onConfirm={() => {
              void confirmDelete();
            }}
          />
        ) : null
      }
    />
  );
}
