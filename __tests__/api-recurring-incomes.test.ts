import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  createRecurringIncome,
  deleteRecurringIncome,
  generateRecurringIncomes,
  listRecurringIncomes,
  updateRecurringIncome,
} from '@/lib/api/recurring-incomes';
import { generated, INCOMES, SALARY } from './helpers/recurring-data';

// Contrato de ingresos recurrentes (coordination/contracts/ingresos-recurrentes.md) visto desde el adaptador
// (criteria/07-income-contributions.md). El backend se simula con `fetch`.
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
  categoryId: 'c-salary',
  description: 'Salario',
  amount: 3500000,
  dayOfMonth: 30,
  paymentMethod: 'TRANSFER' as const,
};
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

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
  const { pathname, search } = new URL(url);
  return {
    route: `${init.method} ${pathname}${search}`,
    headers: init.headers as Record<string, string>,
    body: init.body === undefined ? undefined : JSON.parse(init.body),
  };
};

describe('adaptador de ingresos recurrentes: lecturas y generación', () => {
  it('CA-RF44-F43 listRecurringIncomes hace GET /recurring-incomes con el JWT y entrega items sin redondear', async () => {
    const items = [{ ...SALARY, amount: 3500000.55 }, INCOMES[1]];
    fetchMock.mockResolvedValue(response(200, { items }));

    await expect(listRecurringIncomes()).resolves.toEqual(items);

    expect(request().route).toBe('GET /recurring-incomes');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
  });

  it('CA-RF44-F43 generateRecurringIncomes hace POST /recurring-incomes/generation, sin cuerpo, con la clave y la zona horaria', async () => {
    const items = [generated('t-1'), generated('t-2')];
    fetchMock.mockResolvedValue(response(201, { items }));

    await expect(generateRecurringIncomes(key)).resolves.toEqual(items);

    expect(request().route).toBe('POST /recurring-incomes/generation');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['Idempotency-Key']).toBe(key);
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().body).toBeUndefined();
  });

  it('CA-RF44-F43 generateRecurringIncomes entrega una lista vacía cuando nada vencía', async () => {
    fetchMock.mockResolvedValue(response(201, { items: [] }));

    await expect(generateRecurringIncomes(key)).resolves.toEqual([]);
  });
});

describe('adaptador de ingresos recurrentes: crear, editar y eliminar', () => {
  it('CA-RF44-F44 createRecurringIncome hace POST /recurring-incomes con exactamente los datos, la clave y la zona horaria', async () => {
    fetchMock.mockResolvedValue(response(201, SALARY));

    await expect(createRecurringIncome(data, key)).resolves.toEqual(SALARY);

    expect(request().route).toBe('POST /recurring-incomes');
    expect(request().headers['Idempotency-Key']).toBe(key);
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().body).toEqual(data);
  });

  it('CA-RF44-F44 updateRecurringIncome hace PATCH /recurring-incomes/:id solo con los cambios, con zona horaria y sin clave', async () => {
    fetchMock.mockResolvedValue(response(200, SALARY));

    await updateRecurringIncome('ri-salary', { active: false });

    expect(request().route).toBe('PATCH /recurring-incomes/ri-salary');
    expect(request().body).toEqual({ active: false });
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
    expect(request().headers['Idempotency-Key']).toBeUndefined();
  });

  it('CA-RF44-F44 el valor con decimales se envía tal cual', async () => {
    fetchMock.mockResolvedValue(response(201, SALARY));

    await createRecurringIncome({ ...data, amount: 3500000.55 }, key);

    expect(request().body.amount).toBe(3500000.55);
  });

  it('CA-RF44-F45 deleteRecurringIncome hace DELETE /recurring-incomes/:id sin cuerpo y termina bien con el 204', async () => {
    fetchMock.mockResolvedValue(withoutBody);

    await deleteRecurringIncome('ri-salary');

    expect(request().route).toBe('DELETE /recurring-incomes/ri-salary');
    expect(request().body).toBeUndefined();
  });
});

const CALLS: [string, () => Promise<unknown>][] = [
  ['listRecurringIncomes', () => listRecurringIncomes()],
  ['createRecurringIncome', () => createRecurringIncome(data, key)],
  ['updateRecurringIncome', () => updateRecurringIncome('ri-salary', { amount: 1 })],
  ['deleteRecurringIncome', () => deleteRecurringIncome('ri-salary')],
  ['generateRecurringIncomes', () => generateRecurringIncomes(key)],
];

describe('adaptador de ingresos recurrentes: errores', () => {
  it.each(CALLS)('CA-RF44-F45 %s entrega el error con su estado y code', async (_name, call) => {
    fetchMock.mockResolvedValue(
      response(404, { message: 'x', code: 'RECURRING_INCOME_NOT_FOUND', statusCode: 404 }),
    );

    const failure = await call().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 404, code: 'RECURRING_INCOME_NOT_FOUND' });
  });

  it.each([
    ['CATEGORY_NOT_FOUND', 404],
    ['IDEMPOTENCY_IN_PROGRESS', 409],
    ['IDEMPOTENCY_KEY_REUSED', 422],
  ])('CA-RF44-F45 createRecurringIncome conserva el code %s', async (code, status) => {
    fetchMock.mockResolvedValue(response(status, { message: 'x', code, statusCode: status }));

    await expect(createRecurringIncome(data, key)).rejects.toMatchObject({ status, code });
  });

  it.each(CALLS)('CA-RF44-F45 %s sin conexión entrega NetworkError', async (_name, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });

  it.each(CALLS)(
    'CA-RF44-F45 %s con una respuesta que no es JSON (un 502 del hosting) entrega NetworkError',
    async (_name, call) => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      });

      await expect(call()).rejects.toBeInstanceOf(NetworkError);
    },
  );

  it('CA-RF44-F02 un 401 de la generación cierra la sesión como en cualquier otra llamada', async () => {
    fetchMock.mockResolvedValue(
      response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }),
    );

    await expect(generateRecurringIncomes(key)).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });
});
