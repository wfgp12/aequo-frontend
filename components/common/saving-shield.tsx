import { FeedbackModal } from '@/components/common/feedback';

/**
 * Mientras algo se guarda cubre la pantalla y absorbe el gesto "atrás" (en Android el botón del sistema, en la web el
 * cierre del diálogo), para que nadie salga a mitad de un guardado. No se ve. Si falla, la ventana se abre en ella: iOS
 * no podría abrir otra mientras esta se cierra.
 */
export function SavingShield({ saving }: { saving: boolean }) {
  return <FeedbackModal on={saving} animationType="none" onRequestClose={() => {}} />;
}
