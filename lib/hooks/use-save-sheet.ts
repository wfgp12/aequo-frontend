import { isKeyReused, isApiStatus, isResourceGone } from '@/lib/domain/errors';
import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';

/** Lo que se lee del formulario: los datos completos o el aviso de por qué todavía no se pueden guardar. */
export type ParseResult<D> = { data: D } | { error: string };

type Options<D> = {
  parse: () => ParseResult<D>;
  /** Solo al editar: lo que cambió respecto a lo guardado y cómo enviarlo. En un formulario nuevo, null. */
  edit: {
    changes: (data: D) => Partial<D>;
    submit: (changes: Partial<D>) => Promise<unknown>;
  } | null;
  /** Solo al crear: la clave identifica la acción del usuario y se reutiliza al reintentar. */
  create: (data: D, key: string) => Promise<unknown>;
  /** Mensaje para un fallo del backend o de la red (el 401 no llega aquí: ya cerró la sesión). */
  errorMessage: (e: unknown, editing: boolean) => string;
  /** Algo cambió en el servidor (se guardó o se descubrió que ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
  onClose: () => void;
};

/**
 * Guardado de una hoja de formulario (crear o editar): valida antes de llamar, envía solo lo que cambió al editar,
 * protege el doble toque y conserva la clave de idempotencia mientras lo escrito no cambie.
 */
export function useSaveSheet<D extends object>({
  parse,
  edit,
  create,
  errorMessage,
  onChanged,
  onClose,
}: Options<D>) {
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);
  // Clave de la creación en curso: se reutiliza al reintentar y se renueva si cambia lo escrito
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);

  async function submit(submission: () => Promise<unknown>) {
    inFlight.current = true;
    setNotice(null);
    setSaving(true);
    try {
      await submission();
      onChanged();
      onClose();
    } catch (e) {
      // Si ya no existe, la lista debe dejar de mostrarlo aunque la hoja siga abierta con el aviso
      if (isResourceGone(e)) onChanged();
      if (isKeyReused(e)) attempt.current = null;
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!isApiStatus(e, 401)) setNotice(errorMessage(e, edit !== null));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  async function save() {
    if (inFlight.current) return;
    const parsed = parse();
    if ('error' in parsed) return setNotice(parsed.error);
    const { data } = parsed;
    if (edit) {
      const changes = edit.changes(data);
      if (Object.keys(changes).length === 0) return onClose();
      return submit(() => edit.submit(changes));
    }
    const fingerprint = JSON.stringify(data);
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: randomUUID() };
    const { key } = attempt.current;
    return submit(() => create(data, key));
  }

  return { notice, saving, clearNotice: () => setNotice(null), save };
}
