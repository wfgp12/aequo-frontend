import { registerSessionHandler, authenticatedRequest } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const SESSION_VALID = { accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 };
const ERROR_401 = { statusCode: 401, message: 'Sesión inválida o vencida', error: 'Unauthorized' };

describe('Cliente autenticado (guard de sesión del frontend)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  let session: { accessToken: string; expiresAt: number } | null;

  beforeEach(() => {
    fetchMock.mockReset();
    onSessionRejected.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    session = SESSION_VALID;
    registerSessionHandler({ getSession: () => session, onSessionRejected });
  });
  afterAll(() => registerSessionHandler(null));

  it('adjunta Authorization: Bearer con el JWT de la sesión y devuelve la respuesta', async () => {
    fetchMock.mockResolvedValue(response(200, { id: 'u1' }));

    await expect(authenticatedRequest('/users/me')).resolves.toEqual({ id: 'u1' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/users\/me$/);
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('respeta el método y el body de la llamada', async () => {
    fetchMock.mockResolvedValue(response(200, {}));
    await authenticatedRequest('/transactions', { method: 'POST', body: { value: 1000 } });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ value: 1000 });
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('ante un 401 cierra la sesión local y relanza el error', async () => {
    fetchMock.mockResolvedValue(response(401, ERROR_401));

    const error = await authenticatedRequest('/users/me').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Sesión inválida o vencida' });
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('sin sesión no llama al backend y la rechaza como 401', async () => {
    session = null;

    await expect(authenticatedRequest('/users/me')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('con la sesión vencida localmente no llama al backend y la rechaza como 401', async () => {
    session = { accessToken: 'jwt-viejo', expiresAt: Date.now() - 1 };

    await expect(authenticatedRequest('/users/me')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it.each([400, 404, 500])('un %i no cierra la sesión', async (status) => {
    fetchMock.mockResolvedValue(response(status, { message: 'error' }));

    await expect(authenticatedRequest('/users/me')).rejects.toMatchObject({ status });

    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('una falla de red no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(authenticatedRequest('/users/me')).rejects.toBeInstanceOf(NetworkError);

    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('sin manejador registrado también rechaza sin llamar al backend', async () => {
    registerSessionHandler(null);

    await expect(authenticatedRequest('/users/me')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
