import { createCategory, listCategories } from '@/lib/api/categories';
import {
  createRecurringIncome,
  deleteRecurringIncome,
  generateRecurringIncomes,
  listRecurringIncomes,
  updateRecurringIncome,
} from '@/lib/api/recurring-incomes';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { gestureBack, theSheet } from './cards';
import { say } from './language';
import { CATEGORIES, INCOMES, SALARY } from './recurring-data';
import { resetRouter } from './router-mock';
import { keys } from './amount';

// Ayudas de las pruebas de ingresos recurrentes (criteria/07-income-contributions.md). No son pruebas: Jest solo
// corre los archivos *.test.ts(x). El archivo de prueba que las usa simula `@/lib/api/recurring-incomes` y
// `@/lib/api/categories`.

export const api = {
  list: jest.mocked(listRecurringIncomes),
  create: jest.mocked(createRecurringIncome),
  update: jest.mocked(updateRecurringIncome),
  remove: jest.mocked(deleteRecurringIncome),
  generate: jest.mocked(generateRecurringIncomes),
  categories: jest.mocked(listCategories),
  createCategory: jest.mocked(createCategory),
};

/** Nada que cree, cambie o elimine (la generación se cuenta aparte). */
export const writes = () => [api.create, api.update, api.remove];

export function resetApi() {
  Object.values(api).forEach((mock) => mock.mockReset());
  resetRouter();
  api.list.mockResolvedValue(INCOMES);
  api.categories.mockResolvedValue(CATEGORIES);
  api.generate.mockResolvedValue([]);
  api.create.mockResolvedValue(SALARY);
  api.update.mockResolvedValue(SALARY);
  api.remove.mockResolvedValue(undefined);
}

// --- Reloj: los temporizadores se pueden adelantar a mano ---

const KEEP_REAL = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
] as const;

/** Hoy es la fecha dada (mes de 0 a 11), a mediodía. */
export const useClock = (year: number, month: number, day: number) =>
  jest.useFakeTimers({ now: new Date(year, month, day, 12), doNotFake: [...KEEP_REAL] });

/** Hoy es el 18 de diciembre de 2026. */
export const useDecember18 = () => useClock(2026, 11, 18);

/** Cambia el día de hoy sin tocar lo demás. */
export const setToday = (year: number, month: number, day: number) =>
  jest.setSystemTime(new Date(year, month, day, 12));

// --- Lo que se ve ---

type Node = { type: string; children: (Node | string)[] | null };

const flat = (node: Node | string): string =>
  typeof node === 'string' ? node : (node.children ?? []).map(flat).join('');

/** El texto completo de cada `Text` de la pantalla, en el orden en que aparece. */
export function texts(node: unknown = screen.toJSON()): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap((n) => texts(n));
  if (typeof node === 'string') return [node];
  const element = node as Node;
  return element.type === 'Text' ? [flat(element)] : texts(element.children);
}

/** De `expected`, los textos que aparecen en ese orden (con otros en medio). Se compara con `expected`. */
export function inOrder(expected: string[]) {
  const all = texts();
  let from = 0;
  return expected.filter((text) => {
    const at = all.indexOf(text, from);
    if (at >= 0) from = at + 1;
    return at >= 0;
  });
}

export const modals = () => screen.container.queryAll((node) => node.type === 'Modal').length;
export const indicators = () =>
  screen.container.queryAll((node) => node.type === 'ActivityIndicator').length;

export const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole('button', { name }));
export const sheetButton = (name: string) => theSheet().getByRole('button', { name });
export const pressInSheet = (text: string) => fireEvent.press(theSheet().getByText(text));
/** Deja que terminen las respuestas pendientes. */
export const settle = () => act(async () => {});

// --- Interruptores: sirve tanto el `Switch` nativo como un botón con rol de interruptor ---

type Element = ReturnType<typeof screen.getByRole>;

export function isOn(node: Element) {
  try {
    expect(node).toBeChecked();
    return true;
  } catch {
    return false;
  }
}

const hasValueChange = (node: Element | null): boolean =>
  node ? typeof node.props?.onValueChange === 'function' || hasValueChange(node.parent) : false;

/** Lo toca el usuario: `get` devuelve el interruptor cada vez, porque el elemento cambia al repintar. */
export async function flip(get: () => Element) {
  const node = get();
  if (hasValueChange(node)) await fireEvent(node, 'valueChange', !isOn(node));
  else await fireEvent.press(node);
}

export const listSwitch = (name: string) => screen.getByRole('switch', { name });
export const sheetSwitch = (name: string) => theSheet().getByRole('switch', { name });

// --- La hoja "Ingreso recurrente" ---
// Los nombres se buscan en el idioma activo de la prueba (español, o inglés si el archivo simula `expo-localization`).

export const descriptionField = () =>
  theSheet().getByPlaceholderText(say('Ej: Salario', 'E.g. Salary'));
export const dayField = () => theSheet().getByPlaceholderText(say('Ej: 30', 'E.g. 30'));
export const amountField = () => theSheet().getByLabelText(say('Monto', 'Amount'));
export const writeDescription = (value: string) => fireEvent.changeText(descriptionField(), value);
export const writeAmount = (value: string) => fireEvent.changeText(amountField(), keys(value));
export const writeDay = (value: string) => fireEvent.changeText(dayField(), value);
export const save = () => sheetButton(say('Guardar ingreso recurrente', 'Save recurring income'));
export const back = () => sheetButton(say('Volver', 'Back'));

/** Intenta salir de la hoja con "Volver" y con el gesto "atrás". */
export async function tryToLeave() {
  const leave = theSheet().queryByRole('button', { name: say('Volver', 'Back') });
  if (leave) await fireEvent.press(leave);
  await gestureBack();
}

/** Cierra con "Volver" todo lo que esté abierto, paso por paso. */
export async function closeSheets() {
  for (let step = 0; step < 6 && modals() > 0; step++) {
    await fireEvent.press(back());
  }
}

/** Abre el selector desde la fila `current` de la hoja y toca la opción `name`. */
export async function choose(current: string, name: string) {
  await pressInSheet(current);
  await fireEvent.press(await screen.findByRole('button', { name }));
}

export type Fill = {
  description?: string;
  category?: string | null;
  method?: string | null;
  amount?: string;
  day?: string;
};

/** Llena la hoja nueva con lo dado (por defecto, un ingreso completo y válido). */
export async function fill({
  description = 'Salario',
  category = say('Salario', 'Salary'),
  method = say('Transferencia', 'Bank transfer'),
  amount = '3500000',
  day = '30',
}: Fill = {}) {
  await writeDescription(description);
  if (category) await choose(say('Elegir categoría', 'Choose category'), category);
  if (method) await choose(say('Elegir método', 'Choose method'), method);
  await writeAmount(amount);
  await writeDay(day);
}
