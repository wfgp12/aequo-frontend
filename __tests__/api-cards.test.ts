import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateFixedCharge,
  updateCard,
  createFixedCharge,
  createCard,
  deleteFixedCharge,
  deleteCard,
  listFixedCharges,
  listCards,
} from '@/lib/api/cards';

// Contrato de /tarjetas y /tarjetas/:tarjetaId/cargos (criterios/05-tarjetas-pantallas.md,
// CA-RF24-F52 a F56 y CA-RF29-F42 a F46)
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

describe('adaptador de tarjetas y cargos fijos (/tarjetas)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
  const CARD_ID = '66a0b3c4d5e6f70012ab34cd';
  const CHARGE_ID = '66a1b3c4d5e6f70012ab34ce';
  const card = {
    id: CARD_ID,
    name: 'Visa Bancolombia',
    effectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: true,
    createdAt: '2026-09-17T15:00:00.000Z',
    updatedAt: '2026-09-17T15:00:00.000Z',
  };
  const charge = {
    id: CHARGE_ID,
    cardId: CARD_ID,
    description: 'Netflix',
    value: 45000,
    active: true,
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

  describe('listarTarjetas', () => {
    it('CA-RF24-F52 pide GET /tarjetas con el JWT y sin cuerpo', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [card] }));

      await listCards();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(/\/cards$/);
      expect(direction.search).toBe('');
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF24-F52 entrega las tarjetas tal cual, sin redondear ni reordenar', async () => {
      const other = { ...card, id: 'otra', name: 'Amex', effectiveAnnualRate: 0.29213 };
      const items = [other, card];
      fetchMock.mockResolvedValue(response(200, { items }));

      await expect(listCards()).resolves.toEqual(items);
    });

    it('CA-RF24-F52 si no hay tarjetas ({ items: [] }) entrega []', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await expect(listCards()).resolves.toEqual([]);
    });
  });

  describe('crearTarjeta', () => {
    const data = {
      name: 'Visa Bancolombia',
      effectiveAnnualRate: 0.2921,
      interestFreeSingleInstallment: true,
    };

    it('CA-RF24-F53 envía POST /tarjetas con el JWT, la clave en el header y solo nombre, tasaEA y cuotaUnicaSinInteres en el cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, card));

      await expect(createCard(data, key)).resolves.toEqual(card);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(/\/cards$/);
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(data);
      expect(Object.keys(JSON.parse(init.body)).sort()).toEqual([
        'effectiveAnnualRate',
        'interestFreeSingleInstallment',
        'name',
      ]);
      expect(init.body).not.toContain(key);
    });

    it('CA-RF24-F53 la tasa viaja como número y el interruptor apagado como false', async () => {
      fetchMock.mockResolvedValue(response(201, card));

      await createCard(
        { name: 'Amex', effectiveAnnualRate: 0, interestFreeSingleInstallment: false },
        key,
      );

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({
        name: 'Amex',
        effectiveAnnualRate: 0,
        interestFreeSingleInstallment: false,
      });
      expect(typeof body.effectiveAnnualRate).toBe('number');
    });

    it('CA-RF24-F53 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una acción nueva', async () => {
      fetchMock.mockResolvedValue(response(201, card));
      const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';

      await createCard(data, key);
      await createCard(data, key);
      await createCard(data, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });
  });

  describe('actualizarTarjeta', () => {
    it('CA-RF24-F54 envía PATCH /tarjetas/:id con el JWT, sin clave y solo los campos recibidos', async () => {
      const updated = { ...card, effectiveAnnualRate: 0.315 };
      fetchMock.mockResolvedValue(response(200, updated));

      await expect(updateCard(CARD_ID, { effectiveAnnualRate: 0.315 })).resolves.toEqual(updated);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/cards/${CARD_ID}$`));
      expect(init.method).toBe('PATCH');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(JSON.parse(init.body)).toEqual({ effectiveAnnualRate: 0.315 });
    });

    it('CA-RF24-F54 con varios campos los envía todos y con uno solo, nada más', async () => {
      fetchMock.mockResolvedValue(response(200, card));

      await updateCard(CARD_ID, { name: 'Visa Oro', interestFreeSingleInstallment: false });
      await updateCard(CARD_ID, { name: 'Visa Oro' });

      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        name: 'Visa Oro',
        interestFreeSingleInstallment: false,
      });
      expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: 'Visa Oro' });
    });
  });

  describe('eliminarTarjeta', () => {
    it('CA-RF24-F55 envía DELETE /tarjetas/:id con el JWT, sin cuerpo y sin clave, y termina con el 204 sin entregar nada', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      await expect(deleteCard(CARD_ID)).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/cards/${CARD_ID}$`));
      expect(init.method).toBe('DELETE');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });
  });

  describe('listarCargos', () => {
    it('CA-RF29-F42 pide GET /tarjetas/:tarjetaId/cargos sin query, con el JWT y sin cuerpo', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [charge] }));

      await listFixedCharges(CARD_ID);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/charges$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF29-F42 entrega los cargos tal cual, sin redondear ni reordenar', async () => {
      const items = [
        { ...charge, id: 'c2', description: 'Spotify', value: 25000.5 },
        { ...charge, id: 'c3', description: 'Gimnasio', value: 90000, active: false },
        charge,
      ];
      fetchMock.mockResolvedValue(response(200, { items }));

      await expect(listFixedCharges(CARD_ID)).resolves.toEqual(items);
    });

    it('CA-RF29-F42 si no hay cargos ({ items: [] }) entrega []', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await expect(listFixedCharges(CARD_ID)).resolves.toEqual([]);
    });

    it('CA-RF29-F42 usa el id de la tarjeta que recibe', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await listFixedCharges('otra-tarjeta');

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        /\/cards\/otra-tarjeta\/charges$/,
      );
    });
  });

  describe('crearCargo', () => {
    const data = { description: 'Netflix', value: 45000, active: true };

    it('CA-RF29-F43 envía POST /tarjetas/:tarjetaId/cargos con el JWT, la clave en el header y solo descripcion, valor y activo en el cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, charge));

      await expect(createFixedCharge(CARD_ID, data, key)).resolves.toEqual(charge);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/cards/${CARD_ID}/charges$`));
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(data);
      expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(['active', 'description', 'value']);
      expect(init.body).not.toContain(key);
      expect(init.body).not.toContain(CARD_ID);
    });

    it('CA-RF29-F43 el valor viaja como número y "activo" apagado como false', async () => {
      fetchMock.mockResolvedValue(response(201, charge));

      await createFixedCharge(
        CARD_ID,
        { description: 'Gimnasio', value: 90000, active: false },
        key,
      );

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({ description: 'Gimnasio', value: 90000, active: false });
      expect(typeof body.value).toBe('number');
    });

    it('CA-RF29-F43 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una acción nueva', async () => {
      fetchMock.mockResolvedValue(response(201, charge));
      const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';

      await createFixedCharge(CARD_ID, data, key);
      await createFixedCharge(CARD_ID, data, key);
      await createFixedCharge(CARD_ID, data, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });
  });

  describe('actualizarCargo', () => {
    it('CA-RF29-F44 envía PATCH /tarjetas/:tarjetaId/cargos/:id con el JWT, sin clave y solo los campos recibidos', async () => {
      const updated = { ...charge, active: false };
      fetchMock.mockResolvedValue(response(200, updated));

      await expect(updateFixedCharge(CARD_ID, CHARGE_ID, { active: false })).resolves.toEqual(
        updated,
      );

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/cards/${CARD_ID}/charges/${CHARGE_ID}$`));
      expect(init.method).toBe('PATCH');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(JSON.parse(init.body)).toEqual({ active: false });
    });

    it('CA-RF29-F44 con varios campos los envía todos', async () => {
      fetchMock.mockResolvedValue(response(200, charge));

      await updateFixedCharge(CARD_ID, CHARGE_ID, { description: 'Netflix HD', value: 49900 });

      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        description: 'Netflix HD',
        value: 49900,
      });
    });
  });

  describe('eliminarCargo', () => {
    it('CA-RF29-F45 envía DELETE /tarjetas/:tarjetaId/cargos/:id con el JWT, sin cuerpo y sin clave, y termina con el 204 sin entregar nada', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      await expect(deleteFixedCharge(CARD_ID, CHARGE_ID)).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(new URL(url).pathname).toMatch(new RegExp(`/cards/${CARD_ID}/charges/${CHARGE_ID}$`));
      expect(init.method).toBe('DELETE');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });
  });

  // Los errores: los dos criterios (F56 para tarjetas y F46 para cargos) piden lo mismo de sus cuatro funciones
  type Call = [string, () => Promise<unknown>];
  function fourErrors(id: string, message404: string, list: Call[]) {
    it.each(list)(
      id + ' %s: une los mensajes del 400 y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(400, {
            message: ['name debe ser un texto', 'effectiveAnnualRate debe ser un número'],
          }),
        );

        await expect(call()).rejects.toMatchObject({
          status: 400,
          message: 'name debe ser un texto, effectiveAnnualRate debe ser un número',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      id + ' %s: el 404 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(404, { message: message404 }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 404, message: message404 });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      id + ' %s: el 409 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(409, { message: 'Ya existe una tarjeta con ese nombre' }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 409,
          message: 'Ya existe una tarjeta con ese nombre',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list.flatMap(([name, call]) => [422, 500].map((s) => [name, s, call] as const)))(
      id + ' %s: un %s llega como ApiError con su código y no cierra la sesión',
      async (_name, status, call) => {
        fetchMock.mockResolvedValue(response(status, { message: 'x' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(id + ' %s: ante un 401 cierra la sesión', async (_name, call) => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(call()).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it.each(list)(
      id + ' %s: sin respuesta del servidor llega un NetworkError',
      async (_name, call) => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(call()).rejects.toBeInstanceOf(NetworkError);
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );
  }

  describe('errores del backend: tarjetas', () => {
    fourErrors('CA-RF24-F56', 'Tarjeta no encontrada', [
      ['listarTarjetas', () => listCards()],
      [
        'crearTarjeta',
        () =>
          createCard(
            { name: 'Amex', effectiveAnnualRate: 0.24, interestFreeSingleInstallment: false },
            key,
          ),
      ],
      ['actualizarTarjeta', () => updateCard(CARD_ID, { effectiveAnnualRate: 0.3 })],
      ['eliminarTarjeta', () => deleteCard(CARD_ID)],
    ]);
  });

  describe('errores del backend: cargos fijos', () => {
    fourErrors('CA-RF29-F46', 'Cargo fijo no encontrado', [
      ['listarCargos', () => listFixedCharges(CARD_ID)],
      [
        'crearCargo',
        () => createFixedCharge(CARD_ID, { description: 'Netflix', value: 1, active: true }, key),
      ],
      ['actualizarCargo', () => updateFixedCharge(CARD_ID, CHARGE_ID, { value: 1 })],
      ['eliminarCargo', () => deleteFixedCharge(CARD_ID, CHARGE_ID)],
    ]);
  });
});
