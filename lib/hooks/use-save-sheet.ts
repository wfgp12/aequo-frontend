import { useFeedback } from '@/components/common/feedback';
import { isKeyReused, isResourceGone } from '@/lib/domain/errors';
import { useAttempt } from '@/lib/hooks/use-attempt';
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
  create?: (data: D, key: string) => Promise<unknown>;
  /** Solo al crear algo que se puede duplicar: con qué se recuerda un envío sin confirmar (ver `useAttempt`). */
  form?: string;
  /** Se salió tras un envío sin confirmar (solo si nada más lo avisa): lo de abajo debe volver a pedirse. */
  onLeave?: () => void;
  /** El aviso breve al guardar: "Tarjeta guardada". */
  savedText: string;
  /** Mensaje para un fallo del backend o de la red (el 401 no llega aquí: ya cerró la sesión). */
  errorMessage: (e: unknown, editing: boolean) => string;
  /** Algo cambió en el servidor (se guardó o se descubrió que ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
  onClose: () => void;
  /** «Reintentar», si tocar «Guardar» hace algo más que `save`. */
  retry?: () => unknown;
};

/**
 * Guardado de una hoja de formulario (crear o editar): valida antes de llamar, envía solo lo que cambió al editar,
 * protege el doble toque y conserva la clave de idempotencia para que un reintento no cree otro (ver `useAttempt`).
 */
export function useSaveSheet<D extends object>({
  parse,
  edit,
  create = async () => undefined,
  savedText,
  errorMessage,
  onChanged,
  onClose,
  form,
  onLeave,
  retry,
}: Options<D>) {
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón
  const inFlight = useRef(false);
  const remembered = edit ? null : (form ?? null);
  const { doubt, replayed, send } = useAttempt(remembered, onLeave);
  const { toast, fail } = useFeedback(retry ?? save);

  /** `submission` dice si el backend contestó que eso ya estaba guardado. */
  async function submit(submission: () => Promise<boolean>) {
    inFlight.current = true;
    setNotice(null);
    setSaving(true);
    try {
      // Ya estaba: la hoja se queda diciéndolo y lo de abajo se pide al salir
      if (!(await submission())) {
        toast(savedText);
        onChanged();
        onClose();
      }
    } catch (e) {
      // Si ya no existe, la lista debe dejar de mostrarlo aunque la hoja siga abierta
      if (isResourceGone(e)) onChanged();
      // Con la clave ocupada no se cuenta un error: lo dice el aviso de posible guardado
      const warned = remembered !== null && isKeyReused(e);
      if (!warned) fail(e, errorMessage(e, edit !== null), 'save', { written: true });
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
      return submit(async () => {
        await edit.submit(changes);
        return false;
      });
    }
    return submit(async () => (await send(data, (key) => create(data, key))).replayed);
  }

  return { notice, saving, doubt, replayed, clearNotice: () => setNotice(null), save };
}
