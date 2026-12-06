import { registrarManejadorDeSesion } from '@/lib/api/autenticado';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  consultarDeudas,
  eliminarAbono,
  listarAbonos,
  listarDeudas,
  registrarAbono,
} from '@/lib/api/deudas';

// Contrato de los abonos y de las cifras de GET /deudas (criterios/06-abonos.md, CA-RF38-F16 y CA-RF37-F01 a F04):
// GET /deudas, POST /deudas/:deudaId/abonos, GET /deudas/:deudaId/abonos y
// DELETE /deudas/:deudaId/abonos/:abonoId. El backend se simula con `fetch`.
function respuesta(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

// 204: el backend responde sin cuerpo, así que leerlo como JSON falla
const sinCuerpo = {
  ok: true,
  status: 204,
  statusText: 'No Content',
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
};

const clave = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';

const deudaBase = {
  id: 'deuda-papa',
  acreedor: 'Papá',
  tipoInteres: 'TASA',
  valorInteres: 0.015,
  saldada: false,
  creadaEn: '2026-11-28T15:00:00.000Z',
};
const cifras = { prestado: 333333.5, intereses: 14999.985, abonado: 100000.25, saldo: 348333.235 };
const prestamo = {
  id: 'p-1',
  monto: 333333.5,
  fecha: '2026-01-15',
  descripcion: 'Para el arriendo',
  creadaEn: '2026-11-28T15:00:00.000Z',
};
const abono = {
  id: 'abono-nov',
  monto: 100000.25,
  fecha: '2026-11-15',
  descripcion: 'Cuota de noviembre',
  creadaEn: '2026-11-28T15:00:00.000Z',
};

describe('adaptador de abonos y saldos (/deudas)', () => {
  const fetchMock = jest.fn();
  const alRechazarSesion = jest.fn();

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

  const peticion = () => {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    return { direccion: new URL(url), init };
  };

  it('CA-RF38-F16 consultarDeudas pide GET /deudas y entrega el total y las deudas tal cual, sin redondear ni recalcular', async () => {
    const cuerpo = {
      totalAdeudado: 1570000.4,
      items: [
        { ...deudaBase, id: 'deuda-z', acreedor: 'Zoe', ...cifras, prestamos: [prestamo] },
        { ...deudaBase, id: 'deuda-a', acreedor: 'Ana', ...cifras, saldo: -0.0000000001, prestamos: [] },
      ],
    };
    fetchMock.mockResolvedValue(respuesta(200, cuerpo));

    const entregado = await consultarDeudas();

    const { direccion, init } = peticion();
    expect(direccion.pathname).toMatch(/\/deudas$/);
    expect(direccion.search).toBe('');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
    expect(entregado).toEqual(cuerpo);
    expect(entregado.totalAdeudado).toBe(1570000.4);
    expect(entregado.items.map((d) => d.id)).toEqual(['deuda-z', 'deuda-a']);
    expect(entregado.items[0].intereses).toBe(14999.985);
    expect(entregado.items[0].saldo).toBe(348333.235);
    expect(entregado.items[1].saldo).toBe(-0.0000000001);
  });

  it('CA-RF38-F16 consultarDeudas sin deudas entrega el total en cero y un arreglo vacío', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { totalAdeudado: 0, items: [] }));

    await expect(consultarDeudas()).resolves.toEqual({ totalAdeudado: 0, items: [] });
  });

  it('CA-RF38-F16 listarDeudas hace la misma llamada y entrega solo los items, con sus cifras', async () => {
    const items = [{ ...deudaBase, ...cifras, prestamos: [prestamo] }];
    fetchMock.mockResolvedValue(respuesta(200, { totalAdeudado: 348333.235, items }));

    const entregado = await listarDeudas();

    const { direccion, init } = peticion();
    expect(direccion.pathname).toMatch(/\/deudas$/);
    expect(init.method).toBe('GET');
    expect(entregado).toEqual(items);
    expect(entregado[0].saldo).toBe(348333.235);
  });

  it('CA-RF37-F01 registrarAbono envía POST /deudas/:deudaId/abonos con el JWT, la clave y solo monto, fecha y nota', async () => {
    const cuerpo201 = { abono, deuda: { ...deudaBase, ...cifras } };
    fetchMock.mockResolvedValue(respuesta(201, cuerpo201));
    const datos = { monto: 100000, fecha: '2026-11-15', descripcion: 'Cuota' };

    const entregado = await registrarAbono('deuda-papa', datos, clave);

    const { direccion, init } = peticion();
    expect(direccion.pathname).toMatch(/\/deudas\/deuda-papa\/abonos$/);
    expect(direccion.search).toBe('');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toBe(clave);
    expect(JSON.parse(init.body)).toStrictEqual(datos);
    expect(entregado).toEqual(cuerpo201);
  });

  it('CA-RF37-F01 registrarAbono sin nota envía solo monto y fecha, sin descripcion ni null', async () => {
    fetchMock.mockResolvedValue(respuesta(201, { abono, deuda: { ...deudaBase, ...cifras } }));

    await registrarAbono('deuda-papa', { monto: 100000, fecha: '2026-11-15' }, clave);

    const { init } = peticion();
    expect(JSON.parse(init.body)).toStrictEqual({ monto: 100000, fecha: '2026-11-15' });
    expect(String(init.body)).not.toContain('null');
  });

  it('CA-RF37-F01 registrarAbono no pone X-Zona-Horaria a mano: solo viaja la del cliente compartido', async () => {
    fetchMock.mockResolvedValue(respuesta(201, { abono, deuda: { ...deudaBase, ...cifras } }));

    await registrarAbono('deuda-papa', { monto: 100000, fecha: '2026-11-15' }, clave);

    const { init } = peticion();
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zona) expect(init.headers['X-Zona-Horaria']).toBe(zona);
    expect(JSON.parse(init.body)).not.toHaveProperty('zona');
  });

  it('CA-RF37-F01 registrarAbono entrega la respuesta del 201 tal cual: el abono y la deuda con cifras, sin prestamos y con decimales', async () => {
    const cuerpo201 = { abono, deuda: { ...deudaBase, ...cifras, saldada: true } };
    fetchMock.mockResolvedValue(respuesta(201, cuerpo201));

    const entregado = await registrarAbono('deuda-papa', { monto: 100000.25, fecha: '2026-11-15' }, clave);

    expect(entregado.abono).toEqual(abono);
    expect(entregado.deuda).toEqual(cuerpo201.deuda);
    expect(entregado.deuda).not.toHaveProperty('prestamos');
    expect(entregado.abono.monto).toBe(100000.25);
    expect(entregado.deuda.saldo).toBe(348333.235);
    expect(entregado.deuda.saldada).toBe(true);
  });

  it('CA-RF37-F02 listarAbonos pide GET /deudas/:deudaId/abonos sin cuerpo ni clave y entrega items en su orden', async () => {
    const items = [
      { ...abono, id: 'abono-nov' },
      { ...abono, id: 'abono-oct', monto: 50000, fecha: '2026-10-20' },
    ];
    fetchMock.mockResolvedValue(respuesta(200, { items }));

    const entregado = await listarAbonos('deuda-papa');

    const { direccion, init } = peticion();
    expect(direccion.pathname).toMatch(/\/deudas\/deuda-papa\/abonos$/);
    expect(direccion.search).toBe('');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
    expect(entregado).toEqual(items);
    expect(entregado.map((a) => a.id)).toEqual(['abono-nov', 'abono-oct']);
  });

  it('CA-RF37-F02 listarAbonos con { items: [] } entrega un arreglo vacío', async () => {
    fetchMock.mockResolvedValue(respuesta(200, { items: [] }));

    await expect(listarAbonos('deuda-papa')).resolves.toEqual([]);
  });

  it('CA-RF37-F03 eliminarAbono envía DELETE /deudas/:deudaId/abonos/:abonoId sin cuerpo ni clave y termina bien con el 204', async () => {
    fetchMock.mockResolvedValue(sinCuerpo);

    await expect(eliminarAbono('deuda-papa', 'abono-nov')).resolves.toBeFalsy();

    const { direccion, init } = peticion();
    expect(direccion.pathname).toMatch(/\/deudas\/deuda-papa\/abonos\/abono-nov$/);
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(init.body).toBeUndefined();
  });

  const FUNCIONES: [string, () => Promise<unknown>][] = [
    ['consultarDeudas', () => consultarDeudas()],
    ['registrarAbono', () => registrarAbono('deuda-papa', { monto: 1000, fecha: '2026-11-15' }, clave)],
    ['listarAbonos', () => listarAbonos('deuda-papa')],
    ['eliminarAbono', () => eliminarAbono('deuda-papa', 'abono-nov')],
  ];

  it.each([
    [400, 'VALIDACION'],
    [404, 'DEUDA_NO_ENCONTRADA'],
    [404, 'ABONO_NO_ENCONTRADO'],
    [409, 'ABONO_EXCEDE_SALDO'],
    [409, 'DEUDA_SALDADA'],
    [409, 'DEUDA_ACTIVA_EXISTENTE'],
    [422, 'IDEMPOTENCIA_CLAVE_REUTILIZADA'],
    [500, 'ERROR_INTERNO'],
  ])('CA-RF37-F04 un %s %s llega como ApiError con su estado y su code, sin cerrar la sesión', async (status, code) => {
    for (const [, llamar] of FUNCIONES) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValue(respuesta(status, { statusCode: status, message: 'x', code }));

      const error = await llamar().catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status, code });
    }
    expect(alRechazarSesion).not.toHaveBeenCalled();
  });

  it('CA-RF37-F04 un 400 llega con los mensajes del backend unidos', async () => {
    fetchMock.mockResolvedValue(
      respuesta(400, { statusCode: 400, message: ['monto debe ser mayor que cero', 'fecha inválida'], code: 'VALIDACION' }),
    );

    const error = await registrarAbono('deuda-papa', { monto: 0, fecha: 'x' }, clave).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 400, message: 'monto debe ser mayor que cero, fecha inválida' });
  });

  it.each(FUNCIONES)('CA-RF37-F04 %s ante un 401 cierra la sesión', async (_nombre, llamar) => {
    fetchMock.mockResolvedValue(respuesta(401, { statusCode: 401, message: 'x', code: 'SESION_INVALIDA' }));

    const error = await llamar().catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401 });
    expect(alRechazarSesion).toHaveBeenCalled();
  });

  it.each(FUNCIONES)('CA-RF37-F04 %s sin conexión entrega NetworkError', async (_nombre, llamar) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(llamar()).rejects.toBeInstanceOf(NetworkError);
  });
});
