import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { deletePurchase, listCardPurchases, updatePurchase } from '@/lib/api/cards';

// Contrato de ver, editar y eliminar compras: GET, PATCH y DELETE /cards/:cardId/purchases
// (criteria/19-compras-con-tarjeta.md). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
// 204: sin cuerpo, así que leerlo como JSON falla
const withoutBody = {
  ok: true,
  status: 204,
  statusText: 'No Content',
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
};

const CARD_ID = '66a0b3c4d5e6f70012ab34cd';
const PURCHASE_ID = '66b0b3c4d5e6f70012ab34cd';
const purchase = { id: PURCHASE_ID, type: 'PURCHASE', installment: 119802.1331718775 };
const advance = { id: 'otra', type: 'CASH_ADVANCE', categoryId: null, installment: 89741.0851 };

describe('adaptador de las compras de una tarjeta', () => {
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
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    return { url: new URL(url), init };
  };

  it('CA-RF33-04 pide todas las compras y avances, sin filtros, y las entrega en el orden recibido', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [advance, purchase] }));

    const delivered = await listCardPurchases(CARD_ID);

    const { url, init } = request();
    expect(url.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/purchases$`));
    expect(url.search).toBe('');
    expect(init.method).toBe('GET');
    expect(delivered).toEqual([advance, purchase]);
  });

  it('CA-RF33-14 edita con PATCH y solo los campos recibidos', async () => {
    fetchMock.mockResolvedValue(response(200, purchase));

    const delivered = await updatePurchase(CARD_ID, PURCHASE_ID, {
      description: 'Nevera nueva',
      firstPayment: '2027-01',
    });

    const { url, init } = request();
    expect(url.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/purchases/${PURCHASE_ID}$`));
    expect(init.method).toBe('PATCH');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({
      description: 'Nevera nueva',
      firstPayment: '2027-01',
    });
    expect(delivered).toEqual(purchase);
  });

  it('CA-RF33-23 elimina con DELETE, sin cuerpo, y acepta el 204', async () => {
    fetchMock.mockResolvedValue(withoutBody);

    await expect(deletePurchase(CARD_ID, PURCHASE_ID)).resolves.not.toThrow();

    const { url, init } = request();
    expect(url.pathname).toMatch(new RegExp(`/cards/${CARD_ID}/purchases/${PURCHASE_ID}$`));
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });

  const calls: [string, () => Promise<unknown>][] = [
    ['listar', () => listCardPurchases(CARD_ID)],
    ['editar', () => updatePurchase(CARD_ID, PURCHASE_ID, { value: 1 })],
    ['eliminar', () => deletePurchase(CARD_ID, PURCHASE_ID)],
  ];

  it.each(calls)('CA-RF33-20 al %s, el 404 conserva el estado y el código', async (_case, call) => {
    fetchMock.mockResolvedValue(
      response(404, {
        statusCode: 404,
        error: 'Not Found',
        message: 'Compra no encontrada',
        code: 'PURCHASE_NOT_FOUND',
      }),
    );

    const failure = await call().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 404, code: 'PURCHASE_NOT_FOUND' });
  });

  it.each(calls)('CA-RF33-09 al %s, un 401 cierra la sesión', async (_case, call) => {
    fetchMock.mockResolvedValue(response(401, { statusCode: 401, message: 'Unauthorized' }));

    await expect(call()).rejects.toBeInstanceOf(ApiError);
    expect(onSessionRejected).toHaveBeenCalled();
  });

  it.each(calls)('CA-RF33-19 al %s sin conexión, es un fallo de red', async (_case, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });
});
