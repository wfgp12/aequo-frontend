import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import NewTransaction from '@/app/new-transaction';
import { longDate, today } from '@/lib/utils/dates';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { MOBILE, setWidth, startRegister } from './helpers/navigation';
import { GENERATION, homeQueryReply, withoutGeneration } from './helpers/generation-fetch';
import { keys, expectAmount } from './helpers/amount';

// Registro paso a paso (paquete 2.2.4) con el router, la sesión y los Adapters reales.
// Se simulan solo los bordes del sistema: Firebase/Google, el backend (fetch) y el almacenamiento.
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

const food = {
  id: 'c1',
  name: 'Alimentación',
  type: 'EXPENSE',
  isDefault: true,
  systemKey: 'FOOD',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const otherIncome = {
  id: 'c9',
  name: 'Otros ingresos',
  type: 'INCOME',
  isDefault: true,
  systemKey: 'OTHER_INCOME',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

const card = {
  id: 'tj1',
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
  createdAt: '2026-09-17T15:00:00.000Z',
  updatedAt: '2026-09-17T15:00:00.000Z',
};

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

type Init = { method: string; body?: string; headers: Record<string, string> };

/** Backend simulado: categorías por tipo y creación de transacciones según cada prueba. */
function backend(onCreate: (body: Record<string, unknown>) => unknown = () => response(201, {})) {
  fetchMock.mockImplementation(async (url: string, init: Init) => {
    if (GENERATION.test(url)) return response(201, { items: [] });
    const home = homeQueryReply(url, init);
    if (home) return home;
    if (url.includes('/categories?type=EXPENSE')) return response(200, { items: [food] });
    if (url.includes('/categories?type=INCOME')) return response(200, { items: [otherIncome] });
    if (url.endsWith('/cards') && init.method === 'GET') {
      return response(200, { items: [card] });
    }
    if (url.endsWith('/transactions') && init.method === 'POST') {
      return onCreate(JSON.parse(init.body as string));
    }
    return response(404, { message: 'no simulado' });
  });
}

function creations() {
  return fetchMock.mock.calls.filter(
    ([url, init]) => url.endsWith('/transactions') && init.method === 'POST',
  );
}

async function openHome() {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl: '/' });
}

async function writeAmount(amount: string) {
  await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), keys(amount));
  await fireEvent.press(screen.getByText('Siguiente'));
}

/** Recorre los pasos 1 a 4 de un egreso hasta quedar en el resumen. */
async function reachOnSummaryOfExpense() {
  await openHome();
  await startRegister('EXPENSE');
  await writeAmount('45000');
  await fireEvent.press(await screen.findByLabelText('Alimentación'));
  await fireEvent.press(await screen.findByLabelText('Tarjeta débito'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
  await screen.findByText('Resumen');
}

describe('Registro paso a paso (integración)', () => {
  beforeEach(() => {
    setWidth(MOBILE);
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('egreso completo: recorre los cinco pasos, revisa el resumen y guarda con el contrato del backend', async () => {
    backend(() =>
      response(201, {
        id: 't1',
        flowType: 'REGULAR',
        createdAt: '2026-09-17T10:00:00Z',
      }),
    );
    await openHome();

    await startRegister('EXPENSE');
    expect(await screen.findByText('Nuevo egreso')).toBeOnTheScreen();
    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    await writeAmount('45000');

    expect(await screen.findByText('2 de 5')).toBeOnTheScreen();
    await fireEvent.press(await screen.findByLabelText('Alimentación'));

    expect(await screen.findByText('3 de 5')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Tarjeta débito'));

    expect(await screen.findByText('4 de 5')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));

    expect(await screen.findByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByText('$ 45.000')).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByText('Tarjeta débito')).toBeOnTheScreen();
    expect(screen.getByText('Hoy')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Nota'), '  almuerzo con el equipo ');
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(
      screen.getByText(/Registramos tu egreso de \$ 45\.000 en Alimentación/),
    ).toBeOnTheScreen();

    expect(creations()).toHaveLength(1);
    const [, init] = creations()[0];
    expect(init.headers.Authorization).toBe('Bearer jwt-guardado');
    expect(JSON.parse(init.body)).toEqual({
      type: 'EXPENSE',
      amount: 45000,
      date: today(),
      categoryId: 'c1',
      paymentMethod: 'DEBIT',
      description: 'almuerzo con el equipo',
    });

    await fireEvent.press(screen.getByText('Listo'));
    await waitFor(() => expect(screen.queryByText('Nuevo egreso')).toBeNull());
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
  });

  it('ingreso: el título, las categorías y el tipo enviado son de ingreso, sin tarjeta de crédito ni nota vacía', async () => {
    backend();
    await openHome();

    await startRegister('INCOME');
    expect(await screen.findByText('Nuevo ingreso')).toBeOnTheScreen();
    await writeAmount('2500000');
    await fireEvent.press(await screen.findByLabelText('Otros ingresos'));

    expect(await screen.findByText('¿Cómo lo recibiste?')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Tarjeta crédito')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Transferencia'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
    await fireEvent.press(await screen.findByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(JSON.parse(creations()[0][1].body)).toEqual({
      type: 'INCOME',
      amount: 2500000,
      date: today(),
      categoryId: 'c9',
      paymentMethod: 'TRANSFER',
    });
  });

  it('otra fecha: se elige en el calendario y se envía como YYYY-MM-DD', async () => {
    backend();
    await openHome();
    await startRegister('EXPENSE');
    await writeAmount('1000');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Efectivo'));

    await fireEvent.press(await screen.findByText('Otra fecha'));
    const first = `${today().slice(0, 8)}01`;
    await fireEvent.press(screen.getByLabelText(longDate(first)));
    await fireEvent.press(screen.getByText('Siguiente'));
    await fireEvent.press(await screen.findByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(JSON.parse(creations()[0][1].body).date).toBe(first);
  });

  it('el monto en cero no deja avanzar y no se llama al backend', async () => {
    backend();
    await openHome();
    await startRegister('EXPENSE');

    await fireEvent.press(await screen.findByText('Siguiente'));

    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    // Al abrir con sesión la app pide la generación de ingresos recurrentes (CA-RF44-F01) y el Inicio sus consultas
    // de lectura: no son llamadas del registro. Lo que no puede haber es ninguna otra.
    expect(withoutGeneration(fetchMock)).toHaveLength(0);
    expect(creations()).toHaveLength(0);
  });

  it('CA-RF26-F01 la tarjeta de crédito lleva a elegir la tarjeta, sin aviso y sin enviar ningún movimiento', async () => {
    backend();
    await openHome();
    await startRegister('EXPENSE');
    await writeAmount('5000');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));

    await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));

    expect(await screen.findByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    expect(screen.queryByText(/se podrán registrar muy pronto/)).toBeNull();
    expect(screen.queryByText('¿Cuándo fue?')).toBeNull();
    expect(creations()).toHaveLength(0);
  });

  it('Atrás conserva lo que ya se escribió', async () => {
    backend();
    await openHome();
    await startRegister('EXPENSE');
    await writeAmount('45000');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await screen.findByText('3 de 5');

    await fireEvent.press(screen.getByText('Atrás'));
    await screen.findByText('2 de 5');
    await fireEvent.press(screen.getByText('Atrás'));

    expect(await screen.findByText('1 de 5')).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 45.000,00');
  });

  it('cerrar con la ✕ y «Sí, cancelar» vuelve al inicio sin guardar nada', async () => {
    backend();
    await openHome();
    await startRegister('EXPENSE');
    await writeAmount('45000');

    await fireEvent.press(await screen.findByLabelText('Cerrar'));
    expect(await screen.findByText('¿Seguro que quieres cancelar?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, cancelar' }));

    await waitFor(() => expect(screen.queryByText('Nuevo egreso')).toBeNull());
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    expect(creations()).toHaveLength(0);
  });

  it('si el backend rechaza el movimiento (400) avisa, conserva todo y permite reintentar', async () => {
    let attempts = 0;
    backend(() =>
      ++attempts === 1
        ? response(400, { message: ['categoryId debe ser un id de categoría válido'] })
        : response(201, {}),
    );
    await reachOnSummaryOfExpense();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText(/No pudimos guardar tu movimiento/)).toBeOnTheScreen();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByText('$ 45.000')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
  });

  it('si no hay conexión al guardar avisa con un mensaje de red', async () => {
    fetchMock.mockImplementation(async (url: string, init: Init) => {
      if (GENERATION.test(url)) return response(201, { items: [] });
      const home = homeQueryReply(url, init);
      if (home) return home;
      if (init.method === 'POST') throw new TypeError('Network request failed');
      return response(200, { items: [food] });
    });
    await reachOnSummaryOfExpense();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });

  it('si el backend responde 401 al guardar vuelve al login', async () => {
    backend(() =>
      response(401, {
        statusCode: 401,
        message: 'Sesión inválida o vencida',
        error: 'Unauthorized',
      }),
    );
    await reachOnSummaryOfExpense();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
  });

  it('dos toques seguidos en Guardar envían una sola petición', async () => {
    let finish!: (r: unknown) => void;
    backend(() => new Promise((resolvePromise) => (finish = resolvePromise)));
    await reachOnSummaryOfExpense();
    const save = screen.getByText('Guardar');

    await fireEvent.press(save);
    await fireEvent.press(save);
    expect(creations()).toHaveLength(1);

    finish(response(201, {}));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(1);
  });

  it('si el guardado falla se puede volver a guardar (la bandera se libera)', async () => {
    let attempts = 0;
    backend(() => (++attempts === 1 ? response(500, { message: 'error' }) : response(201, {})));
    await reachOnSummaryOfExpense();

    await fireEvent.press(screen.getByText('Guardar'));
    await screen.findByText(/No pudimos guardar tu movimiento/);
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
  });

  it('sin un tipo válido en la dirección vuelve al inicio en lugar de adivinar', async () => {
    backend();
    mockStore.set(
      'session',
      JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
    );

    await renderRouter(routes, { initialUrl: '/new-transaction?type=OTRO' });

    await waitFor(() => expect(screen.queryByText('Nuevo egreso')).toBeNull());
    expect(screen.getByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Registrar egreso' })).toBeNull();
    expect(screen.queryByText('Nuevo egreso')).toBeNull();
  });
});
