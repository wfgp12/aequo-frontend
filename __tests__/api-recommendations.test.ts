import { ApiError, NetworkError } from '@/lib/api/client';
import { registerSessionHandler } from '@/lib/api/authenticated';
import { getRecommendations } from '@/lib/api/recommendations';

// Contrato de GET /ahorro/recomendaciones (criterios/04-recomendaciones.md, CA-RF46-F30 a F33)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('adaptador de las recomendaciones de ahorro (GET /ahorro/recomendaciones)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  let sessionValid = true;

  const all = {
    period: '2026-09',
    recommendations: [
      { code: 'NO_GOAL', message: 'Todavía no defines tu meta.', data: { monthSavings: 80000.5 } },
      {
        code: 'EXPENSES_EXCEED_INCOME',
        message: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
        data: { ownIncome: 2200000, expenses: 2350000.45, excess: 150000.45 },
      },
      {
        code: 'GOAL_AT_RISK',
        message: 'Te faltan $ 250.000 para llegar a tu meta.',
        data: { goalAmount: 1500000, monthSavings: 1250000.1, missing: 249999.9 },
      },
      {
        code: 'CATEGORY_SPIKE',
        message: 'En Comida gastaste $ 120.000 más que el mes pasado.',
        data: {
          categoryId: '66a0b3c4d5e6f70012ab34cd',
          name: 'Comida',
          monthSpending: 320000.75,
          previousMonthSpending: 200000.5,
          increase: 120000.25,
          increasePercentage: 45.6789,
        },
      },
      {
        code: 'GOAL_MET',
        message: '¡Vas muy bien! Ya cubriste tu meta.',
        data: { goalAmount: 200000, monthSavings: 300000.2, surplus: 100000.2 },
      },
    ],
  };

  beforeEach(() => {
    fetchMock.mockReset();
    onSessionRejected.mockReset();
    sessionValid = true;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () =>
        ({
          resolvedOptions: () => ({ timeZone: 'America/Bogota' }),
        }) as unknown as Intl.DateTimeFormat,
    );
    registerSessionHandler({
      getSession: () =>
        sessionValid ? { accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 } : null,
      onSessionRejected,
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(() => registerSessionHandler(null));

  it('CA-RF46-F30 pide GET /ahorro/recomendaciones con solo el mes, el JWT y la zona del dispositivo, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, all));

    await getRecommendations('2026-09');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    const direction = new URL(url);
    expect(direction.pathname).toMatch(/\/savings\/recommendations$/);
    expect(direction.search).toBe('?month=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['X-Time-Zone']).toBe('America/Bogota');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  it('CA-RF46-F30 otro mes se pide en el mismo parámetro', async () => {
    fetchMock.mockResolvedValue(response(200, { period: '2025-12', recommendations: [] }));

    await getRecommendations('2025-12');

    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('?month=2025-12');
  });

  it('CA-RF46-F31 entrega los cinco códigos tal cual, con los decimales intactos y en el mismo orden', async () => {
    fetchMock.mockResolvedValue(response(200, all));

    const result = await getRecommendations('2026-09');

    expect(result).toEqual(all);
    expect(result.recommendations.map((r) => r.code)).toEqual([
      'NO_GOAL',
      'EXPENSES_EXCEED_INCOME',
      'GOAL_AT_RISK',
      'CATEGORY_SPIKE',
      'GOAL_MET',
    ]);
    expect(result.recommendations[1].data.expenses).toBe(2350000.45);
    expect(result.recommendations[3].data.increasePercentage).toBe(45.6789);
  });

  it('CA-RF46-F31 con la lista vacía entrega el periodo y una lista vacía', async () => {
    fetchMock.mockResolvedValue(response(200, { period: '2026-09', recommendations: [] }));

    await expect(getRecommendations('2026-09')).resolves.toEqual({
      period: '2026-09',
      recommendations: [],
    });
  });

  it('CA-RF46-F32 un código que el frontend no conoce no la rompe y llega intacto entre los demás', async () => {
    const withUnknown = {
      period: '2026-09',
      recommendations: [
        all.recommendations[1],
        { code: 'META_NUEVA', message: 'Algo nuevo.', data: { thing: 1 } },
        all.recommendations[4],
      ],
    };
    fetchMock.mockResolvedValue(response(200, withUnknown));

    await expect(getRecommendations('2026-09')).resolves.toEqual(withUnknown);
  });

  describe('errores del backend', () => {
    it('CA-RF46-F33 un 400 llega como ApiError con los mensajes unidos, su code y su action, y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        response(400, {
          statusCode: 400,
          message: ['mes debe tener el formato YYYY-MM', 'property foo should not exist'],
          code: 'VALIDATION_ERROR',
          action: 'Revisa los datos enviados',
        }),
      );

      const failure = getRecommendations('2026-9');

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({
        status: 400,
        message: 'mes debe tener el formato YYYY-MM, property foo should not exist',
        code: 'VALIDATION_ERROR',
        action: 'Revisa los datos enviados',
      });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 un 500 llega como ApiError con su código y su code, y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        response(500, { statusCode: 500, message: 'x', code: 'INTERNAL_ERROR' }),
      );

      const failure = getRecommendations('2026-09');

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 un 401 cierra la sesión y llega como ApiError 401', async () => {
      fetchMock.mockResolvedValue(
        response(401, { statusCode: 401, message: 'x', code: 'INVALID_SESSION' }),
      );

      await expect(getRecommendations('2026-09')).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it('CA-RF46-F33 sin respuesta del servidor llega un NetworkError', async () => {
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));

      await expect(getRecommendations('2026-09')).rejects.toBeInstanceOf(NetworkError);
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 una página que no es JSON (502 mientras el servidor arranca) llega como NetworkError', async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      });

      await expect(getRecommendations('2026-09')).rejects.toBeInstanceOf(NetworkError);
    });

    it('CA-RF46-F33 sin sesión no se llama al backend: se cierra la sesión y llega un ApiError 401', async () => {
      sessionValid = false;

      await expect(getRecommendations('2026-09')).rejects.toMatchObject({ status: 401 });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });
  });
});
