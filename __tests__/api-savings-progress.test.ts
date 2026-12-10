import { registerSessionHandler } from '@/lib/api/authenticated';
import { getSavingsProgress } from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';

// Contrato de GET /ahorro/progreso (criterios/04-ahorro-progreso.md, CA-RF22-F33 a F35)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('adaptador del progreso del ahorro (GET /ahorro/progreso)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const withGoal = {
    period: '2026-09',
    ownIncome: 2200000,
    expenses: 119802.13,
    monthSavings: 2080197.87,
    goal: {
      id: '66a0f1c2d3e4f5a6b7c8d9e0',
      goalType: 'PERCENTAGE',
      targetValue: 12.5,
      goalAmount: 287500,
    },
    available: 1792697.87,
    progressPercentage: 723.6138,
  };
  const withoutGoal = {
    period: '2026-09',
    ownIncome: 300000,
    expenses: 0,
    monthSavings: 300000,
    goal: null,
    available: 300000,
    progressPercentage: null,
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

  it('CA-RF22-F33 pide GET /ahorro/progreso con solo el mes, el JWT, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, withGoal));

    await getSavingsProgress('2026-09');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    const direction = new URL(url);
    expect(direction.pathname).toMatch(/\/savings\/progress$/);
    expect(direction.search).toBe('?month=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  it('CA-RF22-F33 otro mes se pide en el mismo parámetro', async () => {
    fetchMock.mockResolvedValue(response(200, withoutGoal));

    await getSavingsProgress('2025-12');

    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('?month=2025-12');
  });

  it('CA-RF22-F34 entrega la respuesta con meta tal cual, con los decimales intactos', async () => {
    fetchMock.mockResolvedValue(response(200, withGoal));

    const progress = await getSavingsProgress('2026-09');

    expect(progress).toEqual(withGoal);
    expect(progress.progressPercentage).toBe(723.6138);
    expect(progress.expenses).toBe(119802.13);
  });

  it('CA-RF22-F34 entrega la respuesta sin meta (meta y porcentaje null) sin cambiar nada', async () => {
    fetchMock.mockResolvedValue(response(200, withoutGoal));

    const progress = await getSavingsProgress('2026-09');

    expect(progress).toEqual(withoutGoal);
    expect(progress.goal).toBeNull();
    expect(progress.progressPercentage).toBeNull();
  });

  it('CA-RF22-F34 un porcentaje negativo o mayor a 100 llega sin tope', async () => {
    fetchMock.mockResolvedValue(response(200, { ...withGoal, progressPercentage: -125 }));
    await expect(getSavingsProgress('2026-09')).resolves.toMatchObject({
      progressPercentage: -125,
    });

    fetchMock.mockResolvedValue(response(200, { ...withGoal, progressPercentage: 166.6667 }));
    await expect(getSavingsProgress('2026-09')).resolves.toMatchObject({
      progressPercentage: 166.6667,
    });
  });

  describe('errores del backend', () => {
    it('CA-RF22-F35 un 400 llega como ApiError con los mensajes unidos y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        response(400, { message: ['mes debe tener el formato YYYY-MM', 'mes es obligatorio'] }),
      );

      const failure = getSavingsProgress('2026-9');

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({
        status: 400,
        message: 'mes debe tener el formato YYYY-MM, mes es obligatorio',
      });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('CA-RF22-F35 un 500 llega como ApiError con su código y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(response(500, { message: 'x' }));

      const failure = getSavingsProgress('2026-09');

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({ status: 500 });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('CA-RF22-F35 un 401 cierra la sesión', async () => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(getSavingsProgress('2026-09')).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it('CA-RF22-F35 sin respuesta del servidor llega un NetworkError', async () => {
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));

      await expect(getSavingsProgress('2026-09')).rejects.toBeInstanceOf(NetworkError);
      expect(onSessionRejected).not.toHaveBeenCalled();
    });
  });
});
