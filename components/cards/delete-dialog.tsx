import { FeedbackModal, useFeedback, useInsideModal } from '@/components/common/feedback';
import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isResourceGone, type Verb } from '@/lib/domain/errors';
import { useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

type Props = {
  /** "¿Eliminar esta tarjeta?" */
  title: string;
  detail: string;
  deleteItem: () => Promise<unknown>;
  /** Mensaje para un fallo del backend o de la red (el "ya no existe" no llega aquí). */
  errorMessage: (e: unknown) => string;
  /** Con qué empieza el título de la ventana si falla. */
  verb?: Verb;
  /** El aviso breve: "Tarjeta eliminada". */
  doneText: string;
  /** El texto del botón que confirma; por defecto "Eliminar". */
  confirmText?: string;
  /** Se cierra sin eliminar: al cancelar o al cerrar la ventana de fallo. */
  onCancel: () => void;
  /** Ya no existe (se eliminó ahora o ya estaba eliminado). */
  onDeleted: () => void;
};

/**
 * Diálogo de confirmación de eliminar: el borrado es permanente, así que siempre se confirma. Si falla, la pregunta deja
 * su lugar a la ventana de fallo; el diálogo sigue montado para poder reintentar sin volver a preguntar.
 */
export function DeleteDialog({
  title,
  detail,
  deleteItem,
  errorMessage,
  verb = 'remove',
  doneText,
  confirmText = t('remove'),
  onCancel,
  onDeleted,
}: Props) {
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<'failed' | 'done' | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);
  const insideSheet = useInsideModal();
  const { toast, fail } = useFeedback(confirm);

  function finish() {
    setResult('done');
    toast(doneText);
    onDeleted();
  }

  async function confirm() {
    if (inFlight.current) return;
    inFlight.current = true;
    setDeleting(true);
    try {
      await deleteItem();
      finish();
    } catch (e) {
      // Un 404 significa que ya estaba eliminado: lo que el usuario quería ya se cumplió
      if (isResourceGone(e)) finish();
      else if (fail(e, errorMessage(e), verb, { onClose: onCancel })) setResult('failed');
    } finally {
      inFlight.current = false;
      setDeleting(false);
    }
  }

  // Sobre una hoja, la ventana de fallo va en la de la hoja; sin ella, en la de este diálogo
  if (result === 'done' || (result && insideSheet)) return null;

  return (
    <FeedbackModal
      onRequestClose={() => {
        if (!deleting) onCancel();
      }}
    >
      {result ? null : (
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
              <Button
                variant="outline"
                className="min-h-11 flex-1"
                onPress={onCancel}
                disabled={deleting}
              >
                <Text>{t('cancel')}</Text>
              </Button>
              <Button
                variant="destructive"
                className="min-h-11 flex-1"
                onPress={() => {
                  void confirm();
                }}
                disabled={deleting}
              >
                {deleting ? <ActivityIndicator /> : <Text>{confirmText}</Text>}
              </Button>
            </View>
          </View>
        </View>
      )}
    </FeedbackModal>
  );
}
