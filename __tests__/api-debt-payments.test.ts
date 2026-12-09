import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  fetchDebts,
  deleteDebtPayment,
  listDebtPayments,
  listDebts,
  createDebtPayment,
} from '@/lib/api/debts';

// Contrato de los abonos y de las cifras de GET /deudas (criterios/06-abonos.md, CA-RF38-F16 y CA-RF37-F01 a F04):
// GET /deudas, POST /deudas/:deudaId/abonos, GET /deudas/:deudaId/abonos y
// DELETE /deudas/:deudaId/abonos/:abonoId. El backend se simula con `fetch`.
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

const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';

const debtBase = {
  id: 'deuda-papa',
  creditor: 'Papá',
  interestType: 'RATE',
  interestValue: 0.015,
  settled: false,
  createdAt: '2026-11-28T15:00:00.000Z',
};
const figures = { borrowed: 333333.5, interest: 14999.985, paid: 100000.25, balance: 348333.235 };
const loan = {
  id: 'p-1',
  amount: 333333.5,
  date: '2026-01-15',
  description: 'Para el arriendo',
  createdAt: '2026-11-28T15:00:00.000Z',
};
const payment = {
  id: 'abono-nov',
  amount: 100000.25,
  date: '2026-11-15',
  description: 'Cuota de noviembre',
  createdAt: '2026-11-28T15:00:00.000Z',
};

describe('adaptador de abonos y saldos (/deudas)', () => {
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

  const request = () => {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    return { direction: new URL(url), init };
  };

  it('CA-RF38-F16 consultarDeudas pide GET /deudas y entrega el total y las deudas tal cual, sin redondear ni recalcular', async () => {
    const body = {
      totalOwed: 1570000.4,
      items: [
        { ...debtBase, id: 'deuda-z', creditor: 'Zoe', ...figures, loans: [loan] },
        {
          ...debtBase,
          id: 'deuda-a',
          creditor: 'Ana',
          ...figures,
          balance: -0.0000000001,
          loans: [],
        },
      ],
    };
    fetchMock.mockResolvedValue(response(200, body));

    const delivered = await fetchDebts();

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts$/);
    expect(direction.search).toBe('');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
    expect(delivered).toEqual(body);
    expect(delivered.totalOwed).toBe(1570000.4);
    expect(delivered.items.map((d) => d.id)).toEqual(['deuda-z', 'deuda-a']);
    expect(delivered.items[0].interest).toBe(14999.985);
    expect(delivered.items[0].balance).toBe(348333.235);
    expect(delivered.items[1].balance).toBe(-0.0000000001);
  });

  it('CA-RF38-F16 consultarDeudas sin deudas entrega el total en cero y un arreglo vacío', async () => {
    fetchMock.mockResolvedValue(response(200, { totalOwed: 0, items: [] }));

    await expect(fetchDebts()).resolves.toEqual({ totalOwed: 0, items: [] });
  });

  it('CA-RF38-F16 listarDeudas hace la misma llamada y entrega solo los items, con sus cifras', async () => {
    const items = [{ ...debtBase, ...figures, loans: [loan] }];
    fetchMock.mockResolvedValue(response(200, { totalOwed: 348333.235, items }));

    const delivered = await listDebts();

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts$/);
    expect(init.method).toBe('GET');
    expect(delivered).toEqual(items);
    expect(delivered[0].balance).toBe(348333.235);
  });

  it('CA-RF37-F01 registrarAbono envía POST /deudas/:deudaId/abonos con el JWT, la clave y solo monto, fecha y nota', async () => {
    const body201 = { payment, debt: { ...debtBase, ...figures } };
    fetchMock.mockResolvedValue(response(201, body201));
    const data = { amount: 100000, date: '2026-11-15', description: 'Cuota' };

    const delivered = await createDebtPayment('deuda-papa', data, key);

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts\/deuda-papa\/payments$/);
    expect(direction.search).toBe('');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toBe(key);
    expect(JSON.parse(init.body)).toStrictEqual(data);
    expect(delivered).toEqual(body201);
  });

  it('CA-RF37-F01 registrarAbono sin nota envía solo monto y fecha, sin descripcion ni null', async () => {
    fetchMock.mockResolvedValue(response(201, { payment, debt: { ...debtBase, ...figures } }));

    await createDebtPayment('deuda-papa', { amount: 100000, date: '2026-11-15' }, key);

    const { init } = request();
    expect(JSON.parse(init.body)).toStrictEqual({ amount: 100000, date: '2026-11-15' });
    expect(String(init.body)).not.toContain('null');
  });

  it('CA-RF37-F01 registrarAbono no pone X-Zona-Horaria a mano: solo viaja la del cliente compartido', async () => {
    fetchMock.mockResolvedValue(response(201, { payment, debt: { ...debtBase, ...figures } }));

    await createDebtPayment('deuda-papa', { amount: 100000, date: '2026-11-15' }, key);

    const { init } = request();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) expect(init.headers['X-Time-Zone']).toBe(zone);
    expect(JSON.parse(init.body)).not.toHaveProperty('zona');
  });

  it('CA-RF37-F01 registrarAbono entrega la respuesta del 201 tal cual: el abono y la deuda con cifras, sin prestamos y con decimales', async () => {
    const body201 = { payment, debt: { ...debtBase, ...figures, settled: true } };
    fetchMock.mockResolvedValue(response(201, body201));

    const delivered = await createDebtPayment(
      'deuda-papa',
      { amount: 100000.25, date: '2026-11-15' },
      key,
    );

    expect(delivered.payment).toEqual(payment);
    expect(delivered.debt).toEqual(body201.debt);
    expect(delivered.debt).not.toHaveProperty('loans');
    expect(delivered.payment.amount).toBe(100000.25);
    expect(delivered.debt.balance).toBe(348333.235);
    expect(delivered.debt.settled).toBe(true);
  });

  it('CA-RF37-F02 listarAbonos pide GET /deudas/:deudaId/abonos sin cuerpo ni clave y entrega items en su orden', async () => {
    const items = [
      { ...payment, id: 'abono-nov' },
      { ...payment, id: 'abono-oct', amount: 50000, date: '2026-10-20' },
    ];
    fetchMock.mockResolvedValue(response(200, { items }));

    const delivered = await listDebtPayments('deuda-papa');

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts\/deuda-papa\/payments$/);
    expect(direction.search).toBe('');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
    expect(delivered).toEqual(items);
    expect(delivered.map((a) => a.id)).toEqual(['abono-nov', 'abono-oct']);
  });

  it('CA-RF37-F02 listarAbonos con { items: [] } entrega un arreglo vacío', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [] }));

    await expect(listDebtPayments('deuda-papa')).resolves.toEqual([]);
  });

  it('CA-RF37-F03 eliminarAbono envía DELETE /deudas/:deudaId/abonos/:abonoId sin cuerpo ni clave y termina bien con el 204', async () => {
    fetchMock.mockResolvedValue(withoutBody);

    await expect(deleteDebtPayment('deuda-papa', 'abono-nov')).resolves.toBeFalsy();

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts\/deuda-papa\/payments\/abono-nov$/);
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  const FUNCTIONS: [string, () => Promise<unknown>][] = [
    ['consultarDeudas', () => fetchDebts()],
    [
      'registrarAbono',
      () => createDebtPayment('deuda-papa', { amount: 1000, date: '2026-11-15' }, key),
    ],
    ['listarAbonos', () => listDebtPayments('deuda-papa')],
    ['eliminarAbono', () => deleteDebtPayment('deuda-papa', 'abono-nov')],
  ];

  it.each([
    [400, 'VALIDATION_ERROR'],
    [404, 'DEBT_NOT_FOUND'],
    [404, 'DEBT_PAYMENT_NOT_FOUND'],
    [409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'],
    [409, 'DEBT_SETTLED'],
    [409, 'DEBT_ALREADY_ACTIVE'],
    [422, 'IDEMPOTENCY_KEY_REUSED'],
    [500, 'INTERNAL_ERROR'],
  ])(
    'CA-RF37-F04 un %s %s llega como ApiError con su estado y su code, sin cerrar la sesión',
    async (status, code) => {
      for (const [, call] of FUNCTIONS) {
        fetchMock.mockReset();
        fetchMock.mockResolvedValue(response(status, { statusCode: status, message: 'x', code }));

        const error = await call().catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ApiError);
        expect(error).toMatchObject({ status, code });
      }
      expect(onSessionRejected).not.toHaveBeenCalled();
    },
  );

  it('CA-RF37-F04 un 400 llega con los mensajes del backend unidos', async () => {
    fetchMock.mockResolvedValue(
      response(400, {
        statusCode: 400,
        message: ['monto debe ser mayor que cero', 'fecha inválida'],
        code: 'VALIDATION_ERROR',
      }),
    );

    const error = await createDebtPayment('deuda-papa', { amount: 0, date: 'x' }, key).catch(
      (e: unknown) => e,
    );

    expect(error).toMatchObject({
      status: 400,
      message: 'monto debe ser mayor que cero, fecha inválida',
    });
  });

  it.each(FUNCTIONS)('CA-RF37-F04 %s ante un 401 cierra la sesión', async (_name, call) => {
    fetchMock.mockResolvedValue(
      response(401, { statusCode: 401, message: 'x', code: 'INVALID_SESSION' }),
    );

    const error = await call().catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401 });
    expect(onSessionRejected).toHaveBeenCalled();
  });

  it.each(FUNCTIONS)('CA-RF37-F04 %s sin conexión entrega NetworkError', async (_name, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });
});
