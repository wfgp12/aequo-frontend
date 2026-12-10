import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { listCards, getProjection, getCard } from '@/lib/api/cards';

// Contrato de GET /tarjetas/:tarjetaId/proyeccion?mes=YYYY-MM y de GET /tarjetas/:id
// (criterios/05-detalle-de-tarjeta.md, CA-RF30-F34 a F37, y criterios/05-pago-de-tarjeta.md, CA-RF32-F47: la
// proyección también trae `pagado` y `diferencia`). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('adaptador de la proyección y de una tarjeta (/tarjetas/:id…)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const CARD_ID = '66a0b3c4d5e6f70012ab34cd';
  const OTHER_CARD_ID = '66a0b3c4d5e6f70012ab34ce';
  const card = {
    id: CARD_ID,
    name: 'Visa Bancolombia',
    effectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: true,
    createdAt: '2026-09-17T15:00:00.000Z',
    updatedAt: '2026-09-18T10:30:00.000Z',
  };
  // PAGO_PARCIAL del criterio (CON_CUOTAS con un pago de $ 100.000): los montos llegan sin redondear
  const withInstallments = {
    cardId: CARD_ID,
    month: '2026-11',
    installments: 291270.05016469,
    fixedCharges: 55000,
    total: 346270.05016469,
    outstandingBalance: 1766528.890201,
    paid: 100000,
    difference: -246270.05016469,
    projection: [
      {
        month: '2026-12',
        installments: 209543.21823395,
        fixedCharges: 55000,
        total: 264543.21823395,
        outstandingBalance: 239604.26634376,
      },
      {
        month: '2027-01',
        installments: 119802.13317188,
        fixedCharges: 55000,
        total: 174802.13317188,
        outstandingBalance: 119802.13317188,
      },
      {
        month: '2027-02',
        installments: 119802.13317188,
        fixedCharges: 55000,
        total: 174802.13317188,
        outstandingBalance: 0,
      },
    ],
    details: [
      {
        purchaseId: '66a0b3c4d5e6f70012ab35aa',
        description: 'Mercado',
        type: 'PURCHASE',
        installmentNumber: 2,
        totalInstallments: 6,
        installment: 209543.21823395,
      },
      {
        purchaseId: '66a0b3c4d5e6f70012ab35ab',
        description: 'Avance en efectivo',
        type: 'CASH_ADVANCE',
        installmentNumber: 1,
        totalInstallments: 1,
        installment: 81726.8319307,
      },
    ],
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

  describe('obtenerProyeccion', () => {
    it('CA-RF30-F34 pide GET /tarjetas/:tarjetaId/proyeccion?mes= con el JWT, sin cuerpo, sin clave y sin otros parámetros', async () => {
      fetchMock.mockResolvedValue(response(200, withInstallments));

      await getProjection(CARD_ID, '2026-12');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/projection$`));
      expect(direction.search).toBe('?month=2026-12');
      expect([...direction.searchParams.keys()]).toEqual(['month']);
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF30-F34 el mes y la tarjeta van tal cual, sin cambiarlos', async () => {
      fetchMock.mockResolvedValue(response(200, withInstallments));

      await getProjection(OTHER_CARD_ID, '2027-01');

      const direction = new URL(fetchMock.mock.calls[0][0]);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${OTHER_CARD_ID}/projection$`));
      expect(direction.search).toBe('?month=2027-01');
    });

    it('CA-RF30-F34 no agrega cabeceras por su cuenta: solo viajan las que ya envía el cliente compartido', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [card] }));
      await listCards();
      fetchMock.mockResolvedValue(response(200, withInstallments));

      await getProjection(CARD_ID, '2026-11');

      const [, reference] = fetchMock.mock.calls[0];
      const [, init] = fetchMock.mock.calls[1];
      expect(Object.keys(init.headers).sort()).toEqual(Object.keys(reference.headers).sort());
      expect(init.headers['X-Time-Zone']).toBe(reference.headers['X-Time-Zone']);
    });

    it('CA-RF30-F35 entrega la respuesta tal cual, con los decimales intactos y los meses en el orden recibido', async () => {
      fetchMock.mockResolvedValue(response(200, withInstallments));

      const delivered = await getProjection(CARD_ID, '2026-11');

      expect(delivered).toEqual(withInstallments);
      expect(delivered.installments).toBe(291270.05016469);
      expect(delivered.total).toBe(346270.05016469);
      expect(delivered.outstandingBalance).toBe(1766528.890201);
      expect(delivered.paid).toBe(100000);
      expect(delivered.difference).toBe(-246270.05016469);
      expect(delivered.projection.map((m) => m.month)).toEqual(['2026-12', '2027-01', '2027-02']);
      expect(delivered.projection[0]).toEqual({
        month: '2026-12',
        installments: 209543.21823395,
        fixedCharges: 55000,
        total: 264543.21823395,
        outstandingBalance: 239604.26634376,
      });
    });

    it('CA-RF30-F35 con proyeccion [] entrega [] y no agrega, quita ni recalcula campos', async () => {
      const empty = {
        cardId: CARD_ID,
        month: '2026-11',
        installments: 0,
        fixedCharges: 55000,
        total: 55000,
        outstandingBalance: 0,
        paid: 0,
        difference: -55000,
        projection: [],
        details: [],
      };
      fetchMock.mockResolvedValue(response(200, empty));

      const delivered = await getProjection(CARD_ID, '2026-11');

      expect(delivered).toEqual(empty);
      expect(Object.keys(delivered).sort()).toEqual(Object.keys(empty).sort());
      expect(delivered.projection).toEqual([]);
    });
  });

  describe('obtenerProyeccion: lo pagado', () => {
    it('CA-RF32-F47 entrega pagado y diferencia tal como llegaron, sin redondear ni recalcular', async () => {
      fetchMock.mockResolvedValue(response(200, withInstallments));

      const delivered = await getProjection(CARD_ID, '2026-11');

      expect(delivered.paid).toBe(100000);
      expect(delivered.difference).toBe(-246270.05016469);
      expect(delivered.total).toBe(346270.05016469);
      expect(delivered.outstandingBalance).toBe(1766528.890201);
      expect(delivered).toEqual(withInstallments);
    });

    it('CA-RF32-F47 con cifras que no cuadran entre sí entrega las que llegan, sin corregirlas', async () => {
      const doesNotMatch = { ...withInstallments, paid: 100000, difference: 5, total: 150000 };
      fetchMock.mockResolvedValue(response(200, doesNotMatch));

      const delivered = await getProjection(CARD_ID, '2026-11');

      expect(delivered.difference).toBe(5);
      expect(delivered.paid).toBe(100000);
      expect(delivered.total).toBe(150000);
    });

    it('CA-RF32-F47 las filas de la proyección no traen pagado ni diferencia y no se les agrega nada', async () => {
      fetchMock.mockResolvedValue(response(200, withInstallments));

      const delivered = await getProjection(CARD_ID, '2026-11');

      for (const row of delivered.projection) {
        expect(Object.keys(row).sort()).toEqual([
          'fixedCharges',
          'installments',
          'month',
          'outstandingBalance',
          'total',
        ]);
      }
    });
  });

  describe('obtenerTarjeta', () => {
    it('CA-RF30-F36 pide GET /tarjetas/:id con el JWT, sin cuerpo, sin clave y sin parámetros', async () => {
      fetchMock.mockResolvedValue(response(200, card));

      await getCard(CARD_ID);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      const direction = new URL(url);
      expect(direction.pathname).toMatch(new RegExp(`/cards/${CARD_ID}$`));
      expect(direction.search).toBe('');
      expect(init.method).toBe('GET');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it('CA-RF30-F36 el id va tal cual en la ruta', async () => {
      fetchMock.mockResolvedValue(response(200, { ...card, id: OTHER_CARD_ID }));

      await getCard(OTHER_CARD_ID);

      expect(new URL(fetchMock.mock.calls[0][0]).pathname).toMatch(
        new RegExp(`/cards/${OTHER_CARD_ID}$`),
      );
    });

    it('CA-RF30-F36 entrega la tarjeta tal cual, con la tasa como fracción y sin cambiar nada', async () => {
      const withRateLong = {
        ...card,
        effectiveAnnualRate: 0.29213,
        interestFreeSingleInstallment: false,
      };
      fetchMock.mockResolvedValue(response(200, withRateLong));

      const delivered = await getCard(CARD_ID);

      expect(delivered).toEqual(withRateLong);
      expect(delivered.effectiveAnnualRate).toBe(0.29213);
    });
  });

  // Las dos funciones explican los errores igual (CA-RF30-F37)
  type Call = [string, () => Promise<unknown>];
  const list: Call[] = [
    ['obtenerProyeccion', () => getProjection(CARD_ID, '2026-11')],
    ['obtenerTarjeta', () => getCard(CARD_ID)],
  ];

  describe('errores del backend', () => {
    it.each(list)(
      'CA-RF30-F37 %s: une los mensajes del 400 y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(
          response(400, { message: ['mes debe tener formato YYYY-MM', 'parámetro no permitido'] }),
        );

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({
          status: 400,
          message: 'mes debe tener formato YYYY-MM, parámetro no permitido',
        });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)(
      'CA-RF30-F37 %s: el 404 llega como ApiError con el mensaje del backend y no cierra la sesión',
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

    it.each(list)(
      'CA-RF30-F37 %s: un 500 llega como ApiError con su código y no cierra la sesión',
      async (_name, call) => {
        fetchMock.mockResolvedValue(response(500, { message: 'Internal server error' }));

        const failure = call();

        await expect(failure).rejects.toBeInstanceOf(ApiError);
        await expect(failure).rejects.toMatchObject({ status: 500 });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it.each(list)('CA-RF30-F37 %s: ante un 401 cierra la sesión', async (_name, call) => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(call()).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it.each(list)(
      'CA-RF30-F37 %s: sin respuesta del servidor llega un NetworkError',
      async (_name, call) => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(call()).rejects.toBeInstanceOf(NetworkError);
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );
  });
});
