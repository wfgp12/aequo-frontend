import { registerSessionHandler } from '@/lib/api/authenticated';
import { createCategory } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';

// Contrato de POST /categorias (criteria/02-categorias-crear.md, CA-RF10-F23 y F24)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

describe('crearCategoria (POST /categorias)', () => {
  const fetchMock = jest.fn();
  const onSessionRejected = jest.fn();
  const data = { name: 'Mascotas', type: 'EXPENSE' as const, icon: 'PET' as const };
  const key = '0b9d3c1e-6a52-4f7e-9d8e-2c4f1a7b5e60';
  const created = {
    id: 'c20',
    ...data,
    isDefault: false,
    systemKey: null,
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  };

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

  it('CA-RF10-F23 envía POST /categorias con el JWT, la clave en el header y solo nombre, tipo e icono en el cuerpo', async () => {
    fetchMock.mockResolvedValue(response(201, created));

    await expect(createCategory(data, key)).resolves.toEqual(created);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/categories$/);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toBe(key);
    expect(JSON.parse(init.body)).toEqual(data);
    expect(init.body).not.toContain(key);
  });

  it('CA-RF10-F23 envía el tipo INGRESO tal como lo recibe', async () => {
    fetchMock.mockResolvedValue(response(201, { ...created, type: 'INCOME' }));

    await createCategory({ name: 'Becas', type: 'INCOME', icon: 'TAG' }, key);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      name: 'Becas',
      type: 'INCOME',
      icon: 'TAG',
    });
  });

  it('CA-RF10-F23 cada llamada lleva la clave que recibe: la misma en un reintento y otra en una acción nueva', async () => {
    fetchMock.mockResolvedValue(response(201, created));
    const otherKey = '5f2d8a40-1c7b-4e39-8b6a-9d0e3f1a2c47';

    await createCategory(data, key);
    await createCategory(data, key);
    await createCategory(data, otherKey);

    const keys = fetchMock.mock.calls.map(([, init]) => init.headers['Idempotency-Key']);
    expect(keys).toEqual([key, key, otherKey]);
  });

  it('CA-RF10-F24 une los mensajes del 400 y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(400, {
        message: ['nombre no puede estar vacío', 'nombre debe tener máximo 40 caracteres'],
      }),
    );

    await expect(createCategory(data, key)).rejects.toMatchObject({
      status: 400,
      message: 'nombre no puede estar vacío, nombre debe tener máximo 40 caracteres',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it('CA-RF10-F24 el 409 de nombre repetido llega como ApiError 409 con el mensaje del backend y no cierra la sesión', async () => {
    fetchMock.mockResolvedValue(
      response(409, { message: 'Ya existe una categoría con ese nombre' }),
    );

    const failure = createCategory(data, key);

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 409,
      message: 'Ya existe una categoría con ese nombre',
    });
    expect(onSessionRejected).not.toHaveBeenCalled();
  });

  it.each([422, 500])(
    'CA-RF10-F24 un %s llega como ApiError con su código y no cierra la sesión',
    async (status) => {
      fetchMock.mockResolvedValue(response(status, { message: 'x' }));

      await expect(createCategory(data, key)).rejects.toMatchObject({ status });
      expect(onSessionRejected).not.toHaveBeenCalled();
    },
  );

  it('CA-RF10-F24 ante un 401 cierra la sesión', async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(createCategory(data, key)).rejects.toMatchObject({ status: 401 });
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it('CA-RF10-F24 sin respuesta del servidor llega un NetworkError', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(createCategory(data, key)).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});
