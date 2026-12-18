import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators } from '@/lib/api/indicators';

// Contrato de indicadores del mes (coordination/contracts/indicadores.md) visto desde el adaptador
// (criteria/07-indicators.md, CA-RF43-F24 a F28). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const fetchMock = jest.fn();
const onSessionRejected = jest.fn();

const BODY = {
  period: '2026-12',
  ownIncome: 3500000.4,
  deductedContributions: 255660,
  netOwnIncome: 3244340,
  borrowedMoney: 1000000,
  expenses: 2000000,
  savings: 1244340,
  committedPercentage: 61.648,
  savedPercentage: null,
};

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

const request = () => {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  const { pathname, search } = new URL(url);
  return {
    route: `${init.method} ${pathname}${search}`,
    headers: init.headers as Record<string, string>,
    body: init.body,
  };
};

describe('adaptador de indicadores: getIndicators', () => {
  it('CA-RF43-F24 con un mes hace GET /indicators?month con el JWT, la zona horaria, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    await getIndicators('2026-12');

    expect(request().route).toBe('GET /indicators?month=2026-12');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().headers['Idempotency-Key']).toBeUndefined();
    expect(request().body).toBeUndefined();
  });

  it('CA-RF43-F25 sin mes hace GET /indicators sin parámetros de consulta', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    await getIndicators();

    expect(request().route).toBe('GET /indicators');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
  });

  it('CA-RF43-F26 entrega las nueve claves tal cual, sin redondear y con el null como null', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    const result = await getIndicators('2026-12');

    expect(result).toEqual(BODY);
    expect(Object.keys(result).sort()).toEqual(Object.keys(BODY).sort());
    expect(result.ownIncome).toBe(3500000.4);
    expect(result.savedPercentage).toBeNull();
  });

  it('CA-RF43-F27 un VALIDATION_ERROR llega como ApiError con su estado, su code y el message ya unido', async () => {
    fetchMock.mockResolvedValue(
      response(400, {
        message: ['month must be a valid month', 'property foo should not exist'],
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      }),
    );

    const failure = await getIndicators('2026-13').catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect((failure as ApiError).message).toContain('month must be a valid month');
    expect((failure as ApiError).message).toContain('property foo should not exist');
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF43-F27 un 500 INTERNAL_ERROR llega como ApiError con su estado', async () => {
    fetchMock.mockResolvedValue(
      response(500, { message: 'x', code: 'INTERNAL_ERROR', statusCode: 500 }),
    );

    const failure = await getIndicators('2026-12').catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF43-F27 sin conexión llega como NetworkError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getIndicators('2026-12')).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF43-F27 una respuesta que no es JSON (un 502 del hosting) llega como NetworkError', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });

    await expect(getIndicators('2026-12')).rejects.toBeInstanceOf(NetworkError);
  });

  it('CA-RF43-F28 un 401 INVALID_SESSION cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(
      response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }),
    );

    await expect(getIndicators('2026-12')).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_SESSION',
    });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF43-F28 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getIndicators('2026-12')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF43-F28 con la sesión vencida localmente no llama al backend', async () => {
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });

    await expect(getIndicators('2026-12')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });
});
