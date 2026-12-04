import { ApiError, NetworkError } from '@/lib/api/client';
import { registrarManejadorDeSesion } from '@/lib/api/autenticado';
import { obtenerRecomendaciones } from '@/lib/api/recomendaciones';

// Contrato de GET /ahorro/recomendaciones (criterios/04-recomendaciones.md, CA-RF46-F30 a F33)
function respuesta(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('adaptador de las recomendaciones de ahorro (GET /ahorro/recomendaciones)', () => {
  const fetchMock = jest.fn();
  const alRechazarSesion = jest.fn();
  let sesionVigente = true;

  const todas = {
    periodo: '2026-09',
    recomendaciones: [
      { codigo: 'SIN_META', mensaje: 'Todavía no defines tu meta.', datos: { ahorroDelMes: 80000.5 } },
      {
        codigo: 'GASTOS_SUPERAN_INGRESO',
        mensaje: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
        datos: { ingresoPropio: 2200000, egresos: 2350000.45, exceso: 150000.45 },
      },
      {
        codigo: 'META_EN_RIESGO',
        mensaje: 'Te faltan $ 250.000 para llegar a tu meta.',
        datos: { montoMeta: 1500000, ahorroDelMes: 1250000.1, faltante: 249999.9 },
      },
      {
        codigo: 'CATEGORIA_DISPARADA',
        mensaje: 'En Comida gastaste $ 120.000 más que el mes pasado.',
        datos: {
          categoriaId: '66a0b3c4d5e6f70012ab34cd',
          nombre: 'Comida',
          gastoMes: 320000.75,
          gastoMesAnterior: 200000.5,
          aumento: 120000.25,
          porcentajeAumento: 45.6789,
        },
      },
      {
        codigo: 'META_CUBIERTA',
        mensaje: '¡Vas muy bien! Ya cubriste tu meta.',
        datos: { montoMeta: 200000, ahorroDelMes: 300000.2, excedente: 100000.2 },
      },
    ],
  };

  beforeEach(() => {
    fetchMock.mockReset();
    alRechazarSesion.mockReset();
    sesionVigente = true;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
      () =>
        ({ resolvedOptions: () => ({ timeZone: 'America/Bogota' }) }) as unknown as Intl.DateTimeFormat,
    );
    registrarManejadorDeSesion({
      obtenerSesion: () =>
        sesionVigente ? { accessToken: 'jwt-vigente', expiraEn: Date.now() + 60_000 } : null,
      alRechazarSesion,
    });
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  afterAll(() => registrarManejadorDeSesion(null));

  it('CA-RF46-F30 pide GET /ahorro/recomendaciones con solo el mes, el JWT y la zona del dispositivo, sin cuerpo y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(respuesta(200, todas));

    await obtenerRecomendaciones('2026-09');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    const direccion = new URL(url);
    expect(direccion.pathname).toMatch(/\/ahorro\/recomendaciones$/);
    expect(direccion.search).toBe('?mes=2026-09');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['X-Zona-Horaria']).toBe('America/Bogota');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  it('CA-RF46-F30 otro mes se pide en el mismo parámetro', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { periodo: '2025-12', recomendaciones: [] }));

    await obtenerRecomendaciones('2025-12');

    expect(new URL(fetchMock.mock.calls[0][0]).search).toBe('?mes=2025-12');
  });

  it('CA-RF46-F31 entrega los cinco códigos tal cual, con los decimales intactos y en el mismo orden', async () => {
    fetchMock.mockResolvedValue(respuesta(200, todas));

    const resultado = await obtenerRecomendaciones('2026-09');

    expect(resultado).toEqual(todas);
    expect(resultado.recomendaciones.map((r) => r.codigo)).toEqual([
      'SIN_META',
      'GASTOS_SUPERAN_INGRESO',
      'META_EN_RIESGO',
      'CATEGORIA_DISPARADA',
      'META_CUBIERTA',
    ]);
    expect(resultado.recomendaciones[1].datos.egresos).toBe(2350000.45);
    expect(resultado.recomendaciones[3].datos.porcentajeAumento).toBe(45.6789);
  });

  it('CA-RF46-F31 con la lista vacía entrega el periodo y una lista vacía', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { periodo: '2026-09', recomendaciones: [] }));

    await expect(obtenerRecomendaciones('2026-09')).resolves.toEqual({
      periodo: '2026-09',
      recomendaciones: [],
    });
  });

  it('CA-RF46-F32 un código que el frontend no conoce no la rompe y llega intacto entre los demás', async () => {
    const conDesconocido = {
      periodo: '2026-09',
      recomendaciones: [
        todas.recomendaciones[1],
        { codigo: 'META_NUEVA', mensaje: 'Algo nuevo.', datos: { cosa: 1 } },
        todas.recomendaciones[4],
      ],
    };
    fetchMock.mockResolvedValue(respuesta(200, conDesconocido));

    await expect(obtenerRecomendaciones('2026-09')).resolves.toEqual(conDesconocido);
  });

  describe('errores del backend', () => {
    it('CA-RF46-F33 un 400 llega como ApiError con los mensajes unidos, su code y su action, y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        respuesta(400, {
          statusCode: 400,
          message: ['mes debe tener el formato YYYY-MM', 'property foo should not exist'],
          code: 'VALIDACION',
          action: 'Revisa los datos enviados',
        }),
      );

      const falla = obtenerRecomendaciones('2026-9');

      await expect(falla).rejects.toBeInstanceOf(ApiError);
      await expect(falla).rejects.toMatchObject({
        status: 400,
        message: 'mes debe tener el formato YYYY-MM, property foo should not exist',
        code: 'VALIDACION',
        action: 'Revisa los datos enviados',
      });
      expect(alRechazarSesion).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 un 500 llega como ApiError con su código y su code, y no cierra la sesión', async () => {
      fetchMock.mockResolvedValue(
        respuesta(500, { statusCode: 500, message: 'x', code: 'ERROR_INTERNO' }),
      );

      const falla = obtenerRecomendaciones('2026-09');

      await expect(falla).rejects.toBeInstanceOf(ApiError);
      await expect(falla).rejects.toMatchObject({ status: 500, code: 'ERROR_INTERNO' });
      expect(alRechazarSesion).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 un 401 cierra la sesión y llega como ApiError 401', async () => {
      fetchMock.mockResolvedValue(
        respuesta(401, { statusCode: 401, message: 'x', code: 'SESION_INVALIDA' }),
      );

      await expect(obtenerRecomendaciones('2026-09')).rejects.toMatchObject({ status: 401 });
      expect(alRechazarSesion).toHaveBeenCalledTimes(1);
    });

    it('CA-RF46-F33 sin respuesta del servidor llega un NetworkError', async () => {
      fetchMock.mockRejectedValue(new TypeError('Network request failed'));

      await expect(obtenerRecomendaciones('2026-09')).rejects.toBeInstanceOf(NetworkError);
      expect(alRechazarSesion).not.toHaveBeenCalled();
    });

    it('CA-RF46-F33 una página que no es JSON (502 mientras el servidor arranca) llega como NetworkError', async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      });

      await expect(obtenerRecomendaciones('2026-09')).rejects.toBeInstanceOf(NetworkError);
    });

    it('CA-RF46-F33 sin sesión no se llama al backend: se cierra la sesión y llega un ApiError 401', async () => {
      sesionVigente = false;

      await expect(obtenerRecomendaciones('2026-09')).rejects.toMatchObject({ status: 401 });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(alRechazarSesion).toHaveBeenCalledTimes(1);
    });
  });
});
