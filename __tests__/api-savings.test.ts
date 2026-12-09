import { registerSessionHandler } from '@/lib/api/authenticated';
import { updateGoal, createGoal, deleteGoal, getMonthGoal } from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';

// Contrato de /ahorro/metas (criterios/04-ahorro-meta.md, CA-RF21-F46 a F50)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

// 204: el backend responde sin cuerpo, así que leerlo como JSON falla
const withoutBody = {
  ok: true,
  status: 204,
  statusText: 'No Content',
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
};

describe('adaptador de la meta de ahorro (/ahorro/metas)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
  const goal = {
    id: '66a0f1c2d3e4f5a6b7c8d9e0',
    goalType: 'FIXED_AMOUNT' as const,
    targetValue: 1500000,
    period: '2026-09',
    actualSavings: 0,
    createdAt: '2026-09-17T15:00:00.000Z',
    updatedAt: '2026-09-17T15:00:00.000Z',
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

  describe('obtenerMetaDelMes', () => {
    it('CA-RF21-F46 pide GET /ahorro/metas con el mes en desde y hasta, el JWT y sin cuerpo', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [goal] }));

      await getMonthGoal('2026-09');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(/\/savings\/goals$/);
      expect(direction.search).toBe('?from=2026-09&to=2026-09');
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF21-F46 entrega la meta tal cual la responde el backend, sin cambiar ni redondear nada', async () => {
      const withDecimals = {
        ...goal,
        goalType: 'PERCENTAGE' as const,
        targetValue: 12.555,
        actualSavings: 33.333,
      };
      fetchMock.mockResolvedValue(response(200, { items: [withDecimals] }));

      await expect(getMonthGoal('2026-09')).resolves.toEqual(withDecimals);
    });

    it('CA-RF21-F46 si no hay meta del mes (items vacío) entrega null', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await expect(getMonthGoal('2026-09')).resolves.toBeNull();
    });

    it('CA-RF21-F46 otro mes se pide en desde y hasta', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await getMonthGoal('2025-12');

      expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('?from=2025-12&to=2025-12');
    });
  });

  describe('crearMeta', () => {
    const data = { goalType: 'FIXED_AMOUNT' as const, targetValue: 1500000, period: '2026-09' };

    it('CA-RF21-F47 envía POST /ahorro/metas con el JWT, la clave en el header y solo tipoMeta, valorObjetivo y periodo en el cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, goal));

      await expect(createGoal(data, key)).resolves.toEqual(goal);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/savings\/goals$/);
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(data);
      expect(init.body).not.toContain(key);
    });

    it('CA-RF21-F47 el valor del porcentaje viaja como número, no como texto', async () => {
      fetchMock.mockResolvedValue(
        response(201, { ...goal, goalType: 'PERCENTAGE', targetValue: 12.5 }),
      );

      await createGoal({ goalType: 'PERCENTAGE', targetValue: 12.5, period: '2026-09' }, key);

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({ goalType: 'PERCENTAGE', targetValue: 12.5, period: '2026-09' });
      expect(typeof body.targetValue).toBe('number');
    });

    it('CA-RF21-F47 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una acción nueva', async () => {
      fetchMock.mockResolvedValue(response(201, goal));
      const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';

      await createGoal(data, key);
      await createGoal(data, key);
      await createGoal(data, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });
  });

  describe('actualizarMeta', () => {
    const changes = { goalType: 'PERCENTAGE' as const, targetValue: 20 };

    it('CA-RF21-F48 envía PATCH /ahorro/metas/:id con el JWT, sin clave y solo tipoMeta y valorObjetivo en el cuerpo', async () => {
      const updated = { ...goal, ...changes };
      fetchMock.mockResolvedValue(response(200, updated));

      await expect(updateGoal(goal.id, changes)).resolves.toEqual(updated);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(new RegExp(`/savings/goals/${goal.id}$`));
      expect(init.method).toBe('PATCH');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(JSON.parse(init.body)).toEqual(changes);
    });
  });

  describe('eliminarMeta', () => {
    it('CA-RF21-F49 envía DELETE /ahorro/metas/:id con el JWT, sin cuerpo y sin clave, y termina con el 204 sin entregar nada', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      // Con 204 no hay nada que devolver: basta con que no falle
      await deleteGoal(goal.id);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(new RegExp(`/savings/goals/${goal.id}$`));
      expect(init.method).toBe('DELETE');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });
  });

  describe('errores del backend (las cuatro funciones)', () => {
    const calls: [string, () => Promise<unknown>][] = [
      ['obtenerMetaDelMes', () => getMonthGoal('2026-09')],
      [
        'crearMeta',
        () =>
          createGoal({ goalType: 'FIXED_AMOUNT', targetValue: 1500000, period: '2026-09' }, key),
      ],
      ['actualizarMeta', () => updateGoal(goal.id, { goalType: 'FIXED_AMOUNT', targetValue: 1 })],
      ['eliminarMeta', () => deleteGoal(goal.id)],
    ];

    it.each(calls)(
      'CA-RF21-F50 %s une los mensajes del 400 y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(400, {
            message: ['valorObjetivo debe ser mayor que 0', 'tipoMeta debe ser un valor válido'],
          }),
        );

        await expect(call()).rejects.toMatchObject({
          status: 400,
          message: 'targetValue debe ser mayor que 0, goalType debe ser un valor válido',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(calls)(
      'CA-RF21-F50 %s: el 404 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(404, { message: 'Meta de ahorro no encontrada' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 404,
          message: 'Meta de ahorro no encontrada',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(calls)(
      'CA-RF21-F50 %s: el 409 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(409, { message: 'Ya existe una meta de ahorro para ese mes' }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 409,
          message: 'Ya existe una meta de ahorro para ese mes',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(calls.flatMap(([name, call]) => [422, 500].map((s) => [name, s, call] as const)))(
      'CA-RF21-F50 %s: un %s llega como ApiError con su código y no cierra la sesión',
      async (_name, status, call) => {
        fetchMock.mockResolvedValue(response(status, { message: 'x' }));

        await expect(call()).rejects.toMatchObject({ status });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(calls)('CA-RF21-F50 %s: ante un 401 cierra la sesión', async (_name, call) => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(call()).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it.each(calls)(
      'CA-RF21-F50 %s: sin respuesta del servidor llega un NetworkError',
      async (_name, call) => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(call()).rejects.toBeInstanceOf(NetworkError);
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );
  });
});
