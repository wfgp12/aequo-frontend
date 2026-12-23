import { request } from './client';

export type User = {
  id: string;
  name: string;
  email: string;
  photoUrl: string | null;
  /** Fecha de alta (ISO UTC). La traen GET /users/me y el `user` del login. */
  memberSince?: string;
  /** Movimientos registrados (sin compras de tarjeta). Solo GET /users/me la trae. */
  transactionCount?: number;
};

export type LoginResponse = {
  accessToken: string;
  /** Vigencia del accessToken en segundos (24 h, RNF-01). */
  expiresIn: number;
  user: User;
};

/** POST /auth/login: el backend verifica el ID Token de Firebase una sola vez y emite su propio JWT. */
export function login(idToken: string) {
  return request<LoginResponse>('/auth/login', { method: 'POST', body: { idToken } });
}

/** POST /auth/dev-login: sesión de un usuario de prueba. Solo existe en un backend de desarrollo; en cualquier otro responde 404. */
export function devLogin() {
  return request<LoginResponse>('/auth/dev-login', { method: 'POST' });
}
