import { registrarManejadorDeSesion } from '@/lib/api/autenticado';
import { ApiError, NetworkError } from '@/lib/api/client';
import { obtenerReporteComparacion } from '@/lib/api/reportes';

// Contrato de GET /reportes/comparacion (criterios/03-reportes-comparacion.md, CA-RF15-01 a 08 y CA-RF16-01 a 03)
function respuesta(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('obtenerReporteComparacion (GET /reportes/comparacion)', () => {
  const fetchMock = jest.fn();
  const alRechazarSesion = jest.fn();
  const balance = {
    tipo: 'balance',
    desde: '2026-06',
    hasta: '2026-09',
    periodos: [
      { periodo: '2026-06', balance: 2000000 },
      { periodo: '2026-08', balance: -250000 },
      { periodo: '2026-09', balance: 1780197.87 },
    ],
  };

  const urlPedida = () => new URL(fetchMock.mock.calls[0][0]);

  beforeEach(() => {
    fetchMock.mockReset();
    alRechazarSesion.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    registrarManejadorDeSesion({
      obtenerSesion: () => ({ accessToken: 'jwt-vigente', expiraEn: Date.now() + 60_000 }),
      alRechazarSesion,
    });
  });
  afterAll(() => registrarManejadorDeSesion(null));

  it('CA-RF15-01 un rango de meses se envía junto con el tipo, con el JWT propio', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance', { desde: '2026-04', hasta: '2026-09' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).pathname).toMatch(/\/reportes\/comparacion$/);
    expect(new URL(url).search).toBe('?tipo=balance&desde=2026-04&hasta=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
  });

  it('CA-RF15-02 sin rango solo envía el tipo', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance');

    expect(urlPedida().search).toBe('?tipo=balance');
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/reportes\/comparacion\?tipo=balance$/);
  });

  it('CA-RF15-02 con un objeto vacío tampoco envía el rango', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance', {});

    expect(urlPedida().search).toBe('?tipo=balance');
  });

  it('CA-RF15-02 solo desde se envía sin hasta', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance', { desde: '2026-04' });

    expect(urlPedida().search).toBe('?tipo=balance&desde=2026-04');
    expect(urlPedida().searchParams.has('hasta')).toBe(false);
  });

  it('CA-RF15-02 solo hasta se envía sin desde', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance', { hasta: '2026-09' });

    expect(urlPedida().search).toBe('?tipo=balance&hasta=2026-09');
    expect(urlPedida().searchParams.has('desde')).toBe(false);
  });

  it('CA-RF15-02 un extremo undefined no se envía y nunca aparece el texto undefined', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('balance', { desde: undefined, hasta: '2026-09' });

    expect(fetchMock.mock.calls[0][0]).not.toContain('undefined');
    expect(urlPedida().search).toBe('?tipo=balance&hasta=2026-09');
  });

  it('CA-RF16-01 los tipos ingresos-egresos y categoria se envían tal cual, con el guion sin codificar', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    await obtenerReporteComparacion('ingresos-egresos', { desde: '2026-04', hasta: '2026-09' });
    await obtenerReporteComparacion('categoria', { desde: '2026-04', hasta: '2026-09' });

    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('?tipo=ingresos-egresos&desde=2026-04&hasta=2026-09');
    expect(new URL(fetchMock.mock.calls[1][0]).search).toBe('?tipo=categoria&desde=2026-04&hasta=2026-09');
    expect(fetchMock.mock.calls[0][0]).not.toContain('%2D');
  });

  it('CA-RF15-03 la respuesta de balance llega tal cual: negativos, decimales, orden y sin rellenar julio', async () => {
    fetchMock.mockResolvedValue(respuesta(200, balance));

    const resultado = await obtenerReporteComparacion('balance', { desde: '2026-04', hasta: '2026-09' });

    expect(resultado).toEqual(balance);
    expect(resultado.tipo).toBe('balance');
    expect(resultado.desde).toBe('2026-06');
    expect(resultado.hasta).toBe('2026-09');
    expect(resultado.periodos.map((p) => p.periodo)).toEqual(['2026-06', '2026-08', '2026-09']);
    expect(resultado.periodos.map((p) => p.balance)).toEqual([2000000, -250000, 1780197.87]);
  });

  it('CA-RF16-02 la respuesta de ingresos y egresos llega tal cual, sin redondear ni agregar balance', async () => {
    const ingresosEgresos = {
      tipo: 'ingresos-egresos',
      desde: '2026-06',
      hasta: '2026-09',
      periodos: [
        { periodo: '2026-06', ingresos: 3000000, egresos: 1000000 },
        { periodo: '2026-09', ingresos: 3000000, egresos: 1219802.13 },
      ],
    };
    fetchMock.mockResolvedValue(respuesta(200, ingresosEgresos));

    const resultado = await obtenerReporteComparacion('ingresos-egresos', { desde: '2026-04', hasta: '2026-09' });

    expect(resultado).toEqual(ingresosEgresos);
    expect(resultado.periodos.map((p) => p.egresos)).toEqual([1000000, 1219802.13]);
    expect(resultado.periodos.every((p) => !('balance' in p))).toBe(true);
  });

  it('CA-RF16-03 la respuesta por categoría llega tal cual, con categoriaId nulo y la lista vacía', async () => {
    const porCategoria = {
      tipo: 'categoria',
      desde: '2026-09',
      hasta: '2026-11',
      periodos: [
        {
          periodo: '2026-09',
          total: 1219802.13,
          categorias: [
            { categoriaId: '665f1c2e9b1d4a0012ab3a01', nombre: 'Alimentación', total: 719802.13, porcentaje: 59.0097 },
            { categoriaId: null, nombre: 'Sin categoría', total: 500000, porcentaje: 40.9903 },
          ],
        },
        { periodo: '2026-11', total: 0, categorias: [] },
      ],
    };
    fetchMock.mockResolvedValue(respuesta(200, porCategoria));

    const resultado = await obtenerReporteComparacion('categoria', { desde: '2026-09', hasta: '2026-11' });

    expect(resultado).toEqual(porCategoria);
    expect(resultado.periodos[0].categorias?.map((c) => c.nombre)).toEqual(['Alimentación', 'Sin categoría']);
    expect(resultado.periodos[0].categorias?.[1].categoriaId).toBeNull();
    expect(resultado.periodos[1].categorias).toEqual([]);
  });

  it('CA-RF15-04 sin movimientos y sin rango llega vacío y no es error', async () => {
    const vacio = { tipo: 'balance', desde: null, hasta: null, periodos: [] };
    fetchMock.mockResolvedValue(respuesta(200, vacio));

    await expect(obtenerReporteComparacion('balance')).resolves.toEqual(vacio);
  });

  it('CA-RF15-04 con rango y sin movimientos llega vacío con los extremos enviados', async () => {
    const vacio = { tipo: 'balance', desde: '2026-04', hasta: '2026-09', periodos: [] };
    fetchMock.mockResolvedValue(respuesta(200, vacio));

    await expect(obtenerReporteComparacion('balance', { desde: '2026-04', hasta: '2026-09' })).resolves.toEqual(vacio);
  });

  it('CA-RF15-05 un 400 llega como ApiError con el texto del backend y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(respuesta(400, { message: ['desde no puede ser posterior a hasta'] }));

    const falla = obtenerReporteComparacion('balance', { desde: '2026-09', hasta: '2026-04' });

    await expect(falla).rejects.toBeInstanceOf(ApiError);
    await expect(falla).rejects.toMatchObject({ status: 400, message: 'desde no puede ser posterior a hasta' });
    expect(alRechazarSesion).not.toHaveBeenCalled();
  });

  it('CA-RF15-05 el 400 por tipo inválido llega con su texto y, si trae varios mensajes, los une con coma', async () => {
    fetchMock.mockResolvedValueOnce(
      respuesta(400, { message: ['tipo debe ser uno de: balance, ingresos-egresos, categoria'] }),
    );
    await expect(obtenerReporteComparacion('balance')).rejects.toMatchObject({
      status: 400,
      message: 'tipo debe ser uno de: balance, ingresos-egresos, categoria',
    });

    fetchMock.mockResolvedValueOnce(respuesta(400, { message: ['desde debe ser un mes', 'hasta debe ser un mes'] }));
    await expect(obtenerReporteComparacion('balance', { desde: 'x', hasta: 'y' })).rejects.toMatchObject({
      status: 400,
      message: 'desde debe ser un mes, hasta debe ser un mes',
    });
  });

  it('CA-RF15-06 un 401 cierra la sesión local y llega como ApiError 401', async () => {
    fetchMock.mockResolvedValue(respuesta(401, { message: 'Sesión inválida o vencida' }));

    await expect(obtenerReporteComparacion('balance')).rejects.toMatchObject({ status: 401 });

    expect(alRechazarSesion).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-06 sin sesión no llama al backend', async () => {
    registrarManejadorDeSesion({ obtenerSesion: () => null, alRechazarSesion });

    await expect(obtenerReporteComparacion('balance')).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(alRechazarSesion).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-06 con la sesión vencida localmente no llama al backend', async () => {
    registrarManejadorDeSesion({
      obtenerSesion: () => ({ accessToken: 'jwt-viejo', expiraEn: Date.now() - 1000 }),
      alRechazarSesion,
    });

    await expect(obtenerReporteComparacion('balance', { desde: '2026-04', hasta: '2026-09' })).rejects.toMatchObject({
      status: 401,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(alRechazarSesion).toHaveBeenCalledTimes(1);
  });

  it('CA-RF15-07 sin conexión llega un NetworkError y no cierra la sesión', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(obtenerReporteComparacion('balance')).rejects.toBeInstanceOf(NetworkError);
    expect(alRechazarSesion).not.toHaveBeenCalled();
  });

  it('CA-RF15-08 un 500 llega como ApiError 500 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(respuesta(500, { message: 'Error interno' }));

    const falla = obtenerReporteComparacion('balance');

    await expect(falla).rejects.toBeInstanceOf(ApiError);
    await expect(falla).rejects.toMatchObject({ status: 500 });
    expect(alRechazarSesion).not.toHaveBeenCalled();
  });
});
