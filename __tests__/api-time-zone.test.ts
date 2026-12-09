import { ApiError, request } from '@/lib/api/client';

// criterios/03-zona-horaria.md (RF-13): el cliente HTTP le dice al backend en qué zona está la persona.
describe('cliente HTTP: header X-Zona-Horaria', () => {
  const fetchMock = jest.fn();
  let zoneOfDevice: string | undefined;

  const headersOf = (call = 0) => fetchMock.mock.calls[call][1].headers as Record<string, string>;

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    zoneOfDevice = 'America/Bogota';
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () =>
        ({
          resolvedOptions: () => ({ timeZone: zoneOfDevice }),
        }) as unknown as Intl.DateTimeFormat,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('CA-RF13-01 una consulta con sesión lleva la zona del dispositivo tal cual', async () => {
    await request('/reports/period', { token: 'jwt' });

    expect(headersOf()['X-Time-Zone']).toBe('America/Bogota');
    expect(headersOf().Authorization).toBe('Bearer jwt');
  });

  it('CA-RF13-01 el valor no se transforma (mayúsculas, espacios y guiones se envían como llegan)', async () => {
    zoneOfDevice = 'America/Argentina/Buenos_Aires';
    await request('/reports/categories', { token: 'jwt' });

    expect(headersOf()['X-Time-Zone']).toBe('America/Argentina/Buenos_Aires');
  });

  it('CA-RF13-02 las peticiones sin sesión también llevan la zona y no llevan Authorization', async () => {
    await request('/auth/google', { method: 'POST', body: { idToken: 'x' } });

    expect(headersOf()['X-Time-Zone']).toBe('America/Bogota');
    expect(headersOf()).not.toHaveProperty('Authorization');
  });

  it.each(['POST', 'PATCH', 'DELETE'] as const)(
    'CA-RF13-03 una petición %s con sesión también lleva la zona',
    async (method) => {
      await request('/transactions/t1', {
        method,
        body: method === 'DELETE' ? undefined : { amount: 1 },
        token: 'jwt',
      });

      expect(headersOf()['X-Time-Zone']).toBe('America/Bogota');
    },
  );

  it('CA-RF13-04 convive con Authorization, Content-Type e Idempotency-Key sin pisarlos', async () => {
    const key = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

    await request('/transactions', {
      method: 'POST',
      body: { amount: 45000 },
      token: 'jwt',
      idempotencyKey: key,
    });

    expect(headersOf()).toEqual({
      Authorization: 'Bearer jwt',
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
      'X-Time-Zone': 'America/Bogota',
    });
  });

  it.each([
    ['vacía', ''],
    ['indefinida', undefined],
  ])(
    'CA-RF13-05 si la zona del dispositivo viene %s, el header se omite y la llamada funciona',
    async (_name, zone) => {
      zoneOfDevice = zone;
      fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) });

      const response = await request('/reports/period', { token: 'jwt' });

      expect(response).toEqual({ ok: true });
      expect(headersOf()).not.toHaveProperty('X-Time-Zone');
      expect(Object.values(headersOf())).not.toContain('undefined');
      expect(headersOf()).toEqual({
        Authorization: 'Bearer jwt',
        'Content-Type': 'application/json',
      });
    },
  );

  it('CA-RF13-06 si la zona cambia sin reiniciar, la petición nueva lleva la zona vigente', async () => {
    await request('/reports/period', { token: 'jwt' });
    zoneOfDevice = 'America/Mexico_City';
    await request('/reports/period', { token: 'jwt' });

    expect(headersOf(0)['X-Time-Zone']).toBe('America/Bogota');
    expect(headersOf(1)['X-Time-Zone']).toBe('America/Mexico_City');
  });

  it('CA-RF13-07 un 400 por zona inválida llega como ApiError con los mensajes unidos, sin reintentar', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      json: async () => ({
        statusCode: 400,
        message: ['X-Time-Zone debe ser una zona horaria IANA válida'],
      }),
    });

    const error = await request('/reports/period', { token: 'jwt' }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      message: 'X-Time-Zone debe ser una zona horaria IANA válida',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
