import { isKeyReused, isApiStatus } from '@/lib/domain/errors';
import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';

/**
 * Guardado de un registro del flujo paso a paso (movimiento, compra con tarjeta o avance): protege el doble toque y
 * conserva la clave de idempotencia mientras lo que se envía no cambie, así un reintento no crea un segundo registro.
 * `huella` es todo lo que identifica lo enviado: si cambia, es una acción nueva y lleva otra clave. Tras un fallo para el
 * que `discardsKey` dice que sí, la clave se renueva aunque nada haya cambiado.
 */
export function useSaveRecord<R>(discardsKey: (e: unknown) => boolean = isKeyReused) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<R | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  async function save(
    fingerprint: unknown,
    submit: (key: string) => Promise<R>,
    /** null: el fallo ya se explica en otra parte de la pantalla. */
    errorMessage: (e: unknown) => string | null,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setSaving(true);
    try {
      const text = JSON.stringify(fingerprint);
      if (attempt.current?.fingerprint !== text)
        attempt.current = { fingerprint: text, key: randomUUID() };
      setSaved(await submit(attempt.current.key));
    } catch (e) {
      if (discardsKey(e)) attempt.current = null;
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!isApiStatus(e, 401)) setError(errorMessage(e));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  /** Para avisar algo antes de enviar (un dato que falta) o quitar el aviso al cambiar lo escrito (`null`). */
  return { saving, error, saved, save, setNotice: setError };
}
