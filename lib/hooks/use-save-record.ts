import { isKeyReused, isApiStatus } from '@/lib/domain/errors';
import { useAttempt } from '@/lib/hooks/use-attempt';
import { useRef, useState } from 'react';

type Options = {
  /** Formulario y recurso con que se recuerda un envío sin confirmar; sin él no se recuerda. */
  form?: string | null;
  discardsKey?: (e: unknown) => boolean;
  /** Se salió tras un envío sin confirmar: lo de abajo debe volver a pedirse. */
  onLeave?: () => void;
  /** Se creó el registro (no si el backend contestó que ya estaba: entonces la hoja lo dice y no se cierra sola). */
  onSaved?: () => void;
};

/**
 * Guardado de un registro (movimiento, compra con tarjeta, préstamo, abono o pago): protege el doble toque y conserva
 * la clave de idempotencia para que un reintento no cree un segundo registro (ver `useAttempt`).
 * `fingerprint` es todo lo que identifica lo enviado. Tras un fallo para el que `discardsKey` dice que sí, la clave se
 * renueva aunque nada haya cambiado.
 */
export function useSaveRecord<R>({ form = null, discardsKey, onLeave, onSaved }: Options = {}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<R | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);
  const { doubt, replayed, send } = useAttempt(form, onLeave);

  async function save(
    fingerprint: unknown,
    submit: (key: string) => Promise<R>,
    /** null: el fallo ya se explica en otra parte de la pantalla. */
    errorMessage: (e: unknown) => string | null,
    remember = true,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setSaving(true);
    try {
      const sent = await send(fingerprint, submit, { discardsKey, remember });
      setSaved(sent.result);
      if (!sent.replayed) onSaved?.();
    } catch (e) {
      // Con la clave ocupada no se cuenta un error: lo dice el aviso de posible guardado
      const warned = form !== null && remember && isKeyReused(e);
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!warned && !isApiStatus(e, 401)) setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  /** Para avisar algo antes de enviar (un dato que falta) o quitar el aviso al cambiar lo escrito (`null`). */
  return { saving, error, saved, doubt, replayed, save, setNotice: setError };
}
