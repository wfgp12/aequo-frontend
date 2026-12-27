/** Un envío de un formulario que guarda, con lo que hace falta para reintentarlo sin crear otro igual. */
export type PendingSave = {
  /** null: esa clave ya no sirve. */
  key: string | null;
  /** Lo enviado, como texto. */
  data: string;
  firstSentAt: number;
  /** Puede estar guardado con esta clave: se conserva aunque cambien los datos. */
  held: boolean;
  /** Hay que avisar de que puede estar guardado. */
  doubt: boolean;
};

// Solo en memoria, a propósito (criteria/16, D1): se pierde al cerrar la app y nada llega al dispositivo
export const pendingSaves = new Map<string, PendingSave>();

export const pendingSaveId = (userId: string, form: string) => `${userId}|${form}`;

/** Al cerrar sesión a propósito. */
export function clearPendingSaves(userId: string) {
  const own = pendingSaveId(userId, '');
  for (const id of pendingSaves.keys()) if (id.startsWith(own)) pendingSaves.delete(id);
}
