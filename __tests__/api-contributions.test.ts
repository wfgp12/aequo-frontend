import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  getContributionSettings,
  getContributionsSummary,
  putContributionSettings,
} from '@/lib/api/contributions';
import { NEVER_SAVED, SETTINGS, SUMMARY } from './helpers/contributions-data';

// Contrato de aportes de seguridad social (coordination/contracts/aportes.md) visto desde el adaptador
// (criteria/07-income-contributions.md). El backend se simula con `fetch`.
function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const data = {
  active: true,
  contributionBase: 3500000,
  healthPercentage: 4,
  pensionPercentage: 4,
  arlPercentage: 0.522,
};

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
    onSessionRejected: jest.fn(),
  });
});
afterAll(() => registerSessionHandler(null));

const request = () => {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  const { pathname, search } = new URL(url);
  return {
    route: `${init.method} ${pathname}${search}`,
    headers: init.headers as Record<string, string>,
    body: init.body === undefined ? undefined : JSON.parse(init.body),
  };
};

describe('adaptador de aportes: lecturas', () => {
  it('CA-RF45-F28 getContributionSettings hace GET /contributions/settings con el JWT y entrega la respuesta completa', async () => {
    fetchMock.mockResolvedValue(response(200, SETTINGS));

    await expect(getContributionSettings()).resolves.toEqual(SETTINGS);

    expect(request().route).toBe('GET /contributions/settings');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
  });

  it('CA-RF45-F28 un updatedAt null llega como null', async () => {
    fetchMock.mockResolvedValue(response(200, NEVER_SAVED));

    const settings = await getContributionSettings();

    expect(settings.updatedAt).toBeNull();
    expect(settings).toEqual(NEVER_SAVED);
  });

  it('CA-RF45-F28 getContributionsSummary hace GET /contributions/summary?month con la zona horaria y entrega todo sin redondear', async () => {
    const summary = { ...SUMMARY, arl: 15660.4 };
    fetchMock.mockResolvedValue(response(200, summary));

    await expect(getContributionsSummary('2026-12')).resolves.toEqual(summary);

    expect(request().route).toBe('GET /contributions/summary?month=2026-12');
    expect(request().headers.Authorization).toBe('Bearer jwt-vigente');
    expect(request().headers['X-Time-Zone']).toBe(timeZone);
  });
});

describe('adaptador de aportes: guardar la configuración', () => {
  it('CA-RF45-F29 putContributionSettings hace PUT /contributions/settings con exactamente los cinco campos y sin Idempotency-Key', async () => {
    fetchMock.mockResolvedValue(response(200, { ...SETTINGS, ...data }));

    await expect(putContributionSettings(data)).resolves.toEqual({ ...SETTINGS, ...data });

    expect(request().route).toBe('PUT /contributions/settings');
    expect(request().body).toEqual(data);
    expect(Object.keys(request().body).sort()).toEqual(Object.keys(data).sort());
    expect(request().headers['Idempotency-Key']).toBeUndefined();
  });

  it('CA-RF45-F29 un valor con decimales se envía tal cual', async () => {
    fetchMock.mockResolvedValue(response(200, SETTINGS));

    await putContributionSettings({ ...data, contributionBase: 3000000.5 });

    expect(request().body.contributionBase).toBe(3000000.5);
  });
});

const CALLS: [string, () => Promise<unknown>][] = [
  ['getContributionSettings', () => getContributionSettings()],
  ['putContributionSettings', () => putContributionSettings(data)],
  ['getContributionsSummary', () => getContributionsSummary('2026-12')],
];

describe('adaptador de aportes: errores', () => {
  it.each(CALLS)('CA-RF45-F30 %s entrega el error con su estado y code', async (_name, call) => {
    fetchMock.mockResolvedValue(
      response(500, { message: 'x', code: 'INTERNAL_ERROR', statusCode: 500 }),
    );

    const failure = await call().catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
  });

  it('CA-RF45-F30 un VALIDATION_ERROR trae su message de varios textos ya unido', async () => {
    fetchMock.mockResolvedValue(
      response(400, {
        message: [
          'healthPercentage must not be greater than 100',
          'arlPercentage must be a number',
        ],
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      }),
    );

    const failure = await putContributionSettings(data).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
    expect((failure as ApiError).message).toContain(
      'healthPercentage must not be greater than 100',
    );
    expect((failure as ApiError).message).toContain('arlPercentage must be a number');
  });

  it('CA-RF45-F30 un 401 INVALID_SESSION llega con su código', async () => {
    fetchMock.mockResolvedValue(
      response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }),
    );

    await expect(getContributionSettings()).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_SESSION',
    });
  });

  it.each(CALLS)('CA-RF45-F30 %s sin conexión entrega NetworkError', async (_name, call) => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));

    await expect(call()).rejects.toBeInstanceOf(NetworkError);
  });

  it.each(CALLS)(
    'CA-RF45-F30 %s con una respuesta que no es JSON entrega NetworkError',
    async (_name, call) => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      });

      await expect(call()).rejects.toBeInstanceOf(NetworkError);
    },
  );
});
