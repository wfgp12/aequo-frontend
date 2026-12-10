import { ApiError, request, type RequestOptions } from './client';

// Puente entre el Adapter (funciones sueltas) y la sesión (React): SessionProvider registra aquí
// cómo leer el token y qué hacer cuando el backend rechaza la sesión.
type SessionHandler = {
  getSession: () => { accessToken: string; expiresAt: number } | null;
  onSessionRejected: () => void;
};

let handler: SessionHandler | null = null;

/** Registra el manejador y devuelve la función que lo quita, solo si sigue siendo el vigente. */
export function registerSessionHandler(next: SessionHandler | null) {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

/**
 * Llamada a una ruta protegida del backend: adjunta Authorization: Bearer con el JWT de la sesión.
 * Ante un 401 (sin token, vencido o manipulado: el backend no distingue el motivo) cierra la sesión local,
 * y la app vuelve al login. Si la sesión ya venció localmente, ni siquiera llama al backend.
 */
export async function authenticatedRequest<T>(
  path: string,
  options: Omit<RequestOptions, 'token'> = {},
): Promise<T> {
  const session = handler?.getSession();
  if (!session || session.expiresAt <= Date.now()) {
    handler?.onSessionRejected();
    throw new ApiError(401, 'Sesión inválida o vencida');
  }
  try {
    return await request<T>(path, { ...options, token: session.accessToken });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) handler?.onSessionRejected();
    throw e;
  }
}
