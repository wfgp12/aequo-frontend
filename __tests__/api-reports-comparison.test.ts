import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getComparisonReport } from '@/lib/api/reports';

// Contrato de GET /reportes/comparacion (criterios/03-reportes-comparacion.md, CA-RF15-01 a 08 y CA-RF16-01 a 03)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('obtenerReporteComparacion (GET /reportes/comparacion)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const balance = {
    type: 'balance',
    from: '2026-06',
    to: '2026-09',
    periods: [
      { period: '2026-06', balance: 2000000 },
      { period: '2026-08', balance: -250000 },
      { period: '2026-09', balance: 1780197.87 },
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

  it('CA-RF15-01 un rango de meses se envía junto con el tipo, con el JWT propio', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance', { from: '2026-04', to: '2026-09' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).pathname).toMatch(/\/reports\/comparison$/);
    expect(new URL(url).search).toBe('?type=balance&from=2026-04&to=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF15-02 sin rango solo envía el tipo', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance');

    expect(urlRequested().search).toBe('?type=balance');
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/reports\/comparison\?type=balance$/);
  });

  it('CA-RF15-02 con un objeto vacío tampoco envía el rango', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance', {});

    expect(urlRequested().search).toBe('?type=balance');
  });

  it('CA-RF15-02 solo desde se envía sin hasta', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance', { from: '2026-04' });

    expect(urlRequested().search).toBe('?type=balance&from=2026-04');
    expect(urlRequested().searchParams.has('to')).toBe(false);
  });

  it('CA-RF15-02 solo hasta se envía sin desde', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance', { to: '2026-09' });

    expect(urlRequested().search).toBe('?type=balance&to=2026-09');
    expect(urlRequested().searchParams.has('from')).toBe(false);
  });

  it('CA-RF15-02 un extremo undefined no se envía y nunca aparece el texto undefined', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('balance', { from: undefined, to: '2026-09' });

    expect(fetchMock.mock.calls[0][0]).not.toContain('undefined');
    expect(urlRequested().search).toBe('?type=balance&to=2026-09');
  });

  it('CA-RF16-01 los tipos ingresos-egresos y categoria se envían tal cual, con el guion sin codificar', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    await getComparisonReport('income-expenses', { from: '2026-04', to: '2026-09' });
    await getComparisonReport('category', { from: '2026-04', to: '2026-09' });

    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe(
      '?type=income-expenses&from=2026-04&to=2026-09',
    );
    expect(new URL(fetchMock.mock.calls[1][0]).search).toBe(
      '?type=category&from=2026-04&to=2026-09',
    );
    expect(fetchMock.mock.calls[0][0]).not.toContain('%2D');
  });

  it('CA-RF15-03 la respuesta de balance llega tal cual: negativos, decimales, orden y sin rellenar julio', async () => {
    fetchMock.mockResolvedValue(response(200, balance));

    const result = await getComparisonReport('balance', { from: '2026-04', to: '2026-09' });

    expect(result).toEqual(balance);
    expect(result.type).toBe('balance');
    expect(result.from).toBe('2026-06');
    expect(result.to).toBe('2026-09');
    expect(result.periods.map((p) => p.period)).toEqual(['2026-06', '2026-08', '2026-09']);
    expect(result.periods.map((p) => p.balance)).toEqual([2000000, -250000, 1780197.87]);
  });

  it('CA-RF16-02 la respuesta de ingresos y egresos llega tal cual, sin redondear ni agregar balance', async () => {
    const incomeExpenses = {
      type: 'income-expenses',
      from: '2026-06',
      to: '2026-09',
      periods: [
        { period: '2026-06', income: 3000000, expenses: 1000000 },
        { period: '2026-09', income: 3000000, expenses: 1219802.13 },
      ],
    };
    fetchMock.mockResolvedValue(response(200, incomeExpenses));

    const result = await getComparisonReport('income-expenses', { from: '2026-04', to: '2026-09' });

    expect(result).toEqual(incomeExpenses);
    expect(result.periods.map((p) => p.expenses)).toEqual([1000000, 1219802.13]);
    expect(result.periods.every((p) => !('balance' in p))).toBe(true);
  });

  it('CA-RF16-03 la respuesta por categoría llega tal cual, con categoriaId nulo y la lista vacía', async () => {
    const byCategory = {
      type: 'category',
      from: '2026-09',
      to: '2026-11',
      periods: [
        {
          period: '2026-09',
          total: 1219802.13,
          categories: [
            {
              categoryId: '665f1c2e9b1d4a0012ab3a01',
              name: 'Alimentación',
              total: 719802.13,
              percentage: 59.0097,
            },
            { categoryId: null, name: 'Sin categoría', total: 500000, percentage: 40.9903 },
          ],
        },
        { period: '2026-11', total: 0, categories: [] },
      ],
    };
    fetchMock.mockResolvedValue(response(200, byCategory));

    const result = await getComparisonReport('category', { from: '2026-09', to: '2026-11' });

    expect(result).toEqual(byCategory);
    expect(result.periods[0].categories?.map((c) => c.name)).toEqual([
      'Alimentación',
      'Sin categoría',
    ]);
    expect(result.periods[0].categories?.[1].categoryId).toBeNull();
    expect(result.periods[1].categories).toEqual([]);
  });

  it('CA-RF15-04 sin movimientos y sin rango llega vacío y no es error', async () => {
    const empty = { type: 'balance', from: null, to: null, periods: [] };
    fetchMock.mockResolvedValue(response(200, empty));

    await expect(getComparisonReport('balance')).resolves.toEqual(empty);
  });

  it('CA-RF15-04 con rango y sin movimientos llega vacío con los extremos enviados', async () => {
    const empty = { type: 'balance', from: '2026-04', to: '2026-09', periods: [] };
    fetchMock.mockResolvedValue(response(200, empty));

    await expect(
      getComparisonReport('balance', { from: '2026-04', to: '2026-09' }),
    ).resolves.toEqual(empty);
  });

  it('CA-RF15-05 un 400 llega como ApiError con el texto del backend y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, { message: ['desde no puede ser posterior a hasta'] }),
    );

    const failure = getComparisonReport('balance', { from: '2026-09', to: '2026-04' });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 400,
      message: 'desde no puede ser posterior a hasta',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF15-05 el 400 por tipo inválido llega con su texto y, si trae varios mensajes, los une con coma', async () => {
    fetchMock.mockResolvedValueOnce(
      response(400, { message: ['tipo debe ser uno de: balance, ingresos-egresos, categoria'] }),
    );
    await expect(getComparisonReport('balance')).rejects.toMatchObject({
      status: 400,
      message: 'tipo debe ser uno de: balance, ingresos-egresos, categoria',
    });

    fetchMock.mockResolvedValueOnce(
      response(400, { message: ['desde debe ser un mes', 'hasta debe ser un mes'] }),
    );
    await expect(getComparisonReport('balance', { from: 'x', to: 'y' })).rejects.toMatchObject({
      status: 400,
      message: 'desde debe ser un mes, hasta debe ser un mes',
    });
  });

  it('CA-RF15-06 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(getComparisonReport('balance')).rejects.toMatchObject({ status: 401 });

    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-06 sin sesión no llama al backend', async () => {
    registerSessionHandler({ getSession: () => null, onSessionRejected });

    await expect(getComparisonReport('balance')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-06 con la sesión vencida localmente no llama al backend', async () => {
    registerSessionHandler({
      getSession: () => ({ accessToken: 'jwt-viejo', expiresAt: Date.now() - 1000 }),
      onSessionRejected,
    });

    await expect(
      getComparisonReport('balance', { from: '2026-04', to: '2026-09' }),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-07 sin conexión llega un NetworkError y no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(getComparisonReport('balance')).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF15-08 un 500 llega como ApiError 500 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'Error interno' }));

    const failure = getComparisonReport('balance');

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 500 });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
