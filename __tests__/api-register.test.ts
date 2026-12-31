import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError } from '@/lib/api/client';
import { listCategories } from '@/lib/api/categories';
import { createTransaction } from '@/lib/api/transactions';

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const food = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

describe('Adapters del registro', () => {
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

  describe('listarCategorias', () => {
    it('pide las categorías del tipo indicado y devuelve los items', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [food] }));

      await expect(listCategories('EXPENSE')).resolves.toEqual([food]);

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/categories\?type=EXPENSE$/);
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    });

    it('sin tipo pide todas', async () => {
      fetchMock.mockResolvedValue(response(200, { items: [] }));
      await listCategories();
      expect(fetchMock.mock.calls[0][0]).toMatch(/\/categories$/);
    });

    it('ante un 401 cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        response(401, { message: 'Sesión inválida o vencida', error: 'Unauthorized' }),
      );
      await expect(listCategories('EXPENSE')).rejects.toBeInstanceOf(ApiError);
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });
  });

  describe('crearTransaccion', () => {
    const data = {
      type: 'EXPENSE' as const,
      amount: 45000,
      date: '2026-09-17',
      categoryId: 'c1',
      paymentMethod: 'DEBIT' as const,
      description: 'almuerzo',
    };

    // Contrato aprobado (criteria/02-registro-idempotencia.md): la clave entra como segundo parámetro
    const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';

    it('envía POST /transacciones con el contrato del backend y devuelve lo creado', async () => {
      const created = { ...data, id: 't1', flowType: 'REGULAR', createdAt: 'x' };
      fetchMock.mockResolvedValue(response(201, created));

      await expect(createTransaction(data, key)).resolves.toEqual(created);

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/transactions$/);
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(JSON.parse(init.body)).toEqual(data);
    });

    it('CA-RF06-15 envía la clave en el header Idempotency-Key y no dentro del cuerpo', async () => {
      fetchMock.mockResolvedValue(response(201, {}));

      await createTransaction(data, key);

      const [, init] = fetchMock.mock.calls[0];
      expect(init.headers['Idempotency-Key']).toBe(key);
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(JSON.parse(init.body)).toEqual(data);
      expect(init.body).not.toContain(key);
    });

    it('CA-RF06-15 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una acción nueva', async () => {
      fetchMock.mockResolvedValue(response(201, {}));
      const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';

      await createTransaction(data, key);
      await createTransaction(data, key);
      await createTransaction(data, otherKey);

      const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
      expect(keys).toEqual([key, key, otherKey]);
    });

    it('une los mensajes del 400, que empiezan por el nombre del campo', async () => {
      fetchMock.mockResolvedValue(
        response(400, {
          message: ['monto debe ser mayor que cero', 'fecha debe tener el formato YYYY-MM-DD'],
        }),
      );

      await expect(createTransaction(data, key)).rejects.toMatchObject({
        status: 400,
        message: 'monto debe ser mayor que cero, fecha debe tener el formato YYYY-MM-DD',
      });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it('ante un 401 cierra la sesión', async () => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));
      await expect(createTransaction(data, key)).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });

    it('CA-RF06-19 un 409 (todavía en proceso) llega como ApiError 409 y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        response(409, {
          message: 'La petición ya se está procesando: espera su resultado antes de reintentar',
        }),
      );

      await expect(createTransaction(data, key)).rejects.toMatchObject({ status: 409 });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });
  });
});
