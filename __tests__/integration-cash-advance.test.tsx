import CashAdvance from '@/app/cash-advance';
import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Cards from '@/app/cards';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { wait, flat, useClock, empty } from './helpers/card-purchase';
import { UUID } from './helpers/cards';

// Avance en efectivo de punta a punta (criteria/05-compra-con-tarjeta.md, CA-RF28-F01, F03, F08, F10, F12 y F14) con
// el router, la sesión y los Adapters reales: se entra desde "Mis tarjetas" y se vuelve a ella. Se simulan solo los
// bordes del sistema: Firebase/Google, el backend (fetch) y el almacenamiento. Hoy es el 19 de noviembre de 2026
// (reloj simulado: la espera de 400 ms de la cuota se adelanta a mano).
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
  'cards/index': Cards,
  'cash-advance': CashAdvance,
};
const fetchMock = jest.fn();

const VISA_ID = '66a0b3c4d5e6f70012ab34cd';
const visa = {
  id: VISA_ID,
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  createdAt: '2026-09-17T15:00:00.000Z',
  updatedAt: '2026-09-17T15:00:00.000Z',
};
const cashAdvance = {
  id: '66b1b3c4d5e6f70012ab34cd',
  cardId: VISA_ID,
  categoryId: null,
  type: 'CASH_ADVANCE',
  description: 'Avance en efectivo',
  value: 500000,
  installments: 6,
  date: '2026-11-19',
  firstPayment: '2026-12',
  lastPaymentMonth: '2027-05',
  appliedEffectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  installment: 89741.0851,
  createdAt: '2026-11-19T17:00:00.000Z',
  updatedAt: '2026-11-19T17:00:00.000Z',
};

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
const sessionExpired = () =>
  response(401, { statusCode: 401, message: 'Sesión inválida o vencida', error: 'Unauthorized' });

type Init = { method: string; body?: string; headers: Record<string, string> };

/** Backend simulado: tarjetas, vista previa de la cuota y guardado del avance. */
function backend({ advance }: { advance?: () => unknown } = {}) {
  fetchMock.mockImplementation(async (url: string, init: Init) => {
    const { pathname, searchParams } = new URL(url);
    if (pathname.endsWith('/cards') && init.method === 'GET') {
      return response(200, { items: [visa] });
    }
    if (pathname.endsWith('/debt-summary')) {
      return response(200, { cards: 1234567.89, loans: 0, total: 1234567.89 });
    }
    if (pathname.endsWith('/installment-preview')) {
      return response(200, {
        installment: Number(searchParams.get('installments')) === 6 ? 89741.0851 : 500000,
        lastPaymentMonth: '2027-05',
        appliedEffectiveAnnualRate: 0.2921,
        interestFreeSingleInstallment: false,
      });
    }
    if (pathname.endsWith('/cash-advances') && init.method === 'POST') {
      return advance ? advance() : response(201, cashAdvance);
    }
    return response(404, { message: 'no simulado' });
  });
}

const callsA = (ends: string, method: string) =>
  fetchMock.mock.calls.filter(
    ([url, init]) => new URL(url).pathname.endsWith(ends) && init.method === method,
  );

async function openMyCards() {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl: '/cards' });
  await screen.findByText('Mis tarjetas');
}

async function openTheCashAdvance() {
  await openMyCards();
  await fireEvent.press(await screen.findByRole('button', { name: 'Avance en efectivo' }));
  await screen.findByText('¿Cuánto dinero necesitas?');
}

async function toTheSummary() {
  await openTheCashAdvance();
  await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');
  await fireEvent.press(screen.getByText('Siguiente'));
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Visa Bancolombia, Tasa 29,21 % E.A.' }),
  );
  await screen.findByText('¿Cuántas cuotas?');
  await fireEvent.press(screen.getByRole('button', { name: '6 cuotas' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
  await wait(400);
  await empty();
  expect(flat()).toContain('$ 89.741 x 6');
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('¿Cuándo fue?');
  await fireEvent.press(screen.getByText('Siguiente'));
  await screen.findByText('Resumen');
}

describe('Avance en efectivo (integración)', () => {
  beforeEach(() => {
    useClock();
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('CA-RF28-F01 el botón "Avance en efectivo" de "Mis tarjetas" lleva a la pantalla del avance', async () => {
    backend();

    await openTheCashAdvance();

    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
  });

  it('CA-RF28-F03 "Cerrar" vuelve a "Mis tarjetas" sin enviar nada', async () => {
    backend();
    await openTheCashAdvance();
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');

    await fireEvent.press(screen.getByLabelText('Cerrar'));

    expect(await screen.findByText('Mis tarjetas')).toBeOnTheScreen();
    expect(callsA('/cash-advances', 'POST')).toHaveLength(0);
  });

  it('CA-RF28-F08, F10 y F14 el avance guarda POST /tarjetas/:id/avances con el contrato del backend, confirma y "Listo" vuelve a "Mis tarjetas"', async () => {
    backend();
    await toTheSummary();

    expect(flat()).toContain('Último pago mayo 2027');
    expect(flat()).toContain(
      'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
    );
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(flat()).toContain(
      'Registramos tu avance de $ 500.000 con Visa Bancolombia, a 6 cuotas de $ 89.741. Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
    );
    expect(callsA('/cash-advances', 'POST')).toHaveLength(1);
    const [url, init] = callsA('/cash-advances', 'POST')[0];
    expect(new URL(url).pathname).toBe(`/cards/${VISA_ID}/cash-advances`);
    expect(init.headers.Authorization).toBe('Bearer jwt-guardado');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers['Idempotency-Key']).toMatch(UUID);
    expect(JSON.parse(init.body as string)).toEqual({
      value: 500000,
      installments: 6,
      firstPayment: '2026-12',
      date: '2026-11-19',
    });
    expect(callsA('/purchases', 'POST')).toHaveLength(0);
    expect(callsA('/transactions', 'POST')).toHaveLength(0);

    await fireEvent.press(screen.getByText('Listo'));

    expect(await screen.findByText('Mis tarjetas')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Avance en efectivo' })).toBeOnTheScreen();
  });

  it('CA-RF28-F12 si el backend responde 401 al guardar vuelve al inicio de sesión', async () => {
    backend({ advance: sessionExpired });
    await toTheSummary();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });
});
