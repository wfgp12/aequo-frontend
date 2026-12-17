import { useRef } from 'react';

/**
 * Salir de una hoja que guarda: si se intentó guardar (aunque haya fallado), la pantalla de abajo debe volver a pedir sus
 * datos, porque el servidor pudo haber cambiado. `markAttempt` se llama al enviar; `leave` avisa y cierra.
 */
export function useLeaveSheet(onChanged: () => void, onClose: () => void) {
  const attempted = useRef(false);

  return {
    markAttempt: () => {
      attempted.current = true;
    },
    leave: () => {
      if (attempted.current) onChanged();
      onClose();
    },
  };
}
