import { registerSessionHandler } from '@/lib/api/authenticated';
import { createCard, getCard, listCards, updateCard } from '@/lib/api/cards';

// Las doce claves de la tarjeta (coordination/contracts/deuda-tarjetas.md, sección 2) y lo nuevo que viaja en el
// cuerpo, visto desde el adaptador (criteria/05-card-debt.md, CA-RF48-F04 y F05). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const fetchMock = jest.fn();
const KEY = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
const CARD_ID = '66a0b3c4d5e6f70012ab34cd';

const WITH_DATA = {
  id: CARD_ID,
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: true,
  creditLimit: 2500000.5,
  cutoffDay: 15,
  paymentDay: 28,
  totalDebt: 1234567.89123,
  availableCredit: 1265432.60877,
  nextPayment: { amount: 310000.4, date: '2026-10-28' },
  createdAt: '2026-09-17T15:00:00.000Z',
  updatedAt: '2026-09-17T15:00:00.000Z',
};
const WITHOUT_DATA = {
  ...WITH_DATA,
  id: 'otra',
  name: 'Amex',
  creditLimit: null,
  cutoffDay: null,
  paymentDay: null,
  totalDebt: 0,
  availableCredit: null,
  nextPayment: null,
};

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
    onSessionRejected: jest.fn(),
  });
});
afterAll(() => registerSessionHandler(null));

const sent = () => {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  return {
    route: `${init.method} ${new URL(url).pathname}`,
    headers: init.headers as Record<string, string>,
    body: init.body === undefined ? undefined : JSON.parse(init.body),
  };
};

describe('la tarjeta con cupo, días y deuda', () => {
  it('CA-RF48-F04 listCards entrega las doce claves de cada tarjeta tal cual, con los null como null y sin redondear', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [WITH_DATA, WITHOUT_DATA] }));

    const cards = await listCards();

    expect(cards).toEqual([WITH_DATA, WITHOUT_DATA]);
    expect(Object.keys(cards[0]).sort()).toEqual(Object.keys(WITH_DATA).sort());
    expect(Object.keys(cards[0])).toHaveLength(12);
    expect(cards[0]).toMatchObject({ totalDebt: 1234567.89123, creditLimit: 2500000.5 });
    expect(cards[1]).toMatchObject({
      creditLimit: null,
      cutoffDay: null,
      paymentDay: null,
      availableCredit: null,
      nextPayment: null,
      totalDebt: 0,
    });
  });

  it('CA-RF48-F04 getCard entrega la tarjeta tal cual, también con un cupo disponible negativo', async () => {
    const overdrawn = { ...WITH_DATA, availableCredit: -200000.25 };
    fetchMock.mockResolvedValue(response(200, overdrawn));

    await expect(getCard(CARD_ID)).resolves.toEqual(overdrawn);
  });

  it('CA-RF48-F04 GET /cards y GET /cards/:id llevan la zona horaria (la deuda depende del día de hoy en ella)', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [] }));
    await listCards();
    expect(sent().route).toBe('GET /cards');
    expect(sent().headers['X-Time-Zone']).toBe(timeZone);

    fetchMock.mockReset().mockResolvedValue(response(200, WITH_DATA));
    await getCard(CARD_ID);
    expect(sent().route).toBe(`GET /cards/${CARD_ID}`);
    expect(sent().headers['X-Time-Zone']).toBe(timeZone);
  });

  it('CA-RF48-F04 createCard y updateCard entregan la tarjeta que responde el backend, con sus doce claves', async () => {
    fetchMock.mockResolvedValue(response(201, WITH_DATA));
    await expect(createCard({ name: 'Visa Bancolombia' } as never, KEY)).resolves.toEqual(
      WITH_DATA,
    );

    fetchMock.mockReset().mockResolvedValue(response(200, WITHOUT_DATA));
    await expect(updateCard(CARD_ID, { creditLimit: null } as never)).resolves.toEqual(
      WITHOUT_DATA,
    );
  });

  it('CA-RF48-F05 createCard envía en el cuerpo exactamente lo dado, con el cupo y los días cuando vienen', async () => {
    fetchMock.mockResolvedValue(response(201, WITH_DATA));
    const data = {
      name: 'Visa Bancolombia',
      effectiveAnnualRate: 0.2921,
      interestFreeSingleInstallment: true,
      creditLimit: 2500000,
      cutoffDay: 15,
      paymentDay: 28,
    };

    await createCard(data as never, KEY);

    expect(sent().route).toBe('POST /cards');
    expect(sent().headers['Idempotency-Key']).toBe(KEY);
    expect(sent().body).toEqual(data);
  });

  it('CA-RF48-F05 createCard sin cupo ni días envía solo las tres claves de siempre', async () => {
    fetchMock.mockResolvedValue(response(201, WITHOUT_DATA));
    const data = {
      name: 'Amex',
      effectiveAnnualRate: 0.2421,
      interestFreeSingleInstallment: false,
    };

    await createCard(data, KEY);

    expect(Object.keys(sent().body).sort()).toEqual(Object.keys(data).sort());
  });

  it('CA-RF48-F05 updateCard envía solo lo cambiado y un null para borrar el dato guardado', async () => {
    fetchMock.mockResolvedValue(response(200, WITHOUT_DATA));
    const changes = { creditLimit: null, cutoffDay: 20 };

    await updateCard(CARD_ID, changes as never);

    expect(sent().route).toBe(`PATCH /cards/${CARD_ID}`);
    expect(sent().headers['Idempotency-Key']).toBeUndefined();
    expect(sent().body).toEqual({ creditLimit: null, cutoffDay: 20 });
  });
});
