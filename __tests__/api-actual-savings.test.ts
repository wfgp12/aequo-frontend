import { registerSessionHandler } from '@/lib/api/authenticated';
import { saveActualSavings, getCumulativeSavings, type CumulativeSavings } from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';

// Contrato de GET /ahorro/acumulado y de PATCH /ahorro/metas/:id con `actualSavings`
// (criterios/04-ahorro-real.md, CA-RF23-F32 a F34)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const GOAL_ID = '66a0f1c2d3e4f5a6b7c8d9e0';
const goal = {
  id: GOAL_ID,
  goalType: 'FIXED_AMOUNT' as const,
  targetValue: 1500000,
  period: '2026-08',
  actualSavings: 320000,
  createdAt: '2026-08-01T15:00:00.000Z',
  updatedAt: '2026-09-17T15:00:00.000Z',
};
// Como responde el backend: de la meta más antigua a la más reciente, sin redondear y sin el id de la meta
const cumulative: CumulativeSavings = {
  total: 170000.4,
  months: [
    { period: '2026-06', actualSavings: 250000.4, cumulative: 250000.4 },
    { period: '2026-08', actualSavings: -80000, cumulative: 170000.4 },
  ],
};

describe('adaptador del ahorro anotado (lib/api/ahorro)', () => {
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

  it('CA-RF23-F32 obtenerAhorroAcumulado pide GET /ahorro/acumulado con solo "hasta", el JWT, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, cumulative));

    await getCumulativeSavings('2026-09');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    const direction = new URL(url);
    expect(direction.pathname).toMatch(/\/savings\/cumulative$/);
    expect(direction.search).toBe('?to=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  it.each([
    ['con meses, decimales, negativos y en el mismo orden', cumulative],
    ['sin metas', { total: 0, months: [] }],
  ])(
    'CA-RF23-F32 obtenerAhorroAcumulado entrega la respuesta tal como llega (%s)',
    async (_case, body) => {
      fetchMock.mockResolvedValue(response(200, JSON.parse(JSON.stringify(body))));

      await expect(getCumulativeSavings('2026-09')).resolves.toEqual(body);
    },
  );

  it.each([320000, 0])(
    'CA-RF23-F33 guardarAhorroReal(id, %s) envía PATCH /ahorro/metas/:id con solo ahorroReal, sin clave, y entrega la meta',
    async (value) => {
      const saved = { ...goal, actualSavings: value };
      fetchMock.mockResolvedValue(response(200, saved));

      await expect(saveActualSavings(GOAL_ID, value)).resolves.toEqual(saved);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/savings/goals/${GOAL_ID}$`));
      expect(new URL(url).search).toBe('');
      expect(init.method).toBe('PATCH');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      // Número, no texto, y nada más en el cuerpo
      expect(JSON.parse(init.body)).toStrictEqual({ actualSavings: value });
    },
  );

  const calls: [string, () => Promise<unknown>][] = [
    ['obtenerAhorroAcumulado', () => getCumulativeSavings('2026-09')],
    ['guardarAhorroReal', () => saveActualSavings(GOAL_ID, 320000)],
  ];

  it.each(calls.flatMap(([n, call]) => [400, 404, 500].map((s) => [n, s, call] as const)))(
    'CA-RF23-F34 %s: un %s llega como ApiError con su código y no cierra la sesión',
    async (_name, status, call) => {
      fetchMock.mockResolvedValue(response(status, { message: 'x' }));

      const failure = call();

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({ status });
      expect(onSessionRejected).not.toHaveBeenCalled();
    },
  );

  it.each(calls)('CA-RF23-F34 %s: ante un 401 cierra la sesión', async (_name, call) => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(call()).rejects.toMatchObject({ status: 401 });
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it.each(calls)(
    'CA-RF23-F34 %s: sin respuesta del servidor llega un NetworkError',
    async (_name, call) => {
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));

      await expect(call()).rejects.toBeInstanceOf(NetworkError);
      expect(onSessionRejected).not.toHaveBeenCalled();
    },
  );
});
