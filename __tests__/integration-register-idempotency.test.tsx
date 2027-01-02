import Layout from '@/app/_layout';
import Home from '@/app/index';
import Login from '@/app/login';
import Profile from '@/app/profile';
import NewTransaction from '@/app/new-transaction';
import { fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { MOBILE, setWidth, startRegister } from './helpers/navigation';
import { CODES_AND_JARGON } from './helpers/errors';
import { fetchWithGeneration } from './helpers/generation-fetch';
import { keys } from './helpers/amount';
import { dismissWindow, expectNoWindow, expectInWindow, closeWindow } from './helpers/feedback';

// Clave de idempotencia del registro (criteria/02-registro-idempotencia.md) con el router, la sesión y los
// Adapters reales. Se simulan solo los bordes del sistema: Firebase/Google, el backend (fetch) y el almacenamiento.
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

// Mismo formato que valida el backend para Idempotency-Key
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}

type Init = { method: string; body?: string; headers: Record<string, string> };
type Result = ReturnType<typeof response> | Promise<unknown>;

/** Backend simulado: categorías y, según el intento, lo que responde la creación de transacciones. */
function backend(onCreate: (attempt: number) => Result | never = () => response(201, {})) {
  let attempt = 0;
  fetchMock.mockImplementation(async (url: string, init: Init) => {
    if (url.includes('/categories')) return response(200, { items: [food] });
    if (url.endsWith('/transactions') && init.method === 'POST') return onCreate(++attempt);
    return response(404, { message: 'no simulado' });
  });
}

function creations() {
  return fetchMock.mock.calls.filter(
    ([url, init]) => url.endsWith('/transactions') && init.method === 'POST',
  );
}

const keyOf = (index: number) => creations()[index][1].headers['Idempotency-Key'];
const bodyOf = (index: number) => JSON.parse(creations()[index][1].body);

async function openHome() {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl: '/' });
}

/** Desde el inicio, recorre los pasos 1 a 4 de un egreso de $45.000 hasta quedar en el resumen. */
async function goThroughExpense(amount = '45000') {
  await startRegister('EXPENSE');
  await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), keys(amount));
  await fireEvent.press(screen.getByText('Siguiente'));
  await fireEvent.press(await screen.findByLabelText('Alimentación'));
  await fireEvent.press(await screen.findByLabelText('Tarjeta débito'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
  await screen.findByText('Resumen');
}

async function reachOnSummary() {
  await openHome();
  await goThroughExpense();
}

describe('Registro: clave de idempotencia (integración)', () => {
  beforeEach(() => {
    setWidth(MOBILE);
    mockStore.clear();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('CA-RF06-16 la primera solicitud lleva una clave con formato de UUID', async () => {
    backend();
    await reachOnSummary();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(1);
    expect(keyOf(0)).toMatch(UUID);
  });

  it('CA-RF06-16 un registro nuevo con los mismos datos lleva una clave distinta', async () => {
    backend();
    await reachOnSummary();
    await fireEvent.press(screen.getByText('Guardar'));
    await screen.findByText('¡Listo!');
    await fireEvent.press(screen.getByText('Listo'));

    await goThroughExpense();
    await fireEvent.press(screen.getByText('Guardar'));

    await screen.findByText('¡Listo!');
    expect(creations()).toHaveLength(2);
    expect(bodyOf(1)).toEqual(bodyOf(0));
    expect(keyOf(1)).toMatch(UUID);
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  it('CA-RF06-17 tras un error del servidor, reintentar reutiliza la misma clave y los mismos datos', async () => {
    backend((attempt) => (attempt === 1 ? response(500, { message: 'error' }) : response(201, {})));
    await reachOnSummary();

    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No pudimos guardar tu movimiento/);
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toBe(keyOf(0));
    expect(bodyOf(1)).toEqual(bodyOf(0));
    expect(screen.queryByText(/No pudimos guardar tu movimiento/)).toBeNull();
  });

  it('CA-RF06-17 tras perder la conexión, reintentar reutiliza la misma clave', async () => {
    backend((attempt) => {
      if (attempt === 1) throw new TypeError('Network request failed');
      return response(201, {});
    });
    await reachOnSummary();

    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No hay conexión con el servidor/);
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toBe(keyOf(0));
    expect(screen.queryByText(/No hay conexión con el servidor/)).toBeNull();
  });

  it('CA-RF06-18 si el backend repite la respuesta del primer intento, el usuario ve la confirmación normal', async () => {
    // El primer intento sí se guardó pero el usuario no recibió la respuesta; el reintento recibe la repetida
    backend((attempt) => {
      if (attempt === 1) throw new TypeError('Network request failed');
      return response(201, { id: 't1', flowType: 'REGULAR', createdAt: 'x' });
    });
    await reachOnSummary();

    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No hay conexión con el servidor/);
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(
      screen.getByText(/Registramos tu egreso de \$ 45\.000 en Alimentación/),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('CA-RF06-19 con un 409 avisa que todavía se está guardando y reintenta con la misma clave', async () => {
    backend((attempt) =>
      attempt === 1
        ? response(409, {
            message: 'La petición ya se está procesando: espera su resultado antes de reintentar',
          })
        : response(201, {}),
    );
    await reachOnSummary();

    await fireEvent.press(screen.getByText('Guardar'));

    await expectInWindow(
      'Tu movimiento todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    );
    expect(screen.queryByText(/No pudimos guardar tu movimiento/)).toBeNull();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('CA-RF06-20 dos toques seguidos en Guardar envían una sola solicitud con una sola clave', async () => {
    let finish!: (r: unknown) => void;
    backend(() => new Promise((resolvePromise) => (finish = resolvePromise)));
    await reachOnSummary();
    const save = screen.getByText('Guardar');

    await fireEvent.press(save);
    await fireEvent.press(save);

    expect(creations()).toHaveLength(1);
    expect(keyOf(0)).toMatch(UUID);
    finish(response(201, {}));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(1);
  });

  it('CA-RF06-21 volver a pasos anteriores sin cambiar nada y guardar de nuevo conserva la clave', async () => {
    backend((attempt) => (attempt === 1 ? response(500, { message: 'error' }) : response(201, {})));
    await reachOnSummary();
    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No pudimos guardar tu movimiento/);

    await fireEvent.press(screen.getByText('Atrás'));
    await screen.findByText('4 de 5');
    await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
    await screen.findByText('5 de 5');
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toBe(keyOf(0));
    expect(bodyOf(1)).toEqual(bodyOf(0));
  });

  it('CA-RF06-22 si tras un rechazo claro cambia el monto, la nueva solicitud lleva una clave distinta', async () => {
    backend((attempt) => (attempt === 1 ? response(400, { message: 'error' }) : response(201, {})));
    await reachOnSummary();
    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No pudimos guardar tu movimiento/);

    for (const step of ['4 de 5', '3 de 5', '2 de 5', '1 de 5']) {
      await fireEvent.press(screen.getByText('Atrás'));
      await screen.findByText(step);
    }
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '5000000');
    await fireEvent.press(screen.getByText('Siguiente'));
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta débito'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
    await screen.findByText('5 de 5');
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(bodyOf(1).amount).toBe(50000);
    expect(keyOf(1)).toMatch(UUID);
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  it('CA-RF06-22 si tras un rechazo claro cambia la nota, la nueva solicitud lleva una clave distinta', async () => {
    backend((attempt) => (attempt === 1 ? response(400, { message: 'error' }) : response(201, {})));
    await reachOnSummary();
    await fireEvent.press(screen.getByText('Guardar'));
    await expectInWindow(/No pudimos guardar tu movimiento/);

    await fireEvent.changeText(screen.getByLabelText('Nota'), 'almuerzo con el equipo');
    await fireEvent.press(screen.getByText('Guardar'));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(creations()).toHaveLength(2);
    expect(bodyOf(1).description).toBe('almuerzo con el equipo');
    expect(keyOf(0)).toMatch(UUID);
    expect(keyOf(1)).toMatch(UUID);
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  // criteria/08-codigos-de-error.md: lo que manda el backend pasa por el adaptador real hasta la pantalla
  describe('códigos de error', () => {
    const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
    const PROCESSING =
      'Tu movimiento todavía se está guardando. Espera unos segundos e inténtalo de nuevo.';
    const GENERAL = 'No pudimos guardar tu movimiento. Revisa los datos e inténtalo de nuevo.';
    const bodyOfError = (status: number, code?: string, action?: string) =>
      response(status, {
        statusCode: status,
        error: 'x',
        message: 'mensaje del servidor',
        ...(code ? { code } : {}),
        ...(action ? { action } : {}),
      });
    /** La página que devuelve el hosting mientras el servidor arranca o está caído. */
    const pageOfHosting = (status: number) => ({
      ok: false,
      status,
      statusText: 'Service Unavailable',
      json: async () => {
        throw new SyntaxError('Unexpected token < in JSON');
      },
    });

    async function failTheFirst(first: unknown) {
      backend((attempt) => (attempt === 1 ? (first as never) : response(201, {})));
      await reachOnSummary();
      await fireEvent.press(screen.getByText('Guardar'));
      await screen.findAllByRole('alert');
    }

    async function retry() {
      await dismissWindow();
      await fireEvent.press(screen.getByText('Guardar'));
      await screen.findByText('¡Listo!');
      expect(creations()).toHaveLength(2);
    }

    it.each([502, 503])(
      'CA-RNF04-02 un %s que no es JSON al guardar se ve como sin conexión y reintenta con la misma clave',
      async (status) => {
        await failTheFirst(pageOfHosting(status));

        await expectInWindow(NETWORK);
        expect(screen.getByText('5 de 5')).toBeOnTheScreen();
        await retry();
        expect(keyOf(1)).toBe(keyOf(0));
        expect(bodyOf(1)).toEqual(bodyOf(0));
      },
    );

    it('CA-RNF04-02 un 503 que no es JSON al cargar el perfil se ve como sin conexión y deja reintentar', async () => {
      // La generación de ingresos recurrentes de la apertura (CA-RF44-F01) se responde aparte para que no consuma el 503
      fetchWithGeneration(fetchMock, pageOfHosting(503), response(200, user));
      mockStore.set(
        'session',
        JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
      );
      await renderRouter(routes, { initialUrl: '/profile' });

      expect(await screen.findByText(NETWORK)).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Reintentar'));

      expect(await screen.findByText('ana@correo.com')).toBeOnTheScreen();
    });

    it.each([
      [409, PROCESSING],
      [422, GENERAL],
    ])(
      'CA-RNF04-04 y CA-RNF04-08 un %s sin code (backend de hoy) se comporta como antes, con la misma clave',
      async (status, text) => {
        await failTheFirst(bodyOfError(status));

        await expectInWindow(text);
        await retry();
        expect(keyOf(1)).toBe(keyOf(0));
      },
    );

    it('CA-RNF04-07 con IDEMPOTENCIA_EN_PROCESO pide esperar y reintenta con la misma clave', async () => {
      await failTheFirst(
        bodyOfError(409, 'IDEMPOTENCY_IN_PROGRESS', 'Espera un momento antes de reintentar'),
      );

      await expectInWindow(PROCESSING);
      await retry();
      expect(keyOf(1)).toBe(keyOf(0));
    });

    it('CA-RNF04-22 si la categoría elegida ya no existe pide volver atrás y elegir otra, con el resumen intacto', async () => {
      await failTheFirst(bodyOfError(404, 'CATEGORY_NOT_FOUND', 'acción del servidor'));

      expect(screen.getByTestId('failure-window')).not.toHaveTextContent(CODES_AND_JARGON);

      await expectInWindow('Esta categoría ya no existe. Vuelve atrás y elige otra.');
      expect(screen.queryByText(/del servidor/)).toBeNull();
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
      expect(screen.getByText('Resumen')).toBeOnTheScreen();
    });

    it('CA-RNF04-08 con IDEMPOTENCIA_CLAVE_REUTILIZADA avisa que puede estar guardado y reintenta con otra clave', async () => {
      await failTheFirst(bodyOfError(422, 'IDEMPOTENCY_KEY_REUSED'));

      expect(screen.getByText(/Puede que ya se haya guardado/)).toBeOnTheScreen();
      expectNoWindow();
      expect(screen.queryByText(GENERAL)).toBeNull();
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
      await retry();
      expect(keyOf(1)).toMatch(UUID);
      expect(keyOf(1)).not.toBe(keyOf(0));
      expect(bodyOf(1)).toEqual(bodyOf(0));
    });

    it.each([
      ['CA-RNF04-16', 400, 'VALIDATION_ERROR'],
      ['CA-RNF04-17', 429, 'HTTP_ERROR'],
      ['CA-RNF04-17', 500, 'INTERNAL_ERROR'],
    ])(
      '%s un %s %s muestra el texto general, sin lo que manda el servidor, y reintenta con la misma clave',
      async (_id, status, code) => {
        await failTheFirst(bodyOfError(status, code, 'acción del servidor'));

        expect(screen.getByTestId('failure-window')).not.toHaveTextContent(CODES_AND_JARGON);

        await expectInWindow(GENERAL);
        expect(screen.queryByText(/del servidor/)).toBeNull();
        await retry();
        expect(keyOf(1)).toBe(keyOf(0));
      },
    );

    it('CA-RNF04-18 con un code que la pantalla no conoce muestra el message y el action que llegan del backend', async () => {
      await failTheFirst(bodyOfError(409, 'ALGO_NUEVO', 'Haz esto primero'));

      // El mensaje no trae punto: se mira cada parte en su sitio de la ventana
      const shown = within(await screen.findByTestId('failure-window'));
      expect(shown.getByText('mensaje del servidor')).toBeOnTheScreen();
      expect(shown.getByText('Haz esto primero')).toBeOnTheScreen();
      await closeWindow();
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    });

    it.each([
      ['con SESION_INVALIDA', 'INVALID_SESSION'],
      ['sin code', undefined],
      ['con un code desconocido', 'ALGO_NUEVO'],
    ])(
      'CA-RNF04-05 un 401 %s cierra la sesión y vuelve al inicio de sesión, sin aviso de la pantalla',
      async (_case, code) => {
        backend(() => bodyOfError(401, code, 'Vuelve a iniciar sesión'));
        await reachOnSummary();

        await fireEvent.press(screen.getByText('Guardar'));

        expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
        expect(mockStore.has('session')).toBe(false);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.queryByText(/del servidor/)).toBeNull();
      },
    );
  });
});
