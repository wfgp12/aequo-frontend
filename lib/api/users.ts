import type { User } from './auth';
import { authenticatedRequest } from './authenticated';

/** GET /users/me: devuelve solo los datos del usuario de la sesión (id, nombre, email y fotoUrl). */
export function getProfile() {
  return authenticatedRequest<User>('/users/me');
}

/**
 * DELETE /users/me: elimina la cuenta y toda su información, de forma inmediata y permanente (responde 204).
 * Es idempotente: si falla a mitad (500) se puede repetir la misma petición.
 */
export function deleteAccount() {
  return authenticatedRequest<void>('/users/me', { method: 'DELETE' });
}
