import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError } from '@/lib/api/client';
import { getProfile } from '@/lib/api/users';

const user = { id: 'u1', name: 'Ana', email: 'ana@correo.com', photoUrl: null };

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('Adapter de usuarios', () => {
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

  it('consulta GET /usuarios/me con el token de la sesión y devuelve el usuario', async () => {
    fetchMock.mockResolvedValue(response(200, user));

    await expect(getProfile()).resolves.toEqual(user);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/users\/me$/);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('ante un 401 (por ejemplo, la cuenta ya no existe) cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );

    await expect(getProfile()).rejects.toBeInstanceOf(ApiError);
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('ante un 500 no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'error' }));

    await expect(getProfile()).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
