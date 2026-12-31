import NewTransaction from '@/app/new-transaction';
import { listCategories, type Category } from '@/lib/api/categories';
import { createPurchase, getInstallmentPreview, listCards } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { AMEX_T, FOOD, installmentOf, purchaseOf, VISA_T, wait } from './card-purchase';
import { textsInOrder } from './cards';
import { keys } from './amount';

// Ayudas de las pruebas del registro de movimientos en escritorio (criteria/02-registro-escritorio.md). No son
// pruebas: Jest solo corre los archivos *.test.ts(x). El archivo de prueba que las usa simula `expo-router` y
// `@/lib/api/{categories,cards,transactions}`, y congela el reloj con `useClock()` de card-purchase (hoy es el
// 19 de noviembre de 2026).

export const MOBILE = 360;
export const DESKTOP = 1280;
export function setWidth(width: number) {
  const metrics = { width, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
}

export const TRANSPORT: Category = {
  ...FOOD,
  id: 'cat-2',
  name: 'Transporte',
  systemKey: 'TRANSPORT',
};
export const PET: Category = {
  id: 'cat-3',
  name: 'Mascotas',
  type: 'EXPENSE',
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 12,
  usageCount: 0,
};
export const SALARY: Category = {
  id: 'cat-9',
  name: 'Salario',
  type: 'INCOME',
  isDefault: true,
  systemKey: 'SALARY',
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};

/** Lo que responde el backend por defecto: categorías por tipo, dos tarjetas y una cuota estimada. */
export function serve() {
  jest
    .mocked(listCategories)
    .mockReset()
    .mockImplementation(async (type) => (type === 'INCOME' ? [SALARY] : [FOOD, TRANSPORT, PET]));
  jest.mocked(listCards).mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  jest
    .mocked(getInstallmentPreview)
    .mockReset()
    .mockResolvedValue(installmentOf(119802.1331718775, '2027-11'));
  jest.mocked(createPurchase).mockReset().mockResolvedValue(purchaseOf());
  jest
    .mocked(createTransaction)
    .mockReset()
    .mockResolvedValue({} as never);
}

export const chip = (name: string | RegExp, selected?: boolean) =>
  screen.getByRole('button', { name, ...(selected === undefined ? {} : { selected }) });
export const hasChip = (name: string | RegExp) => screen.queryByRole('button', { name }) !== null;
export const save = () => screen.getByRole('button', { name: 'Guardar' });
export const amountField = () => screen.getByLabelText('Monto en pesos');
export const noteField = () => screen.getByLabelText('Nota');
export const writeAmount = (pesos: string) => fireEvent.changeText(amountField(), keys(pesos));

/** Los textos de la pantalla en una línea: sirve para comparar posiciones. */
export const flat = () => textsInOrder().join(' | ');

/** Las ventanas modales abiertas. */
export const modals = () => screen.container.queryAll((node) => node.type === 'Modal').length;
export const indicators = () =>
  screen.container.queryAll((node) => node.type === 'ActivityIndicator').length;

type Matcher = string | RegExp;
const found = (all: string[], m: Matcher, from = 0) =>
  all.findIndex((text, i) => i >= from && (typeof m === 'string' ? text === m : m.test(text)));

/**
 * Los textos de `expected` aparecen en ese orden según su PRIMERA aparición en la pantalla. Devuelve los que están
 * donde deben: si falta uno o está fuera de lugar, no devuelve la lista completa. Sirve para los títulos de sección;
 * el resumen repite etiquetas y valores, y se mira aparte con `inSummary`.
 */
export function inOrder(expected: Matcher[]) {
  const all = textsInOrder();
  const positions = expected.map((m) => found(all, m));
  return expected.filter(
    (_, i) => positions[i] >= 0 && (i === 0 || positions[i] > positions[i - 1]),
  );
}

/** Lo mismo, pero solo mirando lo que viene después del título «Resumen» (sus filas, en orden). */
export function inSummary(expected: Matcher[]) {
  const all = textsInOrder();
  const start = found(all, 'Resumen');
  const rest = all.slice(start + 1);
  let from = 0;
  return start < 0
    ? []
    : expected.filter((m) => {
        const at = found(rest, m, from);
        if (at >= 0) from = at + 1;
        return at >= 0;
      });
}

/**
 * Cuántas veces sale un texto ANTES del título «Resumen», es decir, en las secciones del formulario. Sirve para el
 * texto que el resumen repite (el mes del primer pago, «Cuota estimada», la nota): en la pantalla sale dos veces y aquí
 * se cuenta solo la de la sección.
 */
export function inSection(text: Matcher) {
  const all = textsInOrder();
  const end = found(all, 'Resumen');
  return all
    .slice(0, end < 0 ? all.length : end)
    .filter((t) => (typeof text === 'string' ? t === text : text.test(t))).length;
}

type Fiber = {
  memoizedProps?: Record<string, unknown> | null;
  return: Fiber | null;
  type?: unknown;
};
type Instance = {
  props: Record<string, unknown>;
  parent: Instance | null;
  unstable_fiber?: Fiber | null;
};

type Handler = (...a: unknown[]) => void;

/** La acción de un elemento: la de sus props o, como hace `fireEvent`, la del componente que lo envuelve (un Pressable
 * pone `onPress` en su propio componente, no en el elemento nativo) hasta llegar al siguiente elemento nativo. */
function handlerOf(node: Instance, name: string): Handler | null {
  if (typeof node.props[name] === 'function') return node.props[name] as Handler;
  let fiber = node.unstable_fiber ?? null;
  while (fiber?.memoizedProps) {
    if (typeof fiber.memoizedProps[name] === 'function')
      return fiber.memoizedProps[name] as Handler;
    if (fiber.return === null || typeof fiber.return.type === 'string') return null;
    fiber = fiber.return;
  }
  return null;
}

/**
 * Activa un control por su propia acción (`onPress` o `onChangeText`), como lo harían el teclado o un lector de
 * pantalla: busca la acción como `fireEvent` (hacia arriba desde el elemento, también en el componente que lo
 * envuelve) y la llama directo. A diferencia de `fireEvent.press`, no respeta `disabled` ni `pointerEvents`, así que
 * prueba que la pantalla se defiende sola. Si no encuentra la acción, falla en vez de pasar en vano.
 */
export function activate(target: Instance, name: 'onPress' | 'onChangeText', ...args: unknown[]) {
  let node: Instance | null = target;
  let handler: Handler | null = null;
  while (node && !(handler = handlerOf(node, name))) node = node.parent;
  if (!handler) throw new Error(`El elemento no tiene ${name}`);
  const run = handler;
  return act(async () => {
    run(...(args.length ? args : [{ nativeEvent: {} }]));
  });
}

/** Dos toques sobre el mismo botón sin que la pantalla se repinte entre uno y otro (los dos ven lo mismo). */
export const tapTwice = (target: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => {
    await Promise.all([fireEvent.press(target), fireEvent.press(target)]);
  });

/** Dibuja el formulario de escritorio de un egreso o un ingreso y espera las categorías. */
export async function showForm(waitFor: string = 'Alimentación') {
  await render(<NewTransaction />);
  await screen.findByRole('button', { name: waitFor });
}

/** Elige categoría y método (y escribe el valor): lo mínimo para poder guardar un movimiento. */
export async function fillIn(
  value = '45000',
  category = 'Alimentación',
  method = 'Tarjeta débito',
) {
  await writeAmount(value);
  await fireEvent.press(chip(category));
  await fireEvent.press(chip(method));
}

/** Elige "Tarjeta crédito" y la tarjeta Visa, y deja que llegue la primera estimación. */
export async function chooseVisa() {
  await fireEvent.press(chip('Tarjeta crédito'));
  await fireEvent.press(await screen.findByRole('button', { name: /^Visa Bancolombia/ }));
  await wait(400);
}
