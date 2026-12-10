import { t } from '@/lib/domain/texts';
import { LANGUAGE } from '@/lib/utils/language';
import { ApiError, NetworkError } from '@/lib/api/client';

export const NETWORK_ERROR_MESSAGE = t('networkError');

/** El backend respondió con ese código de estado. */
export const isApiStatus = (e: unknown, status: number) =>
  e instanceof ApiError && e.status === status;

export const hasCode = (e: unknown, code: string) => e instanceof ApiError && e.code === code;

/** Un caso que la pantalla conoce: ese estado, sin `code` (se decide por el estado) o con uno de los esperados. */
export const isCase = (e: unknown, status: number, ...codes: string[]) =>
  e instanceof ApiError && e.status === status && (!e.code || codes.includes(e.code));

/** Lo pedido ya no existe. Una dirección que no existe también es un 404, pero no significa que algo se borró. */
export const isResourceGone = (e: unknown) => isApiStatus(e, 404) && !hasCode(e, 'ROUTE_NOT_FOUND');

/** La clave de idempotencia ya se usó con otros datos: el siguiente intento necesita una nueva. */
export const isKeyReused = (e: unknown) => hasCode(e, 'IDEMPOTENCY_KEY_REUSED');

/** El primer intento de crear sigue en proceso. `thing`: "movimiento", "tarjeta", "meta"... */
export const inProgressText = (thing: string) => t('inProgress')(thing);

/** Sin conexión se explica siempre igual; cualquier otro fallo, con el texto general que se le pase. */
export const failureMessage = (e: unknown, general: string) =>
  e instanceof NetworkError ? NETWORK_ERROR_MESSAGE : general;

// Casos que, sin un texto propio en la pantalla, se explican con el general y nunca con lo que manda el servidor
const WITH_GENERAL_TEXT = [
  'VALIDATION_ERROR',
  'HTTP_ERROR',
  'ROUTE_NOT_FOUND',
  'IDEMPOTENCY_KEY_REUSED',
  'CATEGORY_IS_DEFAULT',
];

/**
 * Para un caso (4xx con `code`) del que la app no tiene texto: el `message` del backend y debajo su `action`.
 * Devuelve null cuando corresponde el texto de la app; en inglés siempre, porque el backend escribe en español.
 */
export function serverMessage(e: unknown) {
  if (LANGUAGE === 'en') return null;
  if (!(e instanceof ApiError) || !e.code || WITH_GENERAL_TEXT.includes(e.code)) return null;
  if (e.status < 400 || e.status >= 500 || e.status === 401) return null;
  return [e.message, e.action].filter(Boolean).join('\n');
}

/** Fallo al guardar o eliminar, cuando la pantalla ya descartó los casos que explica con su propio texto. */
export const changeErrorMessage = (e: unknown, general: string) =>
  serverMessage(e) ?? failureMessage(e, general);
