import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deleteGoal } from '@/lib/api/savings';
import { isApiStatus, isCase, changeErrorMessage, isResourceGone } from '@/lib/domain/errors';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

const removeErrorMessage = (e: unknown) =>
  isCase(e, 409, 'GOAL_HAS_SAVINGS')
    ? 'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.'
    : changeErrorMessage(e, 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.');

type Props = {
  goalId: string;
  /** "septiembre de 2026": el mes de la meta, como se lo nombra al usuario. */
  month: string;
  onCancel: () => void;
  /** La meta ya no existe (se quitó ahora o ya estaba quitada). */
  onRemoved: () => void;
};

/** Diálogo "¿Quitar tu meta de ahorro?": quitar la meta es permanente, así que siempre se confirma. */
export function RemoveGoalDialog({ goalId, month, onCancel, onRemoved }: Props) {
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);

  async function remove() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setRemoving(true);
    try {
      await deleteGoal(goalId);
      onRemoved();
    } catch (e) {
      // Un 404 significa que ya estaba quitada: lo que el usuario quería ya se cumplió
      if (isResourceGone(e)) onRemoved();
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      else if (!isApiStatus(e, 401)) setError(removeErrorMessage(e));
    } finally {
      inFlight.current = false;
      setRemoving(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <View
          accessibilityViewIsModal
          className="w-full max-w-[312px] rounded-2xl bg-card p-5"
          accessibilityLabel="¿Quitar tu meta de ahorro?"
        >
          <Text className="text-lg font-semibold">¿Quitar tu meta de ahorro?</Text>
          <Text variant="muted" className="mt-2">
            {`Se quitará la meta de ${month}. Esta acción no se puede deshacer.`}
          </Text>

          <View className="mt-4 flex-row gap-3">
            <Button variant="outline" className="flex-1" onPress={onCancel} disabled={removing}>
              <Text>Cancelar</Text>
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onPress={() => {
                void remove();
              }}
              disabled={removing}
            >
              {removing ? <ActivityIndicator /> : <Text>Quitar</Text>}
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
