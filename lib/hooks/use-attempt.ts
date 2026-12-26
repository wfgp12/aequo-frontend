import { takeReplayed } from '@/lib/api/client';
import { isKeyReused } from '@/lib/domain/errors';
import { failedSend, mayBeSaved, nextSend } from '@/lib/domain/pending-saves';
import { pendingSaveId, pendingSaves, type PendingSave } from '@/lib/session/pending-saves';
import { useSessionUserId } from '@/lib/session/session-user';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';

/** Dónde va el aviso: arriba si viene de antes, junto a «Guardar» si lo causó un envío de este formulario. */
export type DoubtPlace = 'top' | 'bottom' | null;

type SendOptions = {
  discardsKey?: (e: unknown) => boolean;
  /** Con false, este envío no crea nada que se pueda duplicar: ni se recuerda ni avisa. */
  remember?: boolean;
};

/**
 * La clave de idempotencia de un formulario. Con `form` (formulario y recurso), un envío sin confirmar se recuerda
 * aunque se cierre, y al salir se llama a `onLeave` para que lo de abajo vuelva a pedirse. Sin él, la clave solo se
 * repite mientras lo enviado no cambie. `replayed`: el backend contestó que eso ya estaba guardado; la clave y el aviso
 * se olvidan como al guardar y, al salir, también se llama a `onLeave`.
 */
export function useAttempt(form: string | null, onLeave?: () => void) {
  const userId = useSessionUserId();
  const id = form && userId ? pendingSaveId(userId, form) : null;
  const remembered = useRef<PendingSave | null>((id && pendingSaves.get(id)) || null);
  const local = useRef<PendingSave | null>(null);
  const [doubt, setDoubt] = useState<DoubtPlace>(() => (remembered.current ? 'top' : null));
  const [replayed, setReplayed] = useState(false);
  // Lo de abajo puede no saber de un registro que existe en el servidor
  const stale = useRef(false);
  const leave = useRef(onLeave);

  useEffect(() => {
    leave.current = onLeave;
  });
  // Cerrar el formulario o cambiar de panel: en los dos casos se desmonta
  useEffect(
    () => () => {
      if (stale.current) leave.current?.();
    },
    [],
  );

  async function send<R>(
    data: unknown,
    submit: (key: string) => Promise<R>,
    { discardsKey = isKeyReused, remember = true }: SendOptions = {},
  ) {
    const tracked = form !== null && remember;
    const attempt = tracked ? remembered : local;
    const sent = nextSend(attempt.current, JSON.stringify(data), Date.now(), randomUUID);
    // En camino cuenta como sin confirmar: se puede salir de la app o de la pantalla antes de la respuesta
    const inFlight = { ...sent, held: true, doubt: true };
    if (tracked && id) pendingSaves.set(id, inFlight);
    try {
      const result = await submit(sent.key);
      const again = tracked && takeReplayed(sent.key);
      attempt.current = remembered.current = null;
      // Si entretanto salió otro envío del mismo formulario, su clave y su aviso se quedan: el éxito de este no dice
      // nada de aquel. No basta comparar la clave, que puede ser la misma
      if (id && (!tracked || pendingSaves.get(id) === inFlight)) pendingSaves.delete(id);
      stale.current = again;
      setDoubt(null);
      setReplayed(again);
      return { result, replayed: again };
    } catch (e) {
      const next = tracked
        ? failedSend(sent, e, discardsKey)
        : { ...sent, key: discardsKey(e) ? null : sent.key };
      attempt.current = next;
      // Si entretanto se cerró sesión o salió otro envío, la memoria ya no es de este
      if (tracked && id && pendingSaves.get(id) === inFlight) {
        if (next.doubt) pendingSaves.set(id, next);
        else pendingSaves.delete(id);
      }
      if (tracked && mayBeSaved(e)) {
        stale.current = true;
        setDoubt('bottom');
      }
      throw e;
    }
  }

  return { doubt, replayed, send };
}
