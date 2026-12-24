import type { TransactionType } from '@/lib/api/categories';
import {
  decodeAttempt,
  decodeForm,
  encodeForm,
  failedAttempt,
  hasInput,
  isKeyExpired,
  nextAttempt,
  requestFor,
  type Attempt,
  type SaveRequest,
  type Step,
  type TransactionData,
} from '@/lib/domain/drafts';
import { discardDraft, draftStore, type DraftStore } from '@/lib/session/draft-store';
import { useSessionUserId } from '@/lib/session/session-user';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';

function restore(form: string | null, send: string | null) {
  const attempt = decodeAttempt(send);
  const saved = decodeForm(form, attempt);
  return {
    data: saved?.data ?? null,
    done: saved?.done ?? [],
    doubt: saved && attempt?.unconfirmed ? attempt : null,
    attempt,
  };
}

// Una misma clave puede llevar varios envíos: solo la respuesta del último toca el borrador
const latestSend = new Map<string, symbol>();

/**
 * Envía con la clave guardada ANTES de enviar. La respuesta puede llegar cuando la pantalla ya no está: solo toca el
 * borrador si el envío que guarda sigue siendo este.
 */
async function send<R>(
  store: DraftStore,
  type: TransactionType,
  request: SaveRequest,
  submit: (key: string) => Promise<R>,
  recovered: Attempt | null,
) {
  const text = JSON.stringify(request);
  // Si el envío recuperado se confirmó con el formulario ya reabierto, su clave evita crear otro igual
  const previous = decodeAttempt(store.peek('send')) ?? recovered;
  const cardId = 'purchase' in request ? request.cardId : undefined;
  const attempt = nextAttempt(previous, text, cardId, Date.now(), randomUUID);
  const mine = Symbol();
  latestSend.set(attempt.key, mine);
  const isCurrent = () =>
    latestSend.get(attempt.key) === mine && decodeAttempt(store.peek('send'))?.key === attempt.key;
  await store.write('send', JSON.stringify(attempt));
  try {
    const result = await submit(attempt.key);
    if (isCurrent()) {
      // Si después se escribió otra cosa, se conserva, y con ella la clave: enviarla con otra crearía uno sin avisar
      const form = decodeForm(store.peek('form'), attempt);
      if (!form || JSON.stringify(requestFor(type, form.data)) === text) {
        void store.write('form', null);
        void store.write('send', null);
      }
    }
    return result;
  } catch (e) {
    if (isCurrent()) {
      void store.write('send', JSON.stringify(failedAttempt(attempt, previous, e)));
    }
    throw e;
  }
}

/** El borrador de este usuario y tipo. `restored` es null mientras se lee del dispositivo. */
export function useDraft(type: TransactionType) {
  const userId = useSessionUserId();
  const [store] = useState(() => draftStore(userId, type));
  const [restored, setRestored] = useState(() => (userId ? null : restore(null, null)));

  useEffect(() => {
    if (!userId) return;
    let current = true;
    void Promise.all([store.load('form'), store.load('send')]).then(([form, attempt]) => {
      if (current) setRestored(restore(form, attempt));
    });
    return () => {
      current = false;
    };
  }, [store, userId]);

  /** El envío guardado del que no se sabe el final. */
  const pendingDoubt = () => {
    const attempt = decodeAttempt(store.peek('send'));
    return attempt?.unconfirmed ? attempt : null;
  };

  return {
    store,
    restored,
    send: <R>(request: SaveRequest, submit: (key: string) => Promise<R>) =>
      send(store, type, request, submit, restored?.attempt ?? null),
    pendingDoubt,
    /** El envío sin confirmar cuya clave ya caducó: hay que avisar antes de volver a enviar. */
    expiredDoubt: () => {
      const attempt = pendingDoubt();
      return attempt && isKeyExpired(attempt.firstSentAt, Date.now()) ? attempt : null;
    },
    discard: () => discardDraft(store),
  };
}

export type Draft = ReturnType<typeof useDraft>;

/** Guarda en el dispositivo cada cambio. Devuelve si hay algo que perder al cancelar. */
export function useDraftWriter(
  store: DraftStore,
  data: TransactionData,
  done: Step[],
  firstDate: string,
  /** El envío sin confirmar con el que se recuperó el borrador. */
  doubt: Attempt | null,
) {
  const keep = hasInput(data, firstDate) || Boolean(decodeAttempt(store.peek('send'))?.unconfirmed);
  const text = keep ? encodeForm(data, done, firstDate) : null;
  // Lo recuperado también se escribe: «Hoy» ya puede ser otra fecha, y se compara con lo que se envíe
  const written = useRef<string | null>(null);

  useEffect(() => {
    if (text === written.current) return;
    written.current = text;
    void store.write('form', text);
    // El envío anterior pudo confirmarse con esto ya reabierto: lo que se cambie ahora conserva su clave y su aviso
    if (text && doubt && !store.peek('send')) void store.write('send', JSON.stringify(doubt));
  }, [store, text, doubt]);

  return keep;
}
