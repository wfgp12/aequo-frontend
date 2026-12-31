import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import NewTransaction from '@/app/new-transaction';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { MOBILE, setWidth, startRegister } from './helpers/navigation';
import { wait, flat, useClock, empty } from './helpers/card-purchase';
import { UUID } from './helpers/cards';

// Compra con tarjeta de punta a punta (criteria/05-compra-con-tarjeta.md, CA-RF26-F16, F18, F25 y F27, CA-RF27-F01 y
// F15, y el 401 de CA-RF26-F05) con el router, la sesión y los Adapters reales. Se simulan solo los bordes del
// sistema: Firebase/Google, el backend (fetch) y el almacenamiento. Hoy es el 19 de noviembre de 2026 (reloj simulado: la espera de 400 ms
// de la cuota se adelanta a mano).
const mockStore = new Map<string, string>();

jest.mock('@/global.css', () => ({}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => ({
  sessionStorage: {
    get: async () => mockStore.get('session') ?? null,
    set: async (v: string) => void mockStore.set('session', v),
    remove: async () => void mockStore.delete('session'),
  },
}));

const user = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
const routes = {
  _layout: Layout,
  index: Home,
  login: Login,
  profile: Profile,
  'new-transaction': NewTransaction,
};
const fetchMock = jest.fn();

const VISA_ID = '66a0b3c4d5e6f70012ab34cd';
const food = {
  id: 'cat-1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const visa = {
  id: VISA_ID,
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  createdAt: '2026-09-17T15:00:00.000Z',
  updatedAt: '2026-09-17T15:00:00.000Z',
};
const purchase = {
  id: '66b0b3c4d5e6f70012ab34cd',
  cardId: VISA_ID,
  categoryId: 'cat-1',
  type: 'PURCHASE',
  description: 'Alimentación',
  value: 1254700,
  installments: 12,
  date: '2026-11-19',
  firstPayment: '2026-12',
  lastPaymentMonth: '2027-11',
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  installment: 119802.1331718775,
  createdAt: '2026-11-19T17:00:00.000Z',
  updatedAt: '2026-11-19T17:00:00.000Z',
};

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
const sessionExpired = () =>
  response(401, { statusCode: 401, message: 'Sesión inválida o vencida', error: 'Unauthorized' });

type Init = { method: string; body?: string; headers: Record<string, string> };
type Backend = {
  cards?: () => unknown;
  installment?: (query: URLSearchParams) => unknown;
  buy?: () => unknown;
};

const installmentByDefault = (query: URLSearchParams) =>
  response(200, {
    installment: query.get('installments') === '1' ? Number(query.get('value')) : 119802.1331718775,
    lastPaymentMonth: '2027-11',
    appliedEffectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: false,
  });

/** Backend simulado: categorías, tarjetas, vista previa de la cuota y guardado de la compra. */
function backend({ cards, installment, buy }: Backend = {}) {
  fetchMock.mockImplementation(async (url: string, init: Init) => {
    const { pathname, searchParams } = new URL(url);
    if (url.includes('/categories?type=EXPENSE')) return response(200, { items: [food] });
    if (pathname.endsWith('/cards') && init.method === 'GET') {
      return cards ? cards() : response(200, { items: [visa] });
    }
    if (pathname.endsWith('/installment-preview'))
      return (installment ?? installmentByDefault)(searchParams);
    if (pathname.endsWith('/purchases') && init.method === 'POST') {
      return buy ? buy() : response(201, purchase);
    }
    return response(404, { message: 'no simulado' });
  });
}

const callsA = (ends: string, method: string) =>
  fetchMock.mock.calls.filter(
    ([url, init]) => new URL(url).pathname.endsWith(ends) && init.method === method,
  );

async function openHome() {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl: '/' });
}

async function toTheListOfCards() {
  await openHome();
  await startRegister('EXPENSE');
  await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), '125470000');
  await fireEvent.press(screen.getByText('Siguiente'));
  await fireEvent.press(await screen.findByLabelText('Alimentación'));
  await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));
}

async function toTheInstallments() {
  await toTheListOfCards();
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Visa Bancolombia, Tasa 29,21 % E.A.' }),
  );
  await screen.findByText('¿Cuántas cuotas?');
}

/** Deja pasar los 400 ms de la espera y que llegue la respuesta de la cuota. */
async function waitTheEstimate() {
  await wait(400);
  await empty();
}

/** Pasa de las cuotas (con 12 cuotas desde diciembre) al resumen. */
async function toTheSummary() {
  await toTheInstallments();
  await fireEvent.press(screen.getByRole('button', { name: '12 cuotas' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
  await waitTheEstimate();
  expect(flat()).toContain('$ 119.802 x 12');
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('¿Cuándo fue?');
  await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
  await screen.findByText('Resumen');
}

describe('Compra con tarjeta (integración)', () => {
  beforeEach(() => {
    setWidth(MOBILE);
    useClock();
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('CA-RF26-F16 y F27 el egreso con tarjeta recorre los pasos y guarda POST /tarjetas/:id/compras con el contrato del backend, sin crear un movimiento', async () => {
    backend();
    await toTheSummary();

    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(flat()).toContain('Último pago noviembre 2027');
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(flat()).toContain(
      'Registramos tu compra de $ 1.254.700 en Alimentación con Visa Bancolombia, a 12 cuotas de $ 119.802.',
    );

    expect(callsA('/purchases', 'POST')).toHaveLength(1);
    const [url, init] = callsA('/purchases', 'POST')[0];
    expect(new URL(url).pathname).toBe(`/cards/${VISA_ID}/purchases`);
    expect(init.headers.Authorization).toBe('Bearer jwt-guardado');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toMatch(UUID);
    expect(JSON.parse(init.body as string)).toEqual({
      description: 'Alimentación',
      categoryId: 'cat-1',
      value: 1254700,
      installments: 12,
      firstPayment: '2026-12',
      date: '2026-11-19',
    });
    expect(callsA('/transactions', 'POST')).toHaveLength(0);

    await fireEvent.press(screen.getByText('Listo'));
    await waitFor(() => expect(screen.queryByText('Nuevo egreso')).toBeNull());
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
  });

  it('CA-RF27-F01 la vista previa pide GET /tarjetas/:id/cuota con el valor, las cuotas y el primer pago, con el JWT, sin cuerpo y sin clave', async () => {
    backend();
    await toTheInstallments();
    await fireEvent.press(screen.getByRole('button', { name: '12 cuotas' }));
    await waitTheEstimate();
    expect(flat()).toContain('$ 119.802 x 12');

    const queries = callsA('/installment-preview', 'GET');
    expect(queries.length).toBeGreaterThanOrEqual(2);
    const [first, second] = [queries[0], queries[queries.length - 1]];
    const a = new URL(first[0]);
    expect(a.pathname).toBe(`/cards/${VISA_ID}/installment-preview`);
    expect(Object.fromEntries(a.searchParams)).toEqual({
      value: '1254700',
      installments: '1',
      firstPayment: '2026-11',
    });
    expect(Object.fromEntries(new URL(second[0]).searchParams)).toEqual({
      value: '1254700',
      installments: '12',
      firstPayment: '2026-11',
    });
    expect(second[1].headers.Authorization).toBe('Bearer jwt-guardado');
    expect(second[1].headers).not.toHaveProperty('Idempotency-Key');
    expect(second[1].body).toBeUndefined();
  });

  it('CA-RF26-F05 si el backend responde 401 al pedir las tarjetas vuelve al inicio de sesión', async () => {
    backend({ cards: sessionExpired });
    await toTheListOfCards();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });

  it('CA-RF27-F15 si el backend responde 401 en la vista previa vuelve al inicio de sesión', async () => {
    backend({ installment: sessionExpired });
    await toTheListOfCards();
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Visa Bancolombia, Tasa 29,21 % E.A.' }),
    );

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });

  it('CA-RF26-F25 si el backend responde 401 al guardar vuelve al inicio de sesión', async () => {
    backend({ buy: sessionExpired });
    await toTheSummary();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });
});
