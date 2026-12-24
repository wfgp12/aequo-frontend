import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Salir del registro sin perder lo escrito sin querer: ✕ o «Cancelar», el atrás de Android y, en la web, recargar o
 * cerrar la pestaña. Mientras guarda, salir de la pantalla se comporta como siempre.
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

  useEffect(() => {
    if (Platform.OS !== 'web' || !unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Algunos navegadores solo muestran el aviso con `returnValue`
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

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
