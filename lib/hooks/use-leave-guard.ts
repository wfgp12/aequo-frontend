import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Cancelar el registro (✕, «Cancelar» o el atrás de Android) pregunta antes si hay algo escrito. Mientras guarda no
 * hacen nada. Salir de otra forma no pregunta: queda el borrador.
 */
export function useLeaveGuard(unsaved: boolean, saving: boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false);
  // Dos toques en «Salir» o en ✕ vuelven una sola pantalla
  const left = useRef(false);
  const blocksBack = unsaved || saving;

  useEffect(() => {
    if (Platform.OS === 'web' || !blocksBack) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!saving) setAsking(true);
      return true;
    });
    return () => subscription.remove();
  }, [blocksBack, saving]);

  function leave() {
    if (left.current) return;
    left.current = true;
    onClose();
  }

  return {
    asking,
    keep: () => setAsking(false),
    leave,
    requestClose: () => {
      if (saving) return;
      if (unsaved) setAsking(true);
      else leave();
    },
  };
}
