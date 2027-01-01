import { t, type Thing } from '@/lib/domain/texts';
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

/** El primer intento de crear sigue en proceso. */
export const inProgressText = (thing: Thing) => t('inProgress')(thing);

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

/** Lo que se estaba haciendo: con él empieza el título cuando el fallo tiene su propia explicación. */
export type Verb = keyof ReturnType<typeof t<'couldNot'>>;

/** Un fallo repartido como lo muestra la ventana: título, qué pasó y qué puede hacer la persona. */
export type Failure = { title: string; cause?: string; action?: string; offline?: boolean };

/** Así empiezan todos los textos generales del diccionario. */
const GENERAL = /^(No pudimos|We couldn't) /;

/**
 * Reparte el texto de un fallo: en uno general la primera frase es el título; en los demás es qué pasó. Lo que sigue
 * es qué puede hacer. Lo que explica el servidor ya viene repartido.
 */
export function explainFailure(e: unknown, text: string, verb: Verb): Failure {
  const title = t('couldNot')[verb];
  if (e instanceof NetworkError) {
    return { title, cause: t('noConnection'), action: t('checkInternet'), offline: true };
  }
  if (e instanceof ApiError && text === serverMessage(e)) {
    return { title, cause: e.message, action: e.action };
  }
  // Sus dos frases son «qué pasó»: la segunda no es algo que la persona pueda hacer
  if (text === t('goalAlreadyExists')) return { title, cause: text };
  const end = text.indexOf('. ');
  const first = end < 0 ? text : text.slice(0, end + 1);
  const action = end < 0 ? undefined : text.slice(end + 2);
  if (!GENERAL.test(first)) return { title, cause: first, action };
  // Al borrar una tarjeta el título es siempre el mismo
  return { title: verb === 'removeCard' ? title : first.replace(/\.$/, ''), action };
}

/** Fallo al guardar o eliminar, cuando la pantalla ya descartó los casos que explica con su propio texto. */
export const changeErrorMessage = (e: unknown, general: string) =>
  serverMessage(e) ?? failureMessage(e, general);
