import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isApiStatus, isResourceGone } from '@/lib/domain/errors';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

type Props = {
  /** "¿Eliminar esta tarjeta?" */
  title: string;
  detail: string;
  deleteItem: () => Promise<void>;
  /** Mensaje para un fallo del backend o de la red (el 401 y el "ya no existe" no llegan aquí). */
  errorMessage: (e: unknown) => string;
  /** El texto del botón que confirma; por defecto "Eliminar". */
  confirmText?: string;
  /** Con true, el gesto "atrás" no cierra el diálogo mientras la acción sigue en curso. */
  lockWhileDeleting?: boolean;
  onCancel: () => void;
  /** Ya no existe (se eliminó ahora o ya estaba eliminado). */
  onDeleted: () => void;
};

/** Diálogo de confirmación de eliminar: el borrado es permanente, así que siempre se confirma. */
export function DeleteDialog({
  title,
  detail,
  deleteItem,
  errorMessage,
  confirmText = t('remove'),
  lockWhileDeleting = false,
  onCancel,
  onDeleted,
}: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);

  async function confirm() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setDeleting(true);
    try {
      await deleteItem();
      onDeleted();
    } catch (e) {
      // Un 404 significa que ya estaba eliminado: lo que el usuario quería ya se cumplió
      if (isResourceGone(e)) onDeleted();
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      else if (!isApiStatus(e, 401)) setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setDeleting(false);
    }
  }

  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!(lockWhileDeleting && deleting)) onCancel();
      }}
    >
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <View
          accessibilityViewIsModal
          className="w-full max-w-[312px] rounded-2xl bg-card p-5"
          accessibilityLabel={title}
        >
          <Text className="text-lg font-semibold">{title}</Text>
          <Text variant="muted" className="mt-2">
            {detail}
          </Text>

          <View className="mt-4 flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={onCancel} disabled={deleting}>
              <Text>{t('cancel')}</Text>
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onPress={() => {
                void confirm();
              }}
              disabled={deleting}
            >
              {deleting ? <ActivityIndicator /> : <Text>{confirmText}</Text>}
            </Button>
          </View>

          {error ? (
            <Text variant="muted" role="alert" className="mt-3 text-xs text-destructive">
              {error}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
