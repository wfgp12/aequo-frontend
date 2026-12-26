import { ApiError } from '@/lib/api/client';
import { isKeyExpired } from '@/lib/domain/drafts';
import { hasCode, isKeyReused } from '@/lib/domain/errors';
import type { PendingSave } from '@/lib/session/pending-saves';

/**
 * Sin respuesta, con un fallo del servidor o con la clave todavía en proceso no se sabe si se guardó. Un 409 de negocio,
 * a diferencia del registro de movimientos, es un rechazo claro (criteria/16).
 */
const isUnconfirmed = (e: unknown) =>
  !(e instanceof ApiError) || e.status >= 500 || hasCode(e, 'IDEMPOTENCY_IN_PROGRESS');

export const mayBeSaved = (e: unknown) => isKeyReused(e) || isUnconfirmed(e);

/** La clave se repite mientras se envíe lo mismo o pueda estar guardada, hasta que caduca. */
export function nextSend(
  previous: PendingSave | null,
  data: string,
  now: number,
  newKey: () => string,
) {
  const alive =
    previous && previous.key !== null && !isKeyExpired(previous.firstSentAt, now) ? previous : null;
  const reused = alive && (alive.held || alive.data === data) ? alive : null;
  return {
    key: reused?.key ?? newKey(),
    data,
    firstSentAt: reused?.firstSentAt ?? now,
    held: reused?.held ?? false,
    doubt: previous?.doubt ?? false,
  };
}

/** Cómo queda el envío tras un fallo. Con `held`, ningún rechazo claro suelta la clave. */
export function failedSend(
  sent: PendingSave,
  e: unknown,
  discardsKey: (e: unknown) => boolean,
): PendingSave {
  if (isKeyReused(e)) return { ...sent, key: null, held: false, doubt: true };
  if (isUnconfirmed(e)) return { ...sent, held: true, doubt: true };
  return !sent.held && discardsKey(e) ? { ...sent, key: null } : sent;
}
