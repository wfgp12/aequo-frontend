import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getTrendReport } from '@/lib/api/reports';

// Contrato de GET /reportes/evolucion (criterios/03-reportes-evolucion.md, CA-RF19-09 a 17)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('obtenerReporteEvolucion (GET /reportes/evolucion)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const report = {
    from: '2026-07',
    to: '2026-10',
    points: [
      { period: '2026-07', balance: 2000000 },
      { period: '2026-08', balance: 0 },
      { period: '2026-09', balance: -250000.5 },
      { period: '2026-10', balance: 699.7 },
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

  it('CA-RF19-09 sin periodo pide GET /reportes/evolucion sin parámetros y con el JWT propio', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/reports\/trend$/);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF19-09 con un objeto vacío tampoco envía parámetros', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport({});

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/reports\/trend$/);
  });

  it('CA-RF19-10 un rango se envía como desde y hasta', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport({ from: '2026-04', to: '2026-09' });

    const url = urlRequested();
    expect(url.pathname).toMatch(/\/reports\/trend$/);
    expect(url.search).toBe('?from=2026-04&to=2026-09');
  });

  it('CA-RF19-11 solo desde se envía sin hasta', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport({ from: '2026-04' });

    expect(urlRequested().search).toBe('?from=2026-04');
    expect(urlRequested().searchParams.has('to')).toBe(false);
  });

  it('CA-RF19-11 solo hasta se envía sin desde', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport({ to: '2026-09' });

    expect(urlRequested().search).toBe('?to=2026-09');
    expect(urlRequested().searchParams.has('from')).toBe(false);
  });

  it('CA-RF19-11 un extremo undefined no se envía y nunca aparece el texto undefined', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getTrendReport({ from: undefined, to: '2026-09' });

    expect(fetchMock.mock.calls[0][0]).not.toContain('undefined');
    expect(urlRequested().search).toBe('?to=2026-09');
  });

  it('CA-RF19-12 entrega la respuesta tal como llega, sin redondear, reordenar ni rellenar', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    const result = await getTrendReport({ from: '2026-07', to: '2026-10' });

    expect(result).toEqual(report);
    expect(result.from).toBe('2026-07');
    expect(result.to).toBe('2026-10');
    expect(result.points.map((p) => p.period)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
    ]);
    expect(result.points.map((p) => p.balance)).toEqual([2000000, 0, -250000.5, 699.7]);
  });

  it('CA-RF19-13 sin movimientos y sin rango llega vacío y no es error', async () => {
    const empty = { from: null, to: null, points: [] };
    fetchMock.mockResolvedValue(response(200, empty));

    await expect(getTrendReport()).resolves.toEqual(empty);
  });

  it('CA-RF19-13 con rango y sin movimientos llega vacío con los extremos enviados', async () => {
    const empty = { from: '2026-04', to: '2026-09', points: [] };
    fetchMock.mockResolvedValue(response(200, empty));

    await expect(getTrendReport({ from: '2026-04', to: '2026-09' })).resolves.toEqual(empty);
  });

  it('CA-RF19-14 un 400 llega como ApiError con el texto del backend y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde no puede ser posterior a hasta'] }),
    );

    const failure = getTrendReport({ from: '2026-09', to: '2026-04' });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 400,
      message: 'desde no puede ser posterior a hasta',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF19-14 si el 400 trae varios mensajes, los une con coma', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde debe ser un mes', 'hasta debe ser un mes'] }),
    );

    await expect(getTrendReport({ from: 'x', to: 'y' })).rejects.toMatchObject({
      status: 400,
      message: 'desde debe ser un mes, hasta debe ser un mes',
    });
  });

  it('CA-RF19-15 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(getTrendReport()).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF19-15 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getTrendReport()).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF19-15 con la sesión vencida localmente no llama al backend', async () => {
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });

    await expect(getTrendReport({ from: '2026-04', to: '2026-09' })).rejects.toMatchObject({
      status: 401,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF19-16 sin conexión llega un NetworkError y no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getTrendReport()).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF19-17 un 500 llega como ApiError 500 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'Error interno' }));

    const failure = getTrendReport();

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
