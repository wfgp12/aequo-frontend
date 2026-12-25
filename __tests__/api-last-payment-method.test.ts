import { registerSessionHandler } from '@/lib/api/authenticated';
import { getLastPaymentMethod } from '@/lib/api/transactions';

// GET /transactions/last-payment-method (contrato registro-movimientos.md, issue #150).
const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
    onSessionRejected: jest.fn(),
  });
});
afterAll(() => registerSessionHandler(null));

it.each(['INCOME', 'EXPENSE'] as const)(
  'CA-RF06-147 pide el último método de %s con la sesión y devuelve la respuesta',
  async (type) => {
    const body = { paymentMethod: 'CREDIT_CARD', cardId: 'tj1' };
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => body });

    await expect(getLastPaymentMethod(type)).resolves.toEqual(body);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/transactions/last-payment-method\\?type=${type}$`));
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  },
);
