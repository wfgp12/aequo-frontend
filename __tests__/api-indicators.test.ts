import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators, getIndicatorsRange } from '@/lib/api/indicators';

// Contrato de indicadores (coordination/contracts/indicadores.md) visto desde el adaptador: por mes
// (criteria/07-indicators.md, CA-RF43-F24 a F28) y por rango con `from` y `to` (criteria/07-indicators-rango.md,
// CA-RF43-F29 a F32). El backend se simula con `fetch`.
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

// --- Por rango: GET /indicators?from&to (contrato, «Ampliación … rango con from y to») ---

const RANGE_BODY = {
  from: '2026-07-01',
  to: '2026-09-17',
  ownIncome: 10500000.4,
  deductedContributions: 255660,
  netOwnIncome: 10244340.4,
  borrowedMoney: 0,
  expenses: 7300000,
  savings: 2944340.4,
  committedPercentage: 71.26,
  savedPercentage: null,
};

describe('adaptador de indicadores: getIndicatorsRange', () => {
  it('CA-RF43-F29 hace GET /indicators?from=…&to=… con las dos fechas, el JWT, la zona horaria, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, RANGE_BODY));

    await getIndicatorsRange('2026-07-01', '2026-09-17');

    expect(request().route).toBe('GET /indicators?from=2026-07-01&to=2026-09-17');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().headers['Idempotency-Key']).toBeUndefined();
    expect(request().body).toBeUndefined();
  });

  it('CA-RF43-F29 cada fecha va en su parámetro, sin month, y otras fechas cambian la URL', async () => {
    fetchMock.mockResolvedValue(response(200, RANGE_BODY));

    await getIndicatorsRange('2025-10-01', '2026-09-30');

    const { route } = request();
    expect(route).toBe('GET /indicators?from=2025-10-01&to=2026-09-30');
    expect(route).not.toContain('month');
    expect(new URLSearchParams(route.split('?')[1]).get('from')).toBe('2025-10-01');
    expect(new URLSearchParams(route.split('?')[1]).get('to')).toBe('2026-09-30');
  });

  it('CA-RF43-F30 entrega las diez claves tal cual: from y to en lugar de period, sin redondear y con el null como null', async () => {
    fetchMock.mockResolvedValue(response(200, RANGE_BODY));

    const result = await getIndicatorsRange('2026-07-01', '2026-09-17');

    expect(result).toEqual(RANGE_BODY);
    expect(Object.keys(result).sort()).toEqual(Object.keys(RANGE_BODY).sort());
    expect(Object.keys(result)).toHaveLength(10);
    expect(result).not.toHaveProperty('period');
    expect(result.ownIncome).toBe(10500000.4);
    expect(result.savedPercentage).toBeNull();
  });

  it('CA-RF43-F30 un rango sin datos llega con ceros y los dos porcentajes null', async () => {
    const empty = {
      ...RANGE_BODY,
      ownIncome: 0,
      deductedContributions: 0,
      netOwnIncome: 0,
      expenses: 0,
      savings: 0,
      committedPercentage: null,
    };
    fetchMock.mockResolvedValue(response(200, empty));

    const result = await getIndicatorsRange('2030-01-01', '2030-03-31');

    expect(result).toEqual(empty);
    expect(result.committedPercentage).toBeNull();
    expect(result.savedPercentage).toBeNull();
  });

  it('CA-RF43-F31 un VALIDATION_ERROR (por ejemplo, más de 120 meses) llega como ApiError con su estado, su code y el message ya unido', async () => {
    fetchMock.mockResolvedValue(
      response(400, {
        message: ['from y to no pueden abarcar más de 120 meses', 'property foo should not exist'],
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      }),
    );

    const failure = await getIndicatorsRange('2010-01-01', '2026-09-17').catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect((failure as ApiError).message).toContain('más de 120 meses');
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF43-F31 un 500 llega como ApiError; sin conexión y una respuesta que no es JSON, como NetworkError', async () => {
    fetchMock.mockResolvedValueOnce(
      response(500, { message: 'x', code: 'INTERNAL_ERROR', statusCode: 500 }),
    );
    const failure = await getIndicatorsRange('2026-07-01', '2026-09-17').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });

    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(getIndicatorsRange('2026-07-01', '2026-09-17')).rejects.toBeInstanceOf(
      NetworkError,
    );

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });
    await expect(getIndicatorsRange('2026-07-01', '2026-09-17')).rejects.toBeInstanceOf(
      NetworkError,
    );
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF43-F32 un 401 INVALID_SESSION cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(
      response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }),
    );

    await expect(getIndicatorsRange('2026-07-01', '2026-09-17')).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_SESSION',
    });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF43-F32 sin sesión, o con la sesión vencida, no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });
    await expect(getIndicatorsRange('2026-07-01', '2026-09-17')).rejects.toMatchObject({
      status: 401,
    });
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });
    await expect(getIndicatorsRange('2026-07-01', '2026-09-17')).rejects.toMatchObject({
      status: 401,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(2);
  });

  it('CA-RF43-F24 el adaptador por mes no cambia: sigue pidiendo ?month= y no usa from ni to', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    await getIndicators('2026-12');

    expect(request().route).toBe('GET /indicators?month=2026-12');
    expect(request().route).not.toContain('from=');
  });
});
