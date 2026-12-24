import NewTransaction from '@/app/new-transaction';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { writeValue } from './helpers/card-purchase';
import {
  chip,
  DESKTOP,
  fillIn,
  MOBILE,
  noteField,
  save,
  serve,
  setWidth,
  showForm,
  writeAmount,
} from './helpers/register-desktop';

// Aviso del navegador al recargar o cerrar la pestaña (criteria/13-mejoras-registro.md, CA-RF06-59 a 64, issue #143).
// La web se simula con `Platform.OS` y los eventos de `window`.
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

type Handler = (event: unknown) => unknown;
const handlers = new Set<Handler>();
const web = globalThis as unknown as Record<string, unknown> & { window: Record<string, unknown> };
const original = {
  add: web.window.addEventListener,
  remove: web.window.removeEventListener,
  local: web.localStorage,
  session: web.sessionStorage,
};
const setItem = jest.fn();

/** Recargar o cerrar la pestaña: ¿el navegador mostraría su aviso? */
function reloadWarns() {
  const event = { preventDefault: jest.fn(), returnValue: undefined as unknown };
  const all = [...handlers, web.window.onbeforeunload as Handler | null].filter(Boolean);
  const results = all.map((handler) => (handler as Handler)(event));
  return (
    event.preventDefault.mock.calls.length > 0 ||
    event.returnValue !== undefined ||
    results.some((result) => typeof result === 'string')
  );
}

beforeEach(() => {
  handlers.clear();
  setItem.mockReset();
  serve();
  setWidth(MOBILE);
  web.window.addEventListener = (type: string, handler: Handler) => {
    if (type === 'beforeunload') handlers.add(handler);
  };
  web.window.removeEventListener = (type: string, handler: Handler) => {
    if (type === 'beforeunload') handlers.delete(handler);
  };
  const storage = { setItem, getItem: () => null, removeItem: jest.fn() };
  web.localStorage = storage;
  web.sessionStorage = storage;
});
afterEach(() => {
  jest.restoreAllMocks();
  web.window.addEventListener = original.add;
  web.window.removeEventListener = original.remove;
  web.window.onbeforeunload = null;
  web.localStorage = original.local;
  web.sessionStorage = original.session;
});

const asWeb = () => jest.replaceProperty(Platform, 'OS', 'web');

describe('Aviso al recargar o cerrar la pestaña', () => {
  it.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])('CA-RF06-59 en la web (%s) avisa cuando hay un monto sin guardar', async (_case, width) => {
    asWeb();
    setWidth(width);
    await render(<NewTransaction />);

    await writeAmount('45000');

    expect(reloadWarns()).toBe(true);
  });

  it('CA-RF06-59 en escritorio avisa también con solo una categoría o una nota', async () => {
    asWeb();
    setWidth(DESKTOP);
    await showForm();
    await fireEvent.press(chip('Alimentación'));
    expect(reloadWarns()).toBe(true);
  });

  it('CA-RF06-60 sin nada escrito no avisa, ni al borrar el monto', async () => {
    asWeb();
    await render(<NewTransaction />);
    expect(reloadWarns()).toBe(false);

    await writeAmount('45000');
    await writeAmount('');

    expect(reloadWarns()).toBe(false);
  });

  it('CA-RF06-61 ya guardado no avisa, y «Registrar otro» vacío tampoco', async () => {
    asWeb();
    setWidth(DESKTOP);
    await showForm();
    await fillIn();
    expect(reloadWarns()).toBe(true);

    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(reloadWarns()).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar otro' }));
    await screen.findByRole('button', { name: 'Alimentación' });
    expect(reloadWarns()).toBe(false);
    await writeAmount('1000');
    expect(reloadWarns()).toBe(true);
  });

  it('CA-RF06-62 al salir del registro deja de avisar', async () => {
    asWeb();
    const view = await render(<NewTransaction />);
    await writeAmount('45000');
    expect(reloadWarns()).toBe(true);

    await view.unmount();

    expect(reloadWarns()).toBe(false);
  });

  it('CA-RF06-63 no guarda ningún borrador en el navegador', async () => {
    asWeb();
    setWidth(DESKTOP);
    await showForm();

    await fillIn();
    await fireEvent.changeText(noteField(), 'almuerzo');

    expect(setItem).not.toHaveBeenCalled();
  });

  it('CA-RF06-64 en la app del teléfono no hay aviso de recarga', async () => {
    await render(<NewTransaction />);

    await writeValue('45000');

    expect(reloadWarns()).toBe(false);
  });
});
