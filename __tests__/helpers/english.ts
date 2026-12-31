import type { Category, SystemKey, TransactionType } from '@/lib/api/categories';

// Ayudas de las pruebas de la app en inglés (criteria/08-idiomas.md). No son pruebas: Jest solo corre los archivos
// *.test.ts(x). Cada archivo simula el idioma al inicio, antes de que cargue la app:
//   jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

export const ENGLISH = {
  getLocales: () => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }],
};

// --- Hoy es el jueves 17 de septiembre de 2026 (los temporizadores se pueden adelantar a mano) ---

export const useSeptemberClock = () =>
  jest.useFakeTimers({
    now: new Date(2026, 8, 17, 12),
    doNotFake: [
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
    ],
  });

export const NETWORK_EN =
  "We can't reach the server. Check your internet connection and try again.";

/** Letras y signos que solo tiene el español: sirven para detectar un texto sin traducir. */
export const SPANISH_MARKS = /[¿¡áéíóúÁÉÍÓÚñÑ]/;

// --- Categorías como las entrega el backend: las generales con su clave y su nombre en español ---

const category = (
  id: string,
  name: string,
  type: TransactionType,
  systemKey: SystemKey | null,
): Category => ({
  id,
  name,
  type,
  isDefault: systemKey !== null,
  systemKey,
  icon: 'TAG',
  entries: 0,
  usageCount: 0,
});

export const FOOD = category('c-food', 'Alimentación', 'EXPENSE', 'FOOD');
export const TRANSPORT = category('c-transport', 'Transporte', 'EXPENSE', 'TRANSPORT');
export const SALARY = category('c-salary', 'Salario', 'INCOME', 'SALARY');
export const GENERAL_EXPENSES = [
  FOOD,
  TRANSPORT,
  category('c-home', 'Hogar', 'EXPENSE', 'HOME'),
  category('c-health', 'Salud', 'EXPENSE', 'HEALTH'),
  category('c-other-expenses', 'Otros egresos', 'EXPENSE', 'OTHER_EXPENSES'),
];
export const GENERAL_INCOME = [
  SALARY,
  category('c-other-income', 'Otros ingresos', 'INCOME', 'OTHER_INCOME'),
];
export const userCategory = (name: string, type: TransactionType = 'EXPENSE') =>
  category(`u-${name}`, name, type, null);
