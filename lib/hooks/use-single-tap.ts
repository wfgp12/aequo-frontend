import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

// Pasado este tiempo (ms) la acción vuelve a estar disponible aunque la ruta no haya cambiado
const RELEASE_MS = 1000;

/**
 * La bandera contra el doble toque, sola: se libera pasado un segundo. Es síncrona (los dos toques ocurren antes de
 * que la pantalla se redibuje, así que no basta con cerrar la hoja o esperar al estado). `release` la libera antes.
 */
export function useTapLock() {
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const release = useCallback(() => {
    busy.current = false;
  }, []);

  // Al desmontar, un temporizador pendiente no debe tocar la bandera
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback((action: () => void) => {
    if (busy.current) return;
    busy.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      busy.current = false;
    }, RELEASE_MS);
    action();
  }, []);

  return [run, release] as const;
}

/**
 * Un doble toque ejecuta la acción una sola vez. Se libera al cambiar la ruta o, si la acción no la cambia (el
 * registro desde el registro), pasado un segundo.
 */
export function useSingleTap() {
  const pathname = usePathname();
  const [run, release] = useTapLock();

  useEffect(release, [pathname, release]);

  return run;
}
