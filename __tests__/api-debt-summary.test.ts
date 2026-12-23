import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getDebtSummary } from '@/lib/api/debt-summary';

// Contrato de GET /debt-summary (coordination/contracts/deuda-tarjetas.md, sección 1) visto desde el adaptador
// (criteria/05-card-debt.md, CA-RF48-F01 a F03). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const fetchMock = jest.fn();
const onSessionRejected = jest.fn();

const BODY = { cards: 2428233.68186937, loans: 2820000, total: 5248233.68186937 };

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

describe('adaptador de la deuda pendiente: getDebtSummary', () => {
  it('CA-RF48-F01 hace GET /debt-summary sin parámetros, con el JWT y la zona horaria, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    await getDebtSummary();

    expect(request().route).toBe('GET /debt-summary');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().headers['Idempotency-Key']).toBeUndefined();
    expect(request().body).toBeUndefined();
  });

  it('CA-RF48-F02 entrega las tres cifras tal cual, sin redondear, sin sumar y sin claves de más', async () => {
    fetchMock.mockResolvedValue(response(200, BODY));

    const result = await getDebtSummary();

    expect(result).toEqual(BODY);
    expect(Object.keys(result).sort()).toEqual(['cards', 'loans', 'total']);
    expect(result.cards).toBe(2428233.68186937);
    expect(result.total).toBe(5248233.68186937);
  });

  it('CA-RF48-F02 con todo en cero entrega ceros', async () => {
    fetchMock.mockResolvedValue(response(200, { cards: 0, loans: 0, total: 0 }));

    await expect(getDebtSummary()).resolves.toEqual({ cards: 0, loans: 0, total: 0 });
  });

  it('CA-RF48-F03 un 500 INTERNAL_ERROR llega como ApiError con su estado y su code', async () => {
    fetchMock.mockResolvedValue(
      response(500, { message: 'x', code: 'INTERNAL_ERROR', statusCode: 500 }),
    );

    const failure = await getDebtSummary().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF48-F03 un 400 por zona horaria inválida llega como ApiError 400', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: 'X-Time-Zone inválida', code: 'VALIDATION_ERROR', statusCode: 400 }),
    );

    await expect(getDebtSummary()).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF48-F03 sin conexión llega como NetworkError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getDebtSummary()).rejects.toBeInstanceOf(NetworkError);
  });

  it('CA-RF48-F03 una respuesta que no es JSON llega como NetworkError', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });

    await expect(getDebtSummary()).rejects.toBeInstanceOf(NetworkError);
  });

  it('CA-RF48-F03 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(
      response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }),
    );

    await expect(getDebtSummary()).rejects.toMatchObject({ status: 401, code: 'INVALID_SESSION' });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-F03 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getDebtSummary()).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });
});
