import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getPeriodReport } from '@/lib/api/reports';

// Contrato de GET /reportes/periodo (criterios/03-reportes-ingresos-egresos.md, CA-RF17-14 a 21)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('obtenerReportePeriodo (GET /reportes/periodo)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const report = {
    from: '2026-10-01',
    to: '2026-10-31',
    income: 2800000,
    expenses: 1379700.5,
    cardPayments: 119802.13,
    debtPayments: 200000,
    borrowedMoney: 1000000,
    balance: 1100497.37,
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

  it('CA-RF17-14 sin periodo pide GET /reportes/periodo sin parámetros y con el JWT propio', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getPeriodReport();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/reports\/period$/);
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF17-15 un mes concreto se envía como mes, sin desde ni hasta', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getPeriodReport({ month: '2026-09' });

    const url = urlRequested();
    expect(url.pathname).toMatch(/\/reports\/period$/);
    expect(url.search).toBe('?month=2026-09');
    expect(url.searchParams.has('from')).toBe(false);
    expect(url.searchParams.has('to')).toBe(false);
  });

  it('CA-RF17-16 un rango se envía como desde y hasta, sin mes', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    await getPeriodReport({ from: '2026-10-10', to: '2026-10-20' });

    const url = urlRequested();
    expect(url.pathname).toMatch(/\/reports\/period$/);
    expect(url.searchParams.get('from')).toBe('2026-10-10');
    expect(url.searchParams.get('to')).toBe('2026-10-20');
    expect(url.searchParams.has('month')).toBe(false);
  });

  it('CA-RF17-17 entrega los ocho campos tal como llegan, sin redondear ni recalcular', async () => {
    fetchMock.mockResolvedValue(response(200, report));

    const result = await getPeriodReport();

    expect(result).toEqual(report);
    expect(result.expenses).toBe(1379700.5);
    expect(result.cardPayments).toBe(119802.13);
    expect(result.balance).toBe(1100497.37);
  });

  it('CA-RF17-18 un 400 llega como ApiError con los mensajes unidos y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['mes debe tener el formato YYYY-MM con un mes del 01 al 12'] }),
    );

    const failure = getPeriodReport({ month: '2026-13' });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 400,
      message: 'mes debe tener el formato YYYY-MM con un mes del 01 al 12',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF17-18 si el 400 trae varios mensajes, los une con coma', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde es obligatorio', 'hasta es obligatorio'] }),
    );

    await expect(getPeriodReport({ from: '2026-10-10', to: '' })).rejects.toMatchObject({
      status: 400,
      message: 'desde es obligatorio, hasta es obligatorio',
    });
  });

  it('CA-RF17-19 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(getPeriodReport()).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF17-19 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getPeriodReport()).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF17-19 con la sesión vencida localmente no llama al backend', async () => {
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });

    await expect(getPeriodReport({ month: '2026-09' })).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF17-20 sin conexión llega un NetworkError y no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getPeriodReport()).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF17-21 un 500 llega como ApiError 500 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'Error interno' }));

    const failure = getPeriodReport();

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
