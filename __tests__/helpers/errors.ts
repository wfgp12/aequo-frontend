import { ApiError } from '@/lib/api/client';
import { screen } from '@testing-library/react-native';

// Ayudas de las pruebas de los códigos de error (criteria/08-codigos-de-error.md). No son pruebas: Jest solo corre
// los archivos *.test.ts(x).

/**
 * El error que entrega el adaptador cuando el backend responde con `code` (y a veces `action`). Los campos se
 * asignan por fuera para no fijar la firma del constructor de `ApiError`.
 */
export const withCode = (
  status: number,
  code: string,
  message = 'mensaje del servidor',
  action?: string,
) => Object.assign(new ApiError(status, message), { code, action });

// Un caso para el que ninguna pantalla de la app tiene texto propio (CA-RNF04-18)
const MESSAGE = 'Esa deuda tiene abonos y no se puede quitar.';
const ACTION = 'Elimina primero los abonos de esa deuda.';
export const unknown = (status = 409) => withCode(status, 'DEBT_HAS_PAYMENTS', MESSAGE, ACTION);
export const unknownWithoutAction = (status = 409) => withCode(status, 'ALGO_NUEVO', MESSAGE);
/** La alerta del error, no el aviso de posible guardado que puede acompañarla (CA-RF06-150). */
export const ERROR_ALERT = { name: /^(?!Puede que ya se haya guardado)/ };
/** Tras un rechazo claro no puede colarse el aviso junto a la alerta que se mira (CA-RF06-153). */
export function expectNoDoubtAfter(failure: Error) {
  const { status, code } = failure as ApiError;
  const unconfirmed =
    !(failure instanceof ApiError) || status >= 500 || /^IDEMPOTENCY_/.test(code ?? '');
  if (!unconfirmed) {
    expect(screen.queryByText(/Puede que ya se haya guardado|It may already be saved/)).toBeNull();
  }
}
/** El aviso único: el `message` y debajo el `action`, sin nada más. */
export const MESSAGE_AND_ACTION =
  /^Esa deuda tiene abonos y no se puede quitar\.\s*Elimina primero los abonos de esa deuda\.$/;
export const ONLY_MESSAGE = MESSAGE;

/** Un 4xx sin catalogar, con el `message` en inglés. */
export const httpError = () => withCode(429, 'HTTP_ERROR', 'ThrottlerException: Too Many Requests');

/** Fallos que se explican con el texto general de la pantalla, nunca con lo que manda el servidor (CA-16 y CA-17). */
export const WITH_GENERAL_TEXT: [string, string, ApiError][] = [
  [
    'CA-RNF04-16',
    'VALIDATION_ERROR',
    withCode(
      400,
      'VALIDATION_ERROR',
      'monto must be a positive number, property foo should not exist',
      'Revisa los datos marcados',
    ),
  ],
  ['CA-RNF04-17', 'HTTP_ERROR', httpError()],
  [
    'CA-RNF04-17',
    'INTERNAL_ERROR',
    withCode(500, 'INTERNAL_ERROR', 'Internal server error', 'Inténtalo de nuevo en unos minutos'),
  ],
];

/** Una dirección que no existe: es un 404, pero no significa que algo se haya eliminado (CA-RNF04-15). */
export const routeNotFound = () =>
  withCode(404, 'ROUTE_NOT_FOUND', 'Cannot DELETE /ruta-que-no-existe');

/** Lo que el usuario nunca debe leer (CA-RNF04-19). */
export const CODES_AND_JARGON =
  /[A-Z]{2,}_[A-Z_]+|(?<![\d.,])(?:400|401|403|404|409|422|429|500|502|503)(?![\d.,])|[Ii]dempoten|payload|\bnull\b|undefined|ApiError|NetworkError/;
