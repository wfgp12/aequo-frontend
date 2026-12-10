import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getCategoryReport } from '@/lib/api/reports';

// Contrato de GET /reportes/categorias (criterios/03-reportes-por-categoria.md, CA-RF18-11 a 18)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('obtenerReporteCategorias (GET /reportes/categorias)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const report = {
    from: '2026-10-01',
    to: '2026-10-31',
    total: 1500000.5,
    categories: [
      {
        categoryId: '665f1c2e9b1d4a0012ab3a01',
        name: 'Alimentación',
        total: 1000000.25,
        percentage: 66.6666,
      },
      { categoryId: null, name: 'Sin categoría', total: 500000.25, percentage: 33.3333 },
    ],
  };

  const urlRequested = () => new URL(fetchMock.mock.calls[0][0]);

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

  it('CA-RF18-11 sin periodo pide GET /reportes/categorias sin parámetros y con el JWT propio', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getCategoryReport();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/reports\/categories$/);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF18-12 un mes concreto se envía como mes, sin desde ni hasta', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getCategoryReport({ month: '2026-09' });

    const url = urlRequested();
    expect(url.pathname).toMatch(/\/reports\/categories$/);
    expect(url.search).toBe('?month=2026-09');
    expect(url.searchParams.has('from')).toBe(false);
    expect(url.searchParams.has('to')).toBe(false);
  });

  it('CA-RF18-13 un rango se envía como desde y hasta, sin mes', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getCategoryReport({ from: '2026-10-10', to: '2026-10-20' });

    const url = urlRequested();
    expect(url.pathname).toMatch(/\/reports\/categories$/);
    expect(url.searchParams.get('from')).toBe('2026-10-10');
    expect(url.searchParams.get('to')).toBe('2026-10-20');
    expect(url.searchParams.has('month')).toBe(false);
  });

  it('CA-RF18-14 entrega el reporte tal como llega, en el mismo orden y sin redondear ni recalcular', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    const result = await getCategoryReport();

    expect(result).toEqual(report);
    expect(result.total).toBe(1500000.5);
    expect(result.categories.map((c) => c.name)).toEqual(['Alimentación', 'Sin categoría']);
    expect(result.categories[0].total).toBe(1000000.25);
    expect(result.categories[0].percentage).toBe(66.6666);
    expect(result.categories[1].categoryId).toBeNull();
    expect(result.categories[1].percentage).toBe(33.3333);
  });

  it('CA-RF18-15 un 400 llega como ApiError con los mensajes unidos y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['mes debe tener el formato YYYY-MM con un mes del 01 al 12'] }),
    );

    const failure = getCategoryReport({ month: '2026-13' });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 400,
      message: 'mes debe tener el formato YYYY-MM con un mes del 01 al 12',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF18-15 si el 400 trae varios mensajes, los une con coma', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde es obligatorio', 'hasta es obligatorio'] }),
    );

    await expect(getCategoryReport({ from: '2026-10-10', to: '' })).rejects.toMatchObject({
      status: 400,
      message: 'desde es obligatorio, hasta es obligatorio',
    });
  });

  it('CA-RF18-16 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(getCategoryReport()).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF18-16 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getCategoryReport()).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF18-16 con la sesión vencida localmente no llama al backend', async () => {
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });

    await expect(getCategoryReport({ month: '2026-09' })).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF18-17 sin conexión llega un NetworkError y no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getCategoryReport()).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF18-18 un 500 llega como ApiError 500 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'Error interno' }));

    const failure = getCategoryReport();

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
