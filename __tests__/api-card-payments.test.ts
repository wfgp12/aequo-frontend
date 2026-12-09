import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { deleteCardPayment, listCardPayments, listCards, createCardPayment } from '@/lib/api/cards';

// Contrato de los pagos de una tarjeta: POST /tarjetas/:tarjetaId/pagos, GET /tarjetas/:tarjetaId/pagos[?mes=] y
// DELETE /tarjetas/:tarjetaId/pagos/:pagoId (criterios/05-pago-de-tarjeta.md, CA-RF32-F44 a F46, F48 y F51).
// El backend se simula con `fetch`.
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

describe('adaptador de los pagos de una tarjeta (/tarjetas/:tarjetaId/pagos)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
  const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';
  const CARD_ID = '66a0b3c4d5e6f70012ab34cd';
  const OTHER_CARD_ID = '66a0b3c4d5e6f70012ab34ce';

  const dataPayment = {
    value: 100000,
    date: '2026-11-19',
    paymentMethod: 'CASH' as const,
    description: 'Cuota',
  };
  // Lo que responde el 201: el pago y la comparación del mes del pago, con los decimales sin redondear
  const paymentRegistered = {
    id: 'pago-3',
    cardId: CARD_ID,
    value: 100000,
    date: '2026-11-19',
    paymentMethod: 'CASH',
    description: 'Cuota',
    createdAt: '2026-11-19T17:00:00.000Z',
    comparison: {
      month: '2026-11',
      estimated: 346270.05016469,
      paid: 100000,
      difference: -246270.05016469,
    },
  };
  // Lo que entrega GET …/pagos: cada pago sin `comparacion`, el más reciente primero
  const paymentRecent = {
    id: 'pago-3',
    cardId: CARD_ID,
    value: 100000,
    date: '2026-11-15',
    paymentMethod: 'TRANSFER',
    description: 'Pago de tarjeta',
    createdAt: '2026-11-15T17:00:00.000Z',
  };
  const paymentPrevious = {
    id: 'pago-2',
    cardId: CARD_ID,
    value: 50000.5,
    date: '2026-11-10',
    paymentMethod: 'CASH',
    description: 'Abono de la quincena',
    createdAt: '2026-11-10T17:00:00.000Z',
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

  describe('registrarPago', () => {
    it('CA-RF32-F44 envía POST /tarjetas/:tarjetaId/pagos con el JWT, la clave en el header y solo los cuatro campos en el cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      await createCardPayment(CARD_ID, dataPayment, key);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/payments$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(dataPayment);
      expect(Object.keys(JSON.parse(init.body)).sort()).toEqual([
        'date',
        'description',
        'paymentMethod',
        'value',
      ]);
      expect(init.body).not.toContain(key);
      expect(init.body).not.toContain(CARD_ID);
    });

    it('CA-RF32-F44 el valor viaja como número y la tarjeta es la que recibe', async () => {
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      await createCardPayment(OTHER_CARD_ID, dataPayment, key);

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}/payments$`),
      );
      expect(typeof JSON.parse(fetchMock.mock.calls[0][1].body).value).toBe('number');
    });

    it('CA-RF32-F44 no pone X-Zona-Horaria a mano: solo viajan las cabeceras del cliente compartido más las del pago', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));
      await listCards();
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      await createCardPayment(CARD_ID, dataPayment, key);

      const [, reference] = fetchMock.mock.calls[0];
      const [, init] = fetchMock.mock.calls[1];
      expect(init.headers['X-Time-Zone']).toBe(reference.headers['X-Time-Zone']);
      const allowed = [...Object.keys(reference.headers), 'Content-Type', 'Idempotency-Key'];
      for (const header of Object.keys(init.headers)) expect(allowed).toContain(header);
    });

    it('CA-RF32-F44 con solo el valor, el cuerpo lleva solo el valor: los demás campos no se envían ni como null', async () => {
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      await createCardPayment(CARD_ID, { value: 100000 }, key);

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({ value: 100000 });
      expect(Object.keys(body)).toEqual(['value']);
    });

    it('CA-RF32-F44 entrega el pago que responde el 201 tal cual, con su comparación y los decimales intactos', async () => {
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      const delivered = await createCardPayment(CARD_ID, dataPayment, key);

      expect(delivered).toEqual(paymentRegistered);
      expect(delivered.comparison?.estimated).toBe(346270.05016469);
      expect(delivered.comparison?.difference).toBe(-246270.05016469);
      expect(delivered.comparison?.month).toBe('2026-11');
    });

    it('CA-RF32-F51 con comparacion null entrega el pago tal cual, sin error ni repetir la petición', async () => {
      const withoutComparison = { ...paymentRegistered, comparison: null };
      fetchMock.mockResolvedValue(response(201, withoutComparison));

      const delivered = await createCardPayment(CARD_ID, dataPayment, key);

      expect(delivered).toEqual(withoutComparison);
      expect(delivered.comparison).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('CA-RF32-F44 cada llamada lleva la clave que recibe: la misma en un reintento y otra en un pago nuevo', async () => {
      fetchMock.mockResolvedValue(response(201, paymentRegistered));

      await createCardPayment(CARD_ID, dataPayment, key);
      await createCardPayment(CARD_ID, dataPayment, key);
      await createCardPayment(CARD_ID, dataPayment, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });
  });

  describe('listarPagos', () => {
    it('CA-RF32-F45 pide GET /tarjetas/:tarjetaId/pagos?mes= con el JWT, sin cuerpo y sin clave', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [paymentRecent] }));

      await listCardPayments(CARD_ID, '2026-11');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/payments$`));
      expect(direction.search).toBe('?month=2026-11');
      expect([...direction.searchParams.keys()]).toEqual(['month']);
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF32-F45 sin mes pide GET /tarjetas/:tarjetaId/pagos sin parámetros', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [paymentRecent] }));

      await listCardPayments(OTHER_CARD_ID);

      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${OTHER_CARD_ID}/payments$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF32-F45 entrega el arreglo de items con cada pago y el orden recibidos, sin comparación', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [paymentRecent, paymentPrevious] }));

      const delivered = await listCardPayments(CARD_ID, '2026-11');

      expect(delivered).toEqual([paymentRecent, paymentPrevious]);
      expect(delivered.map((p) => p.id)).toEqual(['pago-3', 'pago-2']);
      expect(delivered[1].value).toBe(50000.5);
      for (const payment of delivered) expect(payment).not.toHaveProperty('comparison');
    });

    it('CA-RF32-F45 con { items: [] } entrega un arreglo vacío', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));

      await expect(listCardPayments(CARD_ID, '2026-11')).resolves.toEqual([]);
    });
  });

  describe('eliminarPago', () => {
    it('CA-RF32-F46 envía DELETE /tarjetas/:tarjetaId/pagos/:pagoId con el JWT, sin cuerpo y sin clave, y termina con el 204 sin entregar nada', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      await expect(deleteCardPayment(CARD_ID, 'pago-3')).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/payments/pago-3$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('DELETE');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF32-F46 la tarjeta y el pago van tal cual en la ruta', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      await deleteCardPayment(OTHER_CARD_ID, 'pago-2');

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}/payments/pago-2$`),
      );
    });
  });

  // Las tres funciones explican los errores igual (CA-RF32-F48)
  type Call = [string, () => Promise<unknown>];
  const list: Call[] = [
    ['registrarPago', () => createCardPayment(CARD_ID, dataPayment, key)],
    ['listarPagos', () => listCardPayments(CARD_ID, '2026-11')],
    ['eliminarPago', () => deleteCardPayment(CARD_ID, 'pago-3')],
  ];

  describe('errores del backend', () => {
    it.each(list)(
      'CA-RF32-F48 %s: une los mensajes del 400 y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(400, { message: ['valor debe ser mayor que 0', 'parámetro no permitido'] }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 400,
          message: 'valor debe ser mayor que 0, parámetro no permitido',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['registrarPago', list[0][1], 'Tarjeta no encontrada'],
      ['listarPagos', list[1][1], 'Tarjeta no encontrada'],
      ['eliminarPago', list[2][1], 'Pago no encontrado'],
    ] as [string, () => Promise<unknown>, string][])(
      'CA-RF32-F48 %s: el 404 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call, message) => {
        fetchMock.mockResolvedValue(response(404, { message: message }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 404, message: message });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF32-F48 %s: un 409 llega como ApiError con su código y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(409, { message: 'Solicitud en proceso' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 409 });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF32-F48 %s: un 422 llega como ApiError con su código y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(422, { message: 'Clave usada con otro cuerpo' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 422 });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF32-F48 %s: un 500 llega como ApiError con su código y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(500, { message: 'Internal server error' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 500 });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)('CA-RF32-F48 %s: ante un 401 cierra la sesión', async (_name, call) => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(call()).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it.each(list)(
      'CA-RF32-F48 %s: sin respuesta del servidor llega un NetworkError',
      async (_name, call) => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(call()).rejects.toBeInstanceOf(NetworkError);
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );
  });
});
