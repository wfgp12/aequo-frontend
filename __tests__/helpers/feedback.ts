import { fireEvent, screen, within } from '@testing-library/react-native';
import { VIEW_ALL } from './cards';

// El aviso breve y la ventana de fallo (criteria/26-save-feedback.md). No son pruebas: Jest solo corre los archivos
// *.test.ts(x).

export const TOAST = 'toast';
export const WINDOW = 'failure-window';

export const WHAT_TO_DO = 'Qué puedes hacer:';
export const NO_CONNECTION = 'No hay conexión con el servidor.';
export const CHECK_INTERNET = 'Revisa tu internet.';
export const STILL_THERE = 'Lo que escribiste sigue ahí.';

export type Failure = { title: string; cause?: string; action?: string };

const TITLES = {
  save: 'No pudimos guardar',
  remove: 'No pudimos eliminar',
  removeCard: 'No pudimos eliminarla',
  takeOut: 'No pudimos quitar',
  erase: 'No pudimos borrar',
  undo: 'No pudimos deshacer',
  change: 'No pudimos cambiar',
};
export type Verb = keyof typeof TITLES;
export const titleOf = (verb: Verb) => TITLES[verb];

/** Un fallo general: la primera frase del texto de siempre es el título y la segunda, qué hacer. */
export function generic(text: string): Failure {
  const at = text.indexOf('. ');
  return { title: text.slice(0, at), action: text.slice(at + 2) };
}

/** Un caso con texto propio (tabla «Textos propios partidos»). */
export const own = (verb: Verb, cause: string, action?: string): Failure => ({
  title: TITLES[verb],
  cause,
  action,
});

/** Lo que hay dentro de la ventana de fallo (espera a que aparezca). */
export const failureWindow = async () => within(await screen.findByTestId(WINDOW));
const openWindow = () => within(screen.getByTestId(WINDOW));

export async function expectFailure({ title, cause, action }: Failure) {
  const view = await failureWindow();
  expect(view.getByText(title)).toBeOnTheScreen();
  if (cause) expect(view.getByText(cause)).toBeOnTheScreen();
  if (action) {
    expect(view.getByText('Qué puedes hacer:')).toBeOnTheScreen();
    expect(view.getByText(action)).toBeOnTheScreen();
  } else {
    expect(view.queryByText('Qué puedes hacer:')).toBeNull();
  }
  expect(view.getByRole('button', { name: 'Entendido' })).toBeOnTheScreen();
  expect(view.queryByRole('button', { name: 'Reintentar' })).toBeNull();
}

/** La ventana sin conexión. `written`: la acción envía algo que la persona escribió. */
export async function expectOffline(verb: Verb, { written = true } = {}) {
  const view = await failureWindow();
  expect(view.getByText(TITLES[verb])).toBeOnTheScreen();
  expect(view.getByText(NO_CONNECTION)).toBeOnTheScreen();
  expect(view.getByText(CHECK_INTERNET)).toBeOnTheScreen();
  if (written) expect(view.getByText(STILL_THERE)).toBeOnTheScreen();
  else expect(view.queryByText(STILL_THERE)).toBeNull();
  expect(view.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
  expect(view.getByRole('button', { name: 'Cerrar' })).toBeEnabled();
  expect(view.queryByRole('button', { name: 'Entendido' })).toBeNull();
}

/** «Entendido» o «Cerrar», según la ventana. */
export const closeWindow = () =>
  fireEvent.press(openWindow().getByRole('button', { name: /^(Entendido|Cerrar|Got it|Close)$/ }));

export const retryButton = () =>
  openWindow().getByRole('button', { name: /^(Reintentar|Try again)$/ });
export const retry = () => fireEvent.press(retryButton());

export const expectNoWindow = () => expect(screen.queryByTestId(WINDOW, VIEW_ALL)).toBeNull();

/** El aviso breve puede quedar fuera del alcance del lector dentro de una hoja: se anuncia aparte (CA-RF06-230). */
export async function expectToast(text: string) {
  const toast = within(await screen.findByTestId(TOAST, VIEW_ALL));
  expect(toast.getByText(text, VIEW_ALL)).toBeOnTheScreen();
}
export const expectNoToast = () => expect(screen.queryByTestId(TOAST, VIEW_ALL)).toBeNull();

// Para las pruebas anteriores a #182: lo que era un solo texto ahora se reparte en la ventana
const OFFLINE = /No hay conexión con el servidor|reach the server/;
/** Dos frases que son, las dos, «qué pasó». */
const ONE_CAUSE = /^(Ya tienes una meta para este mes|You already have a goal)/;
const GENERIC = /^(No pudimos|We couldn't|We could not) /;
/** Al borrar una tarjeta el título es siempre «No pudimos eliminarla» (criteria/26, inventario). */
const CARD_DELETE = /eliminar tu tarjeta|delete your card/;

const plain = (old: RegExp) =>
  old.source
    .replace(/\\s\*/g, ' ')
    .replace(/\\(.)/g, '$1')
    .replace(/^\^|\$$/g, '');

type View = Awaited<ReturnType<typeof failureWindow>>;

const shows = (view: View, line: string | RegExp) => expect(view.getByText(line)).toBeOnTheScreen();
const has = (view: View, name: RegExp) =>
  expect(view.getByRole('button', { name })).toBeOnTheScreen();
const understood = (view: View) => has(view, /^(Entendido|Got it)$/);
const WHAT = /^(Qué puedes hacer:|What you can do:)$/;

function expectCardDelete(view: View) {
  shows(view, /^(No pudimos eliminarla|We couldn't .+)$/);
  shows(view, WHAT);
  shows(view, /^(Inténtalo de nuevo en unos minutos\.|Please try again in a few minutes\.)$/);
  understood(view);
}

function expectNoConnection(view: View) {
  shows(view, GENERIC);
  shows(view, /^(No hay conexión con el servidor\.|We can't reach the server\.)$/);
  shows(view, /^(Revisa tu internet\.|Check your internet connection\.)$/);
  has(view, /^(Reintentar|Try again)$/);
  has(view, /^(Cerrar|Close)$/);
}

/** El texto de siempre, repartido en título, qué pasó y qué hacer. */
function expectSplit(view: View, text: string) {
  const [first, ...rest] = ONE_CAUSE.test(text) ? [text] : text.split(/(?<=\.) /);
  const action = rest.join(' ');
  if (GENERIC.test(first)) shows(view, first.replace(/\.$/, ''));
  else {
    shows(view, GENERIC);
    shows(view, first);
  }
  if (action) {
    shows(view, WHAT);
    shows(view, action);
  } else expect(view.queryByText(WHAT)).toBeNull();
  understood(view);
}

/**
 * La ventana dice lo que antes era un solo texto, y se cierra para seguir con la prueba. Con una expresión sin `^` solo
 * se busca esa parte.
 */
export async function expectInWindow(old: string | RegExp) {
  // La clave ocupada no abre ventana: solo el aviso de posible guardado (CA-RF06-243)
  const doubt = typeof old === 'string' ? old : old.source;
  if (/Puede que ya se haya guardado|It may already be saved/.test(doubt)) {
    expect(await screen.findByRole('alert', { name: old })).toBeOnTheScreen();
    expectNoWindow();
    return;
  }
  const view = await failureWindow();
  const text = typeof old === 'string' ? old : plain(old);
  if (CARD_DELETE.test(text)) expectCardDelete(view);
  else if (OFFLINE.test(text)) expectNoConnection(view);
  else if (typeof old !== 'string' && !old.source.startsWith('^')) {
    shows(view, new RegExp(old.source.replace(/\\\.$/, '')));
    understood(view);
  } else expectSplit(view, text);
  await closeWindow();
}

/** Cierra la ventana de fallo si está a la vista, para seguir tocando lo de detrás. */
export async function dismissWindow() {
  if (screen.queryByTestId(WINDOW, VIEW_ALL)) await closeWindow();
}

/** El interruptor: si falla la preparación, la ventana trae «Reintentar» y «Cerrar» con cualquier fallo (CA-RF06-244). */
export async function expectRetryWindow(old: string) {
  const view = await failureWindow();
  const [title, ...action] = OFFLINE.test(old) ? [] : old.split(/(?<=\.) /);
  if (title) {
    expect(view.getByText(title.replace(/\.$/, ''))).toBeOnTheScreen();
    expect(view.getByText(action.join(' '))).toBeOnTheScreen();
  } else expect(view.getByText(NO_CONNECTION)).toBeOnTheScreen();
  expect(view.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
  expect(view.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
}
