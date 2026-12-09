import { registerSessionHandler } from '@/lib/api/authenticated';
import { listTransactions } from '@/lib/api/transactions';

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('listarTransacciones (GET /transacciones)', () => {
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

  it('CA-RF02-01 sin filtros pide GET /transacciones con el JWT propio y devuelve la página', async () => {
    const page = { items: [], nextCursor: null };
    fetchMock.mockResolvedValue(response(200, page));

    await expect(listTransactions()).resolves.toEqual(page);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/transactions$/);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF02-01 envía desde, hasta, límite y cursor como parámetros, tal cual', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [], nextCursor: null }));

    await listTransactions({
      from: '2026-09-01',
      to: '2026-09-30',
      limit: 50,
      cursor: 'abc=',
    });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toMatch(/\/transactions$/);
    expect(url.searchParams.get('from')).toBe('2026-09-01');
    expect(url.searchParams.get('to')).toBe('2026-09-30');
    expect(url.searchParams.get('limit')).toBe('50');
    expect(url.searchParams.get('cursor')).toBe('abc=');
  });

  it('CA-RF02-01 omite los filtros vacíos o sin definir', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [], nextCursor: null }));

    await listTransactions({ from: '', to: undefined, cursor: '' });

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/transactions$/);
  });

  it('CA-RF02-01 un filtro sí enviado no arrastra a los omitidos', async () => {
    fetchMock.mockResolvedValue(response(200, { items: [], nextCursor: null }));

    await listTransactions({ from: '', to: '2026-10-29' });

    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get('to')).toBe('2026-10-29');
    expect(url.searchParams.has('from')).toBe(false);
    expect(url.searchParams.has('limit')).toBe(false);
    expect(url.searchParams.has('cursor')).toBe(false);
  });

  it('CA-RF02-01 ante un 401 cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(listTransactions()).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF02-01 un 400 llega con el mensaje del backend y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde no puede ser posterior a hasta'] }),
    );

    await expect(listTransactions({ from: '2026-10-01', to: '2026-09-01' })).rejects.toMatchObject({
      status: 400,
      message: 'desde no puede ser posterior a hasta',
    });

    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
