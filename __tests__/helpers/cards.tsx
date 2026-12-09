import { act, fireEvent, screen, within } from '@testing-library/react-native';

// Ayudas compartidas por las pruebas de las pantallas de tarjetas y de cargos fijos
// (criterios/05-tarjetas-pantallas.md). No son pruebas: Jest solo corre los archivos *.test.ts(x).

// Mismo formato que valida el backend para Idempotency-Key
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';

/** Para mirar lo que queda detrás de una hoja o de un diálogo abierto. */
export const VIEW_ALL = { includeHiddenElements: true };

// Palabras que el usuario nunca debe leer (RNF-04)
export const TECHNICAL =
  /effectiveAnnualRate|interestFreeSingleInstallment|cardId|idempoten|payload|cascada|ApiError|NetworkError|internal server|\b(400|404|409|422|500)\b/i;

export function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
  });
  return { promise, resolvePromise, rejectPromise };
}

/** Todos los textos visibles, en el orden en que aparecen en pantalla. */
export function textsInOrder(node: unknown = screen.toJSON(), cumulative: string[] = []): string[] {
  if (typeof node === 'string') cumulative.push(node);
  else if (Array.isArray(node)) node.forEach((n) => textsInOrder(n, cumulative));
  else if (node && typeof node === 'object' && 'children' in node) {
    textsInOrder((node as { children: unknown }).children, cumulative);
  }
  return cumulative;
}

/** Todo el texto de la pantalla en una sola línea (sirve para comparar posiciones sin importar cómo se parta en filas). */
export const textOfScreen = () => textsInOrder().join(' | ');

export const button = (name: string, options = {}) =>
  screen.getByRole('button', { name: name, ...options });

/**
 * El botón "Volver" de una hoja: se busca a partir del título de la hoja, porque la pantalla que está debajo
 * también tiene su "Volver". Si el título se repite en la pantalla de abajo (el botón "Editar tarjeta" del detalle),
 * se parte del último, que es el de la hoja (se pinta encima, después de la pantalla).
 */
export function backFromSheet(title: string) {
  const titles = screen.getAllByText(title);
  let node = titles[titles.length - 1].parent;
  while (node) {
    const buttons = within(node).queryAllByRole('button', { name: 'Volver' });
    if (buttons.length) return buttons[buttons.length - 1];
    node = node.parent;
  }
  throw new Error(`No hay un botón "Volver" en la hoja "${title}"`);
}

export const switchItem = (name: string) => screen.getByRole('switch', { name: name });

export function thisOn(name: string) {
  try {
    expect(switchItem(name)).toBeChecked();
    return true;
  } catch {
    return false;
  }
}

/** Toca un interruptor: sirve tanto si es el "Switch" nativo como si es un botón con rol de interruptor. */
export async function toggle(name: string) {
  const before = thisOn(name);
  await fireEvent(switchItem(name), 'valueChange', !before);
  if (thisOn(name) === before) await fireEvent.press(switchItem(name));
}

/** El gesto "atrás" del sistema sobre el diálogo que está encima (el último diálogo modal abierto). */
export async function gestureBack() {
  // En las pruebas, el diálogo modal de React Native es un elemento "Modal" que lleva su onRequestClose
  const modals = screen.container.queryAll((node) => node.type === 'Modal');
  await act(async () => modals[modals.length - 1].props.onRequestClose());
}

/** La hoja o el diálogo que está encima (el último diálogo modal abierto), para mirar solo lo que tiene. */
export function theSheet() {
  const modals = screen.container.queryAll((node) => node.type === 'Modal');
  return within(modals[modals.length - 1]);
}
