import { ApiError, NetworkError } from '@/lib/api/client';
import { isKeyExpired, isUnconfirmedFailure } from '@/lib/domain/drafts';

// Las dos reglas de dinero del borrador (criteria/14-borrador-registro.md, CA-RF06-102 a 105, issue #145).
const HOUR = 3600_000;

it('CA-RF06-105 la clave deja de reutilizarse a las 23 horas justas del primer envío', () => {
  expect(isKeyExpired(1000, 1000)).toBe(false);
  expect(isKeyExpired(1000, 1000 + 23 * HOUR - 1)).toBe(false);
  expect(isKeyExpired(1000, 1000 + 23 * HOUR)).toBe(true);
});

it.each([
  ['sin conexión', new NetworkError()],
  ['500', new ApiError(500, 'x')],
  ['503', new ApiError(503, 'x')],
  ['409 en proceso', new ApiError(409, 'x', 'IDEMPOTENCY_IN_PROGRESS')],
  ['clave ya usada', new ApiError(422, 'x', 'IDEMPOTENCY_KEY_REUSED')],
])('CA-RF06-102 %s es un envío sin confirmar', (_case, error) => {
  expect(isUnconfirmedFailure(error)).toBe(true);
});

it.each([
  ['400', new ApiError(400, 'x', 'VALIDATION_ERROR')],
  ['401', new ApiError(401, 'x')],
  ['404', new ApiError(404, 'x', 'CATEGORY_NOT_FOUND')],
  ['422 de validación', new ApiError(422, 'x', 'VALIDATION_ERROR')],
])('CA-RF06-103 %s es un rechazo claro', (_case, error) => {
  expect(isUnconfirmedFailure(error)).toBe(false);
});
