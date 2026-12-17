import { registerSessionHandler } from '@/lib/api/authenticated';
import {
  createFixedObligation,
  deleteBudget,
  deleteFixedObligation,
  getBudgetSummary,
  listBudgets,
  listFixedObligations,
  payFixedObligation,
  putBudget,
  undoFixedObligationPayment,
  updateFixedObligation,
} from '@/lib/api/budgets';
import { listPurchases } from '@/lib/api/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import { listTransactions } from '@/lib/api/transactions';
import { OBLIGATIONS, purchase, SUMMARY } from './helpers/budget-data';

// Contrato de presupuesto (coordination/contracts/presupuesto.md) visto desde el adaptador
// (criteria/07-budgets.md). El backend se simula con `fetch`.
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
  categoryId: 'c-serv',
  period: '2026-12',
  description: 'Internet',
  budgetedAmount: 80000,
};
const budget = { categoryId: 'c-serv', period: '2026-12', amount: 200000 };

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

const request = () => {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  const { pathname, search } = new URL(url);
  return {
    route: `${init.method} ${pathname}${search}`,
    headers: init.headers as Record<string, string>,
    body: init.body === undefined ? undefined : JSON.parse(init.body),
  };
};

describe('adaptador de presupuesto: lecturas', () => {
  it('CA-RF41-F04 getBudgetSummary hace GET /budgets/summary?period con el JWT y entrega la respuesta completa, sin redondear', async () => {
    fetchMock.mockResolvedValue(response(200, SUMMARY));

    await expect(getBudgetSummary('2026-12')).resolves.toEqual(SUMMARY);

    expect(request().route).toBe('GET /budgets/summary?period=2026-12');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF41-F04 listBudgets hace GET /budgets?period y entrega el contenido de items', async () => {
    const items = [{ id: 'b-1', ...budget, amount: 200000.55 }];
    fetchMock.mockResolvedValue(response(200, { items }));

    await expect(listBudgets('2026-12')).resolves.toEqual(items);

    expect(request().route).toBe('GET /budgets?period=2026-12');
  });

  it('CA-RF41-F04 listFixedObligations hace GET /fixed-obligations?period y entrega el contenido de items', async () => {
    fetchMock.mockResolvedValue(response(200, { items: OBLIGATIONS }));

    await expect(listFixedObligations('2026-12')).resolves.toEqual(OBLIGATIONS);

    expect(request().route).toBe('GET /fixed-obligations?period=2026-12');
  });
});

describe('adaptador de presupuesto: límites', () => {
  it('CA-RF39-F09 putBudget hace PUT /budgets con los datos y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, { id: 'b-1', ...budget }));

    await expect(putBudget(budget)).resolves.toEqual({ id: 'b-1', ...budget });

    expect(request().route).toBe('PUT /budgets');
    expect(request().body).toEqual(budget);
    expect(request().headers['Idempotency-Key']).toBeUndefined();
  });

  it('CA-RF39-F09 deleteBudget hace DELETE /budgets/:id sin cuerpo y termina bien con el 204', async () => {
    fetchMock.mockResolvedValue(withoutBody);

    await deleteBudget('b-1');

    expect(request().route).toBe('DELETE /budgets/b-1');
    expect(request().body).toBeUndefined();
  });
});

describe('adaptador de presupuesto: gastos fijos y pagos', () => {
  it('CA-RF40-F21 createFixedObligation hace POST /fixed-obligations con la clave y exactamente lo recibido', async () => {
    fetchMock.mockResolvedValue(response(201, OBLIGATIONS[1]));

    await expect(createFixedObligation(data, key)).resolves.toEqual(OBLIGATIONS[1]);

    expect(request().route).toBe('POST /fixed-obligations');
    expect(request().headers['Idempotency-Key']).toBe(key);
    expect(request().body).toEqual(data);
  });

  it.each([
    [
      'un pago nuevo',
      { expense: { amount: 130000, date: '2026-12-16', paymentMethod: 'TRANSFER' as const } },
    ],
    ['un movimiento ya anotado', { transactionId: 'tx-luz' }],
    ['una compra con tarjeta', { purchaseId: 'buy-internet' }],
  ])(
    'CA-RF40-F21 payFixedObligation con %s hace POST /fixed-obligations/:id/payment con la clave',
    async (_case, payment) => {
      fetchMock.mockResolvedValue(response(201, OBLIGATIONS[0]));

      await payFixedObligation('ob-energia', payment, key);

      expect(request().route).toBe('POST /fixed-obligations/ob-energia/payment');
      expect(request().headers['Idempotency-Key']).toBe(key);
      expect(request().body).toEqual(payment);
    },
  );

  it('CA-RF40-F21 updateFixedObligation hace PATCH /fixed-obligations/:id solo con los cambios', async () => {
    fetchMock.mockResolvedValue(response(200, OBLIGATIONS[1]));

    await updateFixedObligation('ob-energia', { budgetedAmount: 130000 });

    expect(request().route).toBe('PATCH /fixed-obligations/ob-energia');
    expect(request().body).toEqual({ budgetedAmount: 130000 });
  });

  it.each([
    [
      'deleteFixedObligation',
      () => deleteFixedObligation('ob-energia'),
      '/fixed-obligations/ob-energia',
    ],
    [
      'undoFixedObligationPayment',
      () => undoFixedObligationPayment('ob-energia'),
      '/fixed-obligations/ob-energia/payment',
    ],
  ])('CA-RF40-F21 %s hace DELETE sin cuerpo', async (_name, call, path) => {
    fetchMock.mockResolvedValue(withoutBody);

    await call();

    expect(request().route).toBe(`DELETE ${path}`);
    expect(request().body).toBeUndefined();
  });
});

describe('adaptador: compras de una tarjeta y movimientos', () => {
  it('CA-RF40-F22 listPurchases hace GET /cards/:cardId/purchases?type=PURCHASE y entrega items', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [purchase()] }));

    await expect(listPurchases('card-visa')).resolves.toEqual([purchase()]);

    expect(request().route).toBe('GET /cards/card-visa/purchases?type=PURCHASE');
  });

  it('CA-RF40-F14 listTransactions admite filtrar por type', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [], nextCursor: null }));

    await listTransactions({ from: '2026-11-01', type: 'EXPENSE', limit: 100 });

    expect(request().route).toBe('GET /transactions?from=2026-11-01&type=EXPENSE&limit=100');
  });
});

const CALLS: [string, () => Promise<unknown>][] = [
  ['getBudgetSummary', () => getBudgetSummary('2026-12')],
  ['listBudgets', () => listBudgets('2026-12')],
  ['putBudget', () => putBudget(budget)],
  ['deleteBudget', () => deleteBudget('b-1')],
  ['listFixedObligations', () => listFixedObligations('2026-12')],
  ['createFixedObligation', () => createFixedObligation(data, key)],
  ['updateFixedObligation', () => updateFixedObligation('ob-energia', { description: 'x' })],
  ['deleteFixedObligation', () => deleteFixedObligation('ob-energia')],
  ['payFixedObligation', () => payFixedObligation('ob-energia', { transactionId: 't' }, key)],
  ['undoFixedObligationPayment', () => undoFixedObligationPayment('ob-energia')],
  ['listPurchases', () => listPurchases('card-visa')],
];

describe('adaptador de presupuesto: errores', () => {
  it.each(CALLS)('CA-RF40-F22 %s entrega el error con su estado y code', async (_name, call) => {
    fetchMock.mockResolvedValue(
      response(409, { message: 'x', code: 'OBLIGATION_ALREADY_PAID', statusCode: 409 }),
    );

    const failure = await call().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 409, code: 'OBLIGATION_ALREADY_PAID' });
  });

  it.each(CALLS)('CA-RF40-F22 %s sin conexión entrega NetworkError', async (_name, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });
});
