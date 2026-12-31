import { registerSessionHandler } from '@/lib/api/authenticated';
import { deleteCategory, renameCategory } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';

// Contrato de PATCH y DELETE /categorias/:id (criteria/02-categorias-gestion.md, CA-RF11-F21 y CA-RF12-F09)
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
/** Un 204 no trae cuerpo: leerlo como JSON falla. */
const withoutContent = () => ({
  ok: true,
  status: 204,
  statusText: 'No Content',
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
});

const fetchMock = jest.fn();
const onSessionRejected = jest.fn();
const id = '66f0a1b2c3d4e5f601234567';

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

describe.each([
  ['CA-RF11-F21', 'renombrarCategoria', () => renameCategory(id, { name: 'Animales' })],
  ['CA-RF12-F09', 'eliminarCategoria', () => deleteCategory(id)],
])('%s %s: errores', (criterion, _name, call) => {
  it.each([400, 403, 404, 409, 500])(
    `${criterion} un %s llega como ApiError con su código y no cierra la sesión`,
    async (status) => {
      fetchMock.mockResolvedValue(response(status, { message: 'x' }));

      const failure = call();

      await expect(failure).rejects.toBeInstanceOf(ApiError);
      await expect(failure).rejects.toMatchObject({ status });
      expect(onSessionRejected).not.toHaveBeenCalled();
    },
  );

  it(`${criterion} ante un 401 cierra la sesión`, async () => {
    fetchMock.mockResolvedValue(response(401, { message: 'Sesión inválida o vencida' }));

    await expect(call()).rejects.toMatchObject({ status: 401 });
    expect(onSessionRejected).toHaveBeenCalledTimes(1);
  });

  it(`${criterion} sin respuesta del servidor llega un NetworkError`, async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
    expect(onSessionRejected).not.toHaveBeenCalled();
  });
});

describe('Peticiones según el contrato', () => {
  it('CA-RF11-F21 envía PATCH /categorias/:id con el JWT, solo el nombre y sin clave de idempotencia', async () => {
    const saved = {
      id,
      name: 'Animales',
      type: 'EXPENSE',
      isDefault: false,
      systemKey: null,
      icon: 'TAG' as const,
      entries: 12,
      usageCount: 0,
    };
    fetchMock.mockResolvedValue(response(200, saved));

    await expect(renameCategory(id, { name: 'Animales' })).resolves.toEqual(saved);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/categories/${id}$`));
    expect(init.method).toBe('PATCH');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
    expect(JSON.parse(init.body)).toEqual({ name: 'Animales' });
  });

  it.each([{ icon: 'PET' as const }, { name: 'Animales', icon: 'PET' as const }])(
    'CA-RF11-F27 envía en el PATCH solo lo que recibe: %j',
    async (changes) => {
      fetchMock.mockResolvedValue(response(200, { id, ...changes }));

      await renameCategory(id, changes);

      const [, init] = fetchMock.mock.calls[0];
      expect(init.method).toBe('PATCH');
      expect(JSON.parse(init.body)).toEqual(changes);
    },
  );

  it('CA-RF12-F09 envía DELETE /categorias/:id sin cuerpo y acepta el 204', async () => {
    fetchMock.mockResolvedValue(withoutContent());

    await deleteCategory(id);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/categories/${id}$`));
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.body).toBeUndefined();
  });
});
