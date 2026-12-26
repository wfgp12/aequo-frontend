import { t } from '@/lib/domain/texts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deleteTransaction, type ListedTransaction } from '@/lib/api/transactions';
import { formatPesos } from '@/lib/utils/money';
import { isApiStatus, isResourceGone } from '@/lib/domain/errors';
import { dayAndShortMonth } from '@/lib/utils/dates';
import { deleteTransactionErrorMessage, transactionTitle } from '@/lib/domain/transactions';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

type Props = {
  item: ListedTransaction;
  onCancel: () => void;
  /** El movimiento ya no existe (se eliminó ahora o ya estaba eliminado). */
  onDeleted: () => void;
};

/** Diálogo "¿Eliminar este movimiento?" del wireframe de Figma: el borrado es permanente, así que siempre se confirma. */
export function DeleteTransactionDialog({ item, onCancel, onDeleted }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);

  async function deleteItem() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setDeleting(true);
    try {
      await deleteTransaction(item.id);
      onDeleted();
    } catch (e) {
      // Un 404 significa que ya estaba eliminado: el resultado que el usuario quería ya se cumplió
      if (isResourceGone(e)) onDeleted();
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      else if (!isApiStatus(e, 401)) setError(deleteTransactionErrorMessage(e));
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
        if (!deleting) onCancel();
      }}
    >
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <View
          accessibilityViewIsModal
          className="w-full max-w-[312px] rounded-2xl bg-card p-5"
          accessibilityLabel={t('deleteTransactionQuestion')}
        >
          <Text className="text-lg font-semibold">{t('deleteTransactionQuestion')}</Text>
          <Text variant="muted" className="mt-2">
            {t('deleteTransactionDetail')(
              transactionTitle(item),
              formatPesos(item.amount),
              dayAndShortMonth(item.date),
            )}
          </Text>

          <View className="mt-4 flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={onCancel} disabled={deleting}>
              <Text>{t('cancel')}</Text>
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onPress={() => {
                void deleteItem();
              }}
              disabled={deleting}
            >
              {deleting ? <ActivityIndicator /> : <Text>{t('remove')}</Text>}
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
