// Cliente HTTP base del Adapter: todas las llamadas al backend pasan por aquí.
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

/** Error de respuesta del backend (formato estándar de NestJS). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Identificador estable del error: la app decide por él y, si falta, por el estado HTTP. */
    readonly code?: string,
    /** Qué puede hacer el usuario, en español. */
    readonly action?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Error de red: el backend no respondió. */
export class NetworkError extends Error {
  constructor() {
    super('No se pudo conectar con el servidor');
    this.name = 'NetworkError';
  }
}

// Claves que el backend contestó repitiendo un guardado anterior. Se anotan aquí para no cambiar lo que devuelve cada Adapter
const replayed = new Set<string>();

/** Si esa clave se contestó con `Idempotent-Replayed`: no se creó nada nuevo. Se lee una sola vez. */
export const takeReplayed = (idempotencyKey: string) => replayed.delete(idempotencyKey);

function noteReplay(res: Response, idempotencyKey?: string) {
  if (idempotencyKey && res.headers?.get('Idempotent-Replayed') === 'true') {
    replayed.add(idempotencyKey);
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  /** UUID de la acción del usuario: el backend no repite una creación que ya terminó con esa clave. */
  idempotencyKey?: string;
};

function headers(token?: string, idempotencyKey?: string) {
  // El backend decide con la zona del dispositivo cuál es el "mes actual" de los reportes (RF-13).
  // Se lee en cada petición (no se cachea) por si el usuario viaja; si no hay valor, no se envía.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    'Content-Type': 'application/json',
    ...(timeZone ? { 'X-Time-Zone': timeZone } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
  };
}

export async function request<T>(
  path: string,
  { method = 'GET', body, token, idempotencyKey }: RequestOptions = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: headers(token, idempotencyKey),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new NetworkError();
  }
  let isJson = true;
  const data = await res.json().catch(() => {
    isJson = false;
    return null;
  });
  if (!res.ok) {
    // Un error que no es JSON lo responde el hosting (502/503 mientras el servidor arranca), no el backend
    if (!isJson) throw new NetworkError();
    // message llega como string, o como string[] en los 400 de validación
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    throw new ApiError(res.status, message ?? res.statusText, data?.code, data?.action);
  }
  noteReplay(res, idempotencyKey);
  return data as T;
}
