import { Modal, View } from 'react-native';

/**
 * Mientras algo se guarda cubre la pantalla y absorbe el gesto "atrás" (en Android el botón del sistema, en la web el
 * cierre del diálogo), para que nadie salga a mitad de un guardado. No se ve.
 */
export function SavingShield() {
  return (
    <Modal transparent animationType="none" onRequestClose={() => {}}>
      <View className="flex-1" />
    </Modal>
  );
}
