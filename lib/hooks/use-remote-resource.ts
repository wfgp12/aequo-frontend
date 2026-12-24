import { isApiStatus } from '@/lib/domain/errors';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type EffectCallback } from 'react';

/** Cómo se le explica al usuario un fallo al cargar y si tiene sentido ofrecerle reintentar. */
export type LoadFailure = { message: string; retry: boolean };

type State<T> = {
  /** A qué consulta pertenecen estos datos (por ejemplo, "tarjeta/mes"): una respuesta de otra no sirve. */
  key: string;
  /** Intento de recarga al que respondió. */
  attempt: number;
  data: T | null;
  failure: LoadFailure | null;
};

/** `useEffect` con la forma de `useFocusEffect`: recibe el efecto ya memorizado. */
function useMountEffect(effect: EffectCallback) {
  useEffect(effect, [effect]);
}

/**
 * Expo Router 58: si la pantalla se monta justo al iniciar sesión, el aviso de foco pasa antes de que
 * `useFocusEffect` se suscriba y el dato no se pediría nunca. Devuelve el efecto para `useFocusEffect` y,
 * si tras montar no ha corrido, lo ejecuta aquí.
 */
function useFocusFallback(effect: EffectCallback, onFocus: boolean) {
  const ran = useRef<EffectCallback | null>(null);
  const tracked = useCallback(() => {
    ran.current = effect;
    return effect();
  }, [effect]);

  useEffect(() => {
    if (!onFocus) return;
    let cleanup: ReturnType<EffectCallback>;
    const timer = setTimeout(() => {
      if (ran.current !== effect) cleanup = effect();
    });
    return () => {
      clearTimeout(timer);
      cleanup?.();
    };
  }, [effect, onFocus]);

  return tracked;
}

/** Pide el dato y entrega el resultado a `setter`; la función devuelta descarta una respuesta que llega tarde. */
function request<T>(
  load: () => Promise<T>,
  describeFailure: (e: unknown) => LoadFailure,
  setter: (result: Pick<State<T>, 'data' | 'failure'>) => void,
) {
  let active = true;
  load()
    .then((data) => active && setter({ data, failure: null }))
    .catch((e: unknown) => {
      // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio, se queda cargando
      if (active && !isApiStatus(e, 401)) setter({ data: null, failure: describeFailure(e) });
    });
  return () => {
    active = false;
  };
}

/** Qué se ve del último resultado: solo el de esta consulta, y un fallo solo hasta que se vuelve a intentar. */
function viewOf<T>(status: State<T> | null, key: string, attempt: number) {
  const own = status?.key === key ? status : null;
  const current = own?.attempt === attempt;
  // Se está repitiendo la consulta que acababa de fallar
  const retrying = own !== null && own.failure !== null && !current;
  return {
    data: own?.data ?? null,
    loading: own === null || retrying,
    retrying,
    failure: current ? own.failure : null,
  };
}

/**
 * Un dato que se pide al backend al abrir la pantalla. `key` identifica la consulta: si cambia, los datos de la
 * anterior se ocultan (y sus respuestas tardías se descartan). `reload` repite la misma consulta: si ya había un
 * dato se sigue mostrando mientras llega el nuevo (sin parpadeo); si lo último fue un fallo, se vuelve a cargar.
 * Con `onFocus`, además se vuelve a pedir cada vez que la pantalla recupera el foco (al volver de otra).
 * `load` y `describeFailure` deben ser estables entre renders (funciones de módulo o `useCallback`).
 */
export function useRemoteResource<T>(
  key: string,
  load: () => Promise<T>,
  describeFailure: (e: unknown) => LoadFailure,
  onFocus = false,
) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<State<T> | null>(null);
  const runEffect = onFocus ? useFocusEffect : useMountEffect;

  const fetchData = useCallback(
    () => request(load, describeFailure, (r) => setStatus({ key, attempt, ...r })),
    [key, load, describeFailure, attempt],
  );
  runEffect(useFocusFallback(fetchData, onFocus));

  return { ...viewOf(status, key, attempt), reload: () => setAttempt((n) => n + 1) };
}
