import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { deleteLoan, listDebts, createLoan } from '@/lib/api/debts';

// Contrato de los préstamos recibidos: POST /deudas/prestamos, GET /deudas y
// DELETE /deudas/:deudaId/prestamos/:prestamoId (criterios/06-prestamos.md, CA-RF34-F27 a F29;
// coordinacion/contratos/deudas.md). El backend se simula con `fetch`.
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
const data = {
  creditor: 'Juan',
  amount: 500000,
  date: '2026-11-28',
  description: 'Para el arriendo',
  interestType: 'RATE' as const,
  interestValue: 0.02,
};
const debt = {
  id: 'deuda-1',
  creditor: 'Juan',
  interestType: 'RATE',
  interestValue: 0.02,
  settled: false,
  createdAt: '2026-11-28T15:00:00.000Z',
};
const loan = {
  id: 'p-1',
  amount: 500000.5,
  date: '2026-11-28',
  description: 'Para el arriendo',
  createdAt: '2026-11-28T15:00:00.000Z',
};

describe('adaptador de préstamos (/deudas)', () => {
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

  it('CA-RF34-F27 registrarPrestamo envía POST /deudas/prestamos con el JWT, la clave y exactamente los datos, y entrega el 201', async () => {
    const body201 = { debtCreated: true, debt, loan };
    fetchMock.mockResolvedValue(response(201, body201));

    const delivered = await createLoan(data, key);

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts\/loans$/);
    expect(direction.search).toBe('');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['Idempotency-Key']).toBe(key);
    expect(JSON.parse(init.body)).toStrictEqual(data);
    expect(delivered).toEqual(body201);
  });

  it('CA-RF34-F27 registrarPrestamo no agrega campos que no recibe', async () => {
    const minimum = { creditor: 'Papá', amount: 200000, date: '2026-11-27' };
    fetchMock.mockResolvedValue(response(201, { debtCreated: false, debt, loan }));

    await createLoan(minimum, key);

    expect(JSON.parse(request().init.body)).toStrictEqual(minimum);
  });

  it('CA-RF34-F28 listarDeudas pide GET /deudas y entrega items en su orden y sin redondear', async () => {
    const items = [
      { ...debt, id: 'deuda-z', creditor: 'Zoe', loans: [loan] },
      { ...debt, id: 'deuda-a', creditor: 'Ana', loans: [] },
    ];
    fetchMock.mockResolvedValue(response(200, { items }));

    const delivered = await listDebts();

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts$/);
    expect(direction.search).toBe('');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
    expect(delivered).toEqual(items);
    expect(delivered[0].loans[0].amount).toBe(500000.5);
  });

  it('CA-RF34-F28 listarDeudas sin deudas entrega un arreglo vacío', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [] }));

    await expect(listDebts()).resolves.toEqual([]);
  });

  it('CA-RF34-F29 eliminarPrestamo envía DELETE sin cuerpo y termina bien con el 204', async () => {
    fetchMock.mockResolvedValue(withoutBody);

    await expect(deleteLoan('deuda-1', 'p-1')).resolves.toBeFalsy();

    const { direction, init } = request();
    expect(direction.pathname).toMatch(/\/debts\/deuda-1\/loans\/p-1$/);
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.body).toBeUndefined();
  });

  const FUNCTIONS: [string, () => Promise<unknown>][] = [
    ['registrarPrestamo', () => createLoan(data, key)],
    ['listarDeudas', () => listDebts()],
    ['eliminarPrestamo', () => deleteLoan('deuda-1', 'p-1')],
  ];

  it.each(FUNCTIONS)(
    'CA-RF34-F29 %s entrega el error del backend como ApiError con su estado y code',
    async (_name, call) => {
      fetchMock.mockResolvedValue(
        response(409, { statusCode: 409, message: 'x', code: 'DEBT_HAS_PAYMENTS' }),
      );

      const error = await call().catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 409, code: 'DEBT_HAS_PAYMENTS' });
    },
  );

  it.each(FUNCTIONS)('CA-RF34-F29 %s sin conexión entrega NetworkError', async (_n, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });
});
