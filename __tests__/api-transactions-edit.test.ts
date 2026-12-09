import { registerSessionHandler } from '@/lib/api/authenticated';
import { updateTransaction, deleteTransaction } from '@/lib/api/transactions';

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

describe('edición y eliminación de transacciones (PATCH y DELETE /transacciones/:id)', () => {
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

  describe('actualizarTransaccion', () => {
    const updated = {
      id: 't1',
      type: 'EXPENSE',
      amount: 50000,
      date: '2026-09-17',
      categoryId: 'c1',
      paymentMethod: 'DEBIT',
      description: 'Almuerzo',
      flowType: 'REGULAR',
      createdAt: 'x',
    };

    it('CA-RF08-25 envía PATCH /transacciones/:id con el JWT y solo los campos indicados', async () => {
      fetchMock.mockResolvedValue(response(200, updated));

      await expect(updateTransaction('t1', { amount: 50000 })).resolves.toEqual(updated);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/transactions\/t1$/);
      expect(init.method).toBe('PATCH');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(init.body)).toEqual({ amount: 50000 });
    });

    it('CA-RF08-25 no usa Idempotency-Key: el backend ya tolera repetir una edición', async () => {
      fetchMock.mockResolvedValue(response(200, updated));

      await updateTransaction('t1', { amount: 50000 });

      expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Idempotency-Key');
    });

    it('CA-RF08-25 una descripción vacía viaja como texto vacío, no se omite', async () => {
      fetchMock.mockResolvedValue(response(200, updated));

      await updateTransaction('t1', { description: '' });

      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ description: '' });
    });

    it('CA-RF08-25 el cambio de tipo viaja junto con la categoría', async () => {
      fetchMock.mockResolvedValue(response(200, updated));

      await updateTransaction('t1', { type: 'INCOME', categoryId: 'c9' });

      expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
        type: 'INCOME',
        categoryId: 'c9',
      });
    });

    it('CA-RF08-25 une los mensajes del 400', async () => {
      fetchMock.mockResolvedValue(
        response(400, {
          message: ['amount debe ser mayor que cero', 'categoryId no corresponde al tipo'],
        }),
      );

      await expect(updateTransaction('t1', { amount: 0 })).rejects.toMatchObject({
        status: 400,
        message: 'amount debe ser mayor que cero, categoryId no corresponde al tipo',
      });
      expect(onSessionRejected).not.toHaveBeenCalled();
    });

    it.each([404, 409])(
      'CA-RF08-25 un %s llega como ApiError y no cierra la sesión',
      async (status) => {
        fetchMock.mockResolvedValue(response(status, { message: 'x' }));

        await expect(updateTransaction('t1', { amount: 1 })).rejects.toMatchObject({ status });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it('CA-RF08-25 ante un 401 cierra la sesión', async () => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(updateTransaction('t1', { amount: 1 })).rejects.toMatchObject({
        status: 401,
      });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });
  });

  describe('eliminarTransaccion', () => {
    it('CA-RF08-26 envía DELETE /transacciones/:id con el JWT, sin cuerpo y sin clave, y resuelve con 204', async () => {
      fetchMock.mockResolvedValue(withoutBody);

      // Con 204 no hay nada que devolver: basta con que no falle
      await deleteTransaction('t1');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toMatch(/\/transactions\/t1$/);
      expect(init.method).toBe('DELETE');
      expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
      expect(init.headers).not.toHaveProperty('Idempotency-Key');
      expect(init.body).toBeUndefined();
    });

    it.each([404, 409])(
      'CA-RF08-26 un %s llega como ApiError y no cierra la sesión',
      async (status) => {
        fetchMock.mockResolvedValue(response(status, { message: 'x' }));

        await expect(deleteTransaction('t1')).rejects.toMatchObject({ status });
        expect(onSessionRejected).not.toHaveBeenCalled();
      },
    );

    it('CA-RF08-26 ante un 401 cierra la sesión', async () => {
      fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

      await expect(deleteTransaction('t1')).rejects.toMatchObject({ status: 401 });
      expect(onSessionRejected).toHaveBeenCalledTimes(1);
    });
  });
});
