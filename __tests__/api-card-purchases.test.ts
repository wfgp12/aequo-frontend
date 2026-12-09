import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getInstallmentPreview, createCashAdvance, createPurchase } from '@/lib/api/cards';

// Contrato de las compras con tarjeta, los avances en efectivo y la vista previa de la cuota
// (criterios/05-compra-con-tarjeta.md, CA-RF26-F27 y F28, CA-RF27-F01 y F02, CA-RF28-F14).
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('adaptador de compras, avances y cuota previa (/tarjetas/:tarjetaId/…)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
  const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';
  const CARD_ID = '66a0b3c4d5e6f70012ab34cd';
  const OTHER_CARD_ID = '66a0b3c4d5e6f70012ab34ce';

  const dataPurchase = {
    description: 'Alimentación',
    categoryId: 'cat-1',
    value: 1254700,
    installments: 12,
    firstPayment: '2026-12',
    date: '2026-11-19',
  };
  const dataCashAdvance = {
    value: 500000,
    installments: 6,
    firstPayment: '2026-12',
    date: '2026-11-19',
  };
  const purchase = {
    id: '66b0b3c4d5e6f70012ab34cd',
    cardId: CARD_ID,
    categoryId: 'cat-1',
    type: 'PURCHASE',
    description: 'Alimentación',
    value: 1254700,
    installments: 12,
    date: '2026-11-19',
    firstPayment: '2026-12',
    lastPaymentMonth: '2027-11',
    appliedEffectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: false,
    installment: 119802.1331718775,
    createdAt: '2026-11-19T15:00:00.000Z',
    updatedAt: '2026-11-19T15:00:00.000Z',
  };
  const cashAdvance = {
    ...purchase,
    id: '66b1b3c4d5e6f70012ab34cd',
    type: 'CASH_ADVANCE',
    categoryId: null,
    description: 'Avance en efectivo',
    value: 500000,
    installments: 6,
    lastPaymentMonth: '2027-05',
    installment: 89741.0851,
  };
  const installmentPreview = {
    installment: 119802.1331718775,
    lastPaymentMonth: '2027-11',
    appliedEffectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: false,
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

  describe('registrarCompra', () => {
    it('CA-RF26-F27 envía POST /tarjetas/:tarjetaId/compras con el JWT, la clave en el header y solo los seis campos en el cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, purchase));

      await createPurchase(CARD_ID, dataPurchase, key);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/purchases$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(dataPurchase);
      expect(Object.keys(JSON.parse(init.body)).sort()).toEqual([
        'categoryId',
        'date',
        'description',
        'firstPayment',
        'installments',
        'value',
      ]);
      expect(init.body).not.toContain(key);
      expect(init.body).not.toContain(CARD_ID);
    });

    it('CA-RF26-F27 el valor y las cuotas viajan como números', async () => {
      fetchMock.mockResolvedValue(response(201, purchase));

      await createPurchase(CARD_ID, dataPurchase, key);

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(typeof body.value).toBe('number');
      expect(typeof body.installments).toBe('number');
    });

    it('CA-RF26-F27 entrega la compra que responde el 201 tal cual, con la cuota sin redondear', async () => {
      fetchMock.mockResolvedValue(response(201, purchase));

      await expect(createPurchase(CARD_ID, dataPurchase, key)).resolves.toEqual(purchase);
    });

    it('CA-RF26-F27 usa el id de la tarjeta que recibe', async () => {
      fetchMock.mockResolvedValue(response(201, purchase));

      await createPurchase(OTHER_CARD_ID, dataPurchase, key);

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}/purchases$`),
      );
    });

    it('CA-RF26-F27 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una compra nueva', async () => {
      fetchMock.mockResolvedValue(response(201, purchase));

      await createPurchase(CARD_ID, dataPurchase, key);
      await createPurchase(CARD_ID, dataPurchase, key);
      await createPurchase(CARD_ID, dataPurchase, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });
  });

  describe('registrarAvance', () => {
    it('CA-RF28-F14 envía POST /tarjetas/:tarjetaId/avances con el JWT, la clave y solo los campos recibidos (sin categoría ni descripción)', async () => {
      fetchMock.mockResolvedValue(response(201, cashAdvance));

      await createCashAdvance(CARD_ID, dataCashAdvance, key);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/cash-advances$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(JSON.parse(init.body)).toEqual(dataCashAdvance);
      expect(Object.keys(JSON.parse(init.body)).sort()).toEqual([
        'date',
        'firstPayment',
        'installments',
        'value',
      ]);
      expect(init.body).not.toContain(key);
    });

    it('CA-RF28-F14 con descripción la envía, y nada más', async () => {
      fetchMock.mockResolvedValue(response(201, cashAdvance));

      await createCashAdvance(
        CARD_ID,
        { ...dataCashAdvance, description: 'Arreglo del carro' },
        key,
      );

      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body).toEqual({ ...dataCashAdvance, description: 'Arreglo del carro' });
      expect(body).not.toHaveProperty('categoryId');
    });

    it('CA-RF28-F14 entrega la compra de tipo AVANCE que responde el 201 tal cual, con la cuota sin redondear', async () => {
      fetchMock.mockResolvedValue(response(201, cashAdvance));

      const delivered = await createCashAdvance(CARD_ID, dataCashAdvance, key);

      expect(delivered).toEqual(cashAdvance);
      expect(delivered.type).toBe('CASH_ADVANCE');
      expect(delivered.installment).toBe(89741.0851);
    });

    it('CA-RF28-F14 usa el id de la tarjeta que recibe y la clave que recibe', async () => {
      fetchMock.mockResolvedValue(response(201, cashAdvance));

      await createCashAdvance(OTHER_CARD_ID, dataCashAdvance, key);
      await createCashAdvance(OTHER_CARD_ID, dataCashAdvance, otherKey);

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}/cash-advances$`),
      );
      expect(fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key'])).toEqual([
        key,
        otherKey,
      ]);
    });
  });

  describe('obtenerCuotaPrevia', () => {
    it('CA-RF27-F01 pide GET /tarjetas/:tarjetaId/cuota con valor, cuotas y primerPago en la consulta, el JWT, sin cuerpo y sin clave', async () => {
      fetchMock.mockResolvedValue(response(200, installmentPreview));

      await getInstallmentPreview(CARD_ID, {
        value: 1254700,
        installments: 12,
        firstPayment: '2026-12',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/installment-preview$`));
      expect(direction.searchParams.get('value')).toBe('1254700');
      expect(direction.searchParams.get('installments')).toBe('12');
      expect(direction.searchParams.get('firstPayment')).toBe('2026-12');
      expect([...direction.searchParams.keys()].sort()).toEqual([
        'firstPayment',
        'installments',
        'value',
      ]);
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF27-F01 la consulta lleva lo que recibe: otra tarjeta, una cuota y enero', async () => {
      fetchMock.mockResolvedValue(response(200, installmentPreview));

      await getInstallmentPreview(OTHER_CARD_ID, {
        value: 80000,
        installments: 1,
        firstPayment: '2027-01',
      });

      const direction = new URL(fetchMock.mock.calls[0][0]);
      expect(direction.pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}/installment-preview$`),
      );
      expect(direction.searchParams.get('value')).toBe('80000');
      expect(direction.searchParams.get('installments')).toBe('1');
      expect(direction.searchParams.get('firstPayment')).toBe('2027-01');
    });

    it('CA-RF27-F01 entrega la respuesta tal como llegó: cuota sin redondear, mes del último pago y tasa como fracción', async () => {
      fetchMock.mockResolvedValue(response(200, installmentPreview));

      const delivered = await getInstallmentPreview(CARD_ID, {
        value: 1254700,
        installments: 12,
        firstPayment: '2026-12',
      });

      expect(delivered).toEqual({
        installment: 119802.1331718775,
        lastPaymentMonth: '2027-11',
        appliedEffectiveAnnualRate: 0.2921,
        interestFreeSingleInstallment: false,
      });
    });
  });

  // Los tres adaptadores explican los errores igual (CA-RF26-F28 y CA-RF27-F02)
  type Call = [string, () => Promise<unknown>];
  const list: Call[] = [
    ['registrarCompra', () => createPurchase(CARD_ID, dataPurchase, key)],
    ['registrarAvance', () => createCashAdvance(CARD_ID, dataCashAdvance, key)],
    [
      'obtenerCuotaPrevia',
      () =>
        getInstallmentPreview(CARD_ID, {
          value: 1254700,
          installments: 12,
          firstPayment: '2026-12',
        }),
    ],
  ];

  describe('errores del backend', () => {
    it.each(list)(
      'CA-RF26-F28 y CA-RF27-F02 %s: une los mensajes del 400 y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(400, { message: ['valor debe ser mayor que 0', 'cuotas debe ser un entero'] }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 400,
          message: 'valor debe ser mayor que 0, cuotas debe ser un entero',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF26-F28 y CA-RF27-F02 %s: el 404 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(404, { message: 'Tarjeta no encontrada' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 404,
          message: 'Tarjeta no encontrada',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list.slice(0, 2))(
      'CA-RF26-F28 %s: el 409 llega como ApiError con el mensaje del backend y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(409, { message: 'La solicitud con esa clave todavía se está procesando' }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 409,
          message: 'La solicitud con esa clave todavía se está procesando',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list.flatMap(([name, call]) => [422, 500].map((s) => [name, s, call] as const)))(
      'CA-RF26-F28 y CA-RF27-F02 %s: un %s llega como ApiError con su código y no cierra la sesión',
      async (_name, status, call) => {
        fetchMock.mockResolvedValue(response(status, { message: 'x' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF26-F28 y CA-RF27-F02 %s: ante un 401 cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

        await expect(call()).rejects.toMatchObject({ status: 401 });
        expect(onSessionRejected).toHaveBeenCalledTimes(1);
      },
    );

    it.each(list)(
      'CA-RF26-F28 y CA-RF27-F02 %s: sin respuesta del servidor llega un NetworkError',
      async (_name, call) => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(call()).rejects.toBeInstanceOf(NetworkError);
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );
  });
});
