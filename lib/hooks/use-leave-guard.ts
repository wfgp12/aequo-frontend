import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Cancelar el registro (✕, «Cancelar» o el atrás de Android) pregunta antes si hay algo escrito. Mientras guarda,
 * salir de la pantalla se comporta como siempre. Salir de otra forma no pregunta: queda el borrador.
 */
export function useLeaveGuard(unsaved: boolean, saving: boolean, onClose: () => void) {
  const [asking, setAsking] = useState(false);
  // Dos toques en «Salir» o en ✕ vuelven una sola pantalla
  const left = useRef(false);
  const mustAsk = unsaved && !saving;

  useEffect(() => {
    if (Platform.OS === 'web' || !mustAsk) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setAsking(true);
      return true;
    });
    return () => subscription.remove();
  }, [mustAsk]);

  function leave() {
    if (left.current) return;
    left.current = true;
    onClose();
  }

  return {
    asking,
    keep: () => setAsking(false),
    leave,
    requestClose: () => (mustAsk ? setAsking(true) : leave()),
  };
}
