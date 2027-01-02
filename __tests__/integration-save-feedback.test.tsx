import Layout from '@/app/_layout';
import Categories from '@/app/categories';
import Home from '@/app/index';
import Login from '@/app/login';
import NewTransaction from '@/app/new-transaction';
import Profile from '@/app/profile';
import RecurringIncomes from '@/app/recurring-incomes';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import {
  expectFailure,
  expectNoToast,
  expectNoWindow,
  expectToast,
  NO_CONNECTION,
} from './helpers/feedback';
import { GENERATION, homeQueryReply } from './helpers/generation-fetch';
import { keys } from './helpers/amount';
import { pending, VIEW_ALL } from './helpers/cards';
import {
  goToProfile,
  MOBILE,
  openMoreSheet,
  openPlusSheet,
  setWidth,
  startRegister,
} from './helpers/navigation';
import { SALARY } from './helpers/recurring-data';
import { openModals } from './helpers/sheets';

// Los avisos con la app de verdad (criteria/26-save-feedback.md): el router, `app/_layout`, la sesión y los
// adaptadores reales. Se simulan solo los bordes: Firebase/Google, el backend (`fetch`) y el almacenamiento.
//
// Sin el envoltorio de `setup/avisos.ts`: aquí `FeedbackProvider` solo existe si `app/_layout` lo monta.
jest.unmock('@testing-library/react-native');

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
  categories: Categories,
  'new-transaction': NewTransaction,
  'recurring-incomes': RecurringIncomes,
};
const fetchMock = jest.fn();

const response = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: 'x',
  json: async () => body,
});

/** `onWrite` responde lo que no es una lectura. */
function backend(onWrite: () => unknown) {
  fetchMock.mockImplementation(async (url: string, init: { method?: string }) => {
    if (GENERATION.test(url)) return response(201, { items: [] });
    const home = homeQueryReply(url, init);
    if (home) return home;
    if ((init.method ?? 'GET') !== 'GET') return onWrite();
    if (url.includes('/categories')) return response(200, { items: [] });
    return response(200, user);
  });
}

async function open(initialUrl: string) {
  mockStore.set(
    'session',
    JSON.stringify({ accessToken: 'jwt-guardado', user, expiresAt: Date.now() + 60_000 }),
  );
  await renderRouter(routes, { initialUrl });
}

async function saveNewCategory() {
  await open('/categories');
  await fireEvent.press(await screen.findByRole('button', { name: /Nueva categoría/ }));
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mascotas');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
}

beforeEach(() => {
  setWidth(MOBILE);
  mockStore.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('Los avisos con la app real', () => {
  it('CA-RF06-227 un guardado que sale bien muestra su aviso breve', async () => {
    backend(() => response(201, { id: 'u-new', name: 'Mascotas', type: 'EXPENSE', icon: 'TAG' }));

    await saveNewCategory();

    await expectToast('Categoría guardada');
    expectNoWindow();
  });

  it('CA-RF06-232 un guardado que falla muestra la ventana de fallo', async () => {
    backend(() => response(500, { code: 'INTERNAL_ERROR', message: 'Internal server error' }));

    await saveNewCategory();

    await expectFailure({
      title: 'No pudimos guardar la categoría',
      action: 'Revisa el nombre e inténtalo de nuevo.',
    });
    expectNoToast();
  });

  it('CA-RF06-228 al eliminar la cuenta se ve «Cuenta eliminada» ya en el inicio de sesión', async () => {
    backend(() => ({ ok: true, status: 204, statusText: 'No Content', json: async () => ({}) }));
    await open('/');
    await goToProfile();
    await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
    await fireEvent.changeText(
      screen.getByLabelText('Escribe ELIMINAR para confirmar'),
      'ELIMINAR',
    );

    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(mockStore.has('session')).toBe(false);
    await expectToast('Cuenta eliminada');
  });
});

// iOS no presenta un Modal al lado de otro abierto (#181): con una hoja o un diálogo abiertos, la ventana de fallo de
// un guardado que seguía en curso tiene que pintarse dentro de esa ventana
describe('Un fallo que llega con otra ventana abierta', () => {
  /** Apaga «Salario» y deja la petición sin responder; devuelve cómo hacerla fallar. */
  async function toggleInFlight() {
    const slow = pending<never>();
    let held = false;
    fetchMock.mockImplementation(async (url: string, init: { method?: string }) => {
      if (held && (init.method ?? 'GET') !== 'GET') return slow.promise;
      if (GENERATION.test(url)) return response(201, { items: [] });
      const home = homeQueryReply(url, init);
      if (home) return home;
      if (url.includes('/recurring-incomes')) return response(200, { items: [SALARY] });
      if (url.includes('/categories')) return response(200, { items: [] });
      return response(200, user);
    });
    await open('/recurring-incomes');
    const toggle = await screen.findByRole('switch', { name: 'Salario' });
    held = true;
    await fireEvent(toggle, 'valueChange', false);
    return () => act(async () => slow.rejectPromise(new TypeError('Network request failed')));
  }

  type Node = ReturnType<typeof screen.getByTestId>;
  const modalOf = (element: Node) => {
    let node: Node | null = element;
    while (node && node.type !== 'Modal') node = node.parent;
    return node;
  };

  /** La ventana está dentro del mismo `Modal` que `text`, y no hay otro al lado. */
  async function expectWindowInside(text: string) {
    const shown = await screen.findByTestId('failure-window', VIEW_ALL);
    expect(within(shown).getByText(NO_CONNECTION, VIEW_ALL)).toBeOnTheScreen();
    // Como booleano: al fallar, Jest no sabe imprimir los elementos del router
    expect(modalOf(shown) === modalOf(screen.getByText(text, VIEW_ALL))).toBe(true);
    expect(openModals()).toHaveLength(1);
  }

  it('CA-RF06-240 con la hoja «Más» abierta, la ventana se ve dentro de ella', async () => {
    const fail = await toggleInFlight();
    await openMoreSheet();

    await fail();

    await expectWindowInside('Planificación');
  });

  it('CA-RF06-240 con la hoja de «+» abierta, la ventana se ve dentro de ella', async () => {
    const fail = await toggleInFlight();
    await openPlusSheet();

    await fail();

    await expectWindowInside('Registrar ingreso');
  });

  it('CA-RF06-240 con «¿Seguro que quieres cancelar?» abierto, la ventana se ve dentro de él', async () => {
    const fail = await toggleInFlight();
    await startRegister('INCOME');
    await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), keys('45000'));
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
    await screen.findByText('¿Seguro que quieres cancelar?');

    await fail();

    await expectWindowInside('¿Seguro que quieres cancelar?');
  });
});
