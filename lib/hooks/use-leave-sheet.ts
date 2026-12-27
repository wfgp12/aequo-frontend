import { useEffect, useRef } from 'react';

/**
 * Salir de una hoja que guarda: si se intentó guardar (aunque haya fallado), la pantalla de abajo debe volver a pedir sus
 * datos, porque el servidor pudo haber cambiado. `markAttempt` se llama al enviar; `leave` avisa y cierra. En escritorio
 * cambiar de panel desmonta la hoja sin pasar por `leave`, y entonces también se avisa. Los avisos de la propia hoja van
 * por `changed`, para no pedir lo mismo dos veces.
 */
export function useLeaveSheet(onChanged: () => void, onClose: () => void) {
  const attempted = useRef(false);
  // Se envió algo y la pantalla de abajo todavía no lo sabe
  const stale = useRef(false);
  const notify = useRef(onChanged);

  useEffect(() => {
    notify.current = onChanged;
  });
  useEffect(
    () => () => {
      if (stale.current) notify.current();
    },
    [],
  );

  function changed() {
    stale.current = false;
    onChanged();
  }

  return {
    markAttempt: () => {
      attempted.current = true;
      stale.current = true;
    },
    changed,
    leave: () => {
      if (attempted.current) changed();
      onClose();
    },
  };
}
