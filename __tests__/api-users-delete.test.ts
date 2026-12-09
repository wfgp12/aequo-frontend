import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError } from '@/lib/api/client';
import { deleteAccount } from '@/lib/api/users';

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('Adapter: eliminar la cuenta', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    onSessionRejected.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
      onSessionRejected,
    });
  });
  afterAll(() => registerSessionHandler(null));

  it('llama a DELETE /usuarios/me con el token, sin body, y acepta el 204 sin cuerpo', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      statusText: 'No Content',
      json: async () => {
        throw new SyntaxError('Unexpected end of JSON input');
      },
    });

    await expect(deleteAccount()).resolves.toBeNull();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/users\/me$/);
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('ante un 401 cierra la sesión y no hay nada que reintentar', async () => {
    fetchMock.mockResolvedValue(
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );

    await expect(deleteAccount()).rejects.toBeInstanceOf(ApiError);
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('ante un 500 (reintentable) no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'error' }));

    await expect(deleteAccount()).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
