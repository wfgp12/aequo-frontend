import type { TransactionType } from '@/lib/api/categories';
import { draftStorage } from '@/lib/session/draft-storage';

// El formulario y el envío van en valores aparte: juntos pasarían del límite del almacenamiento seguro
type Part = 'form' | 'send';

// Lo último escrito en esta ejecución: lo consulta un envío que termina cuando la pantalla ya no está
const shared = new Map<string, string | null>();
// Las escrituras van en fila: una pendiente no puede revivir un borrador ya borrado
let queue: Promise<unknown> = Promise.resolve();

/** El borrador de un usuario y un tipo. Sin usuario solo vive en memoria, mientras dure el registro. */
export function draftStore(userId: string | null, type: TransactionType) {
  const memory = userId ? shared : new Map<string, string | null>();
  const name = (part: Part) => `aequo.draft.${userId}.${type}.${part}`;

  return {
    peek: (part: Part) => memory.get(name(part)) ?? null,
    /** `null` borra. Un fallo del dispositivo se ignora: el registro sigue sin borrador. */
    write(part: Part, text: string | null) {
      memory.set(name(part), text);
      if (userId) {
        queue = queue
          .then(() =>
            text === null ? draftStorage.remove(name(part)) : draftStorage.set(name(part), text),
          )
          .catch(() => undefined);
      }
      return queue;
    },
    async load(part: Part) {
      await queue;
      const text = await draftStorage.get(name(part)).catch(() => null);
      memory.set(name(part), text);
      return text;
    },
  };
}

export type DraftStore = ReturnType<typeof draftStore>;

export function discardDraft(store: DraftStore) {
  void store.write('send', null);
  void store.write('form', null);
}

/** Al salir de la cuenta a propósito no queda ningún borrador. */
export function clearDrafts(userId: string) {
  discardDraft(draftStore(userId, 'INCOME'));
  discardDraft(draftStore(userId, 'EXPENSE'));
}
