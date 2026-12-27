// Ayudas de las pruebas de la respuesta repetida (criteria/16-duplicados-formularios.md, CA-RF06-167 a 174, issue
// #148). No son pruebas. La cabecera `Idempotent-Replayed` se simula en la respuesta de `fetch`: las funciones de los
// adaptadores que guardan son las reales, así que cómo se lee y cómo llega a la pantalla lo decide quien implementa.

import { obligation, OBLIGATIONS } from './budget-data';
import { paymentRegisteredOf } from './card-payment';
import { purchaseOf } from './card-purchase';
import { SPOTIFY } from './cards-data';
import * as loans from './loans';
import { SALARY } from './recurring-data';

export const REPLAYED = /Ya se había guardado\. No creamos otro\./;
export const HINT = /Si lo eliminaste o deshiciste, guárdalo otra vez\./;

/** Lo que el backend devuelve al crear en cada formulario de #148. */
export const CREATED: Record<string, () => unknown> = {
  Préstamo: () => loans.registered(),
  Avance: () => purchaseOf({ type: 'CASH_ADVANCE', value: 500000 }),
  Abono: () => loans.paymentRegistered(),
  'Pago de tarjeta': () => paymentRegisteredOf(),
  'Pago de gasto fijo': () => obligation({ paid: true }),
  Recurrente: () => SALARY,
  'Cargo fijo': () => SPOTIFY,
  'Gasto fijo nuevo': () => OBLIGATIONS[1],
};

const ADAPTERS = [
  '@/lib/api/budgets',
  '@/lib/api/cards',
  '@/lib/api/debts',
  '@/lib/api/recurring-incomes',
  '@/lib/api/transactions',
];

/**
 * El archivo de prueba simula los adaptadores enteros; aquí las funciones que guardan (las que no son `list`, `get` ni
 * `fetch`) vuelven a hacer lo de verdad. Se llama después de preparar el formulario, que las reinicia.
 */
export function realWrites() {
  for (const path of ADAPTERS) {
    const mocked = require(path);
    for (const [name, real] of Object.entries(jest.requireActual<object>(path))) {
      if (typeof real === 'function' && !/^(list|get|fetch)/.test(name)) {
        mocked[name]?.mockImplementation?.(real);
      }
    }
  }
}

/**
 * Cómo contesta el servidor a un `POST`: repetida (con la cabecera), nueva (sin ella), ilegible (la respuesta no deja
 * leer cabeceras) o perdida (no llega).
 */
export type Answer = 'replayed' | 'fresh' | 'unreadable' | 'lost';

const reply = (status: number, body: unknown, headers?: Record<string, string>) => ({
  ok: status < 300,
  status,
  statusText: 'x',
  json: async () => body,
  ...(headers ? { headers: new Headers(headers) } : {}),
});

type Init = { method?: string; headers?: Record<string, string> };

/**
 * Sustituye `fetch`. `next` dice cómo se contestan los siguientes `POST` (después, como nuevos); `body` es lo que se
 * creó. La generación de ingresos recurrentes se cuenta aparte.
 */
export function fakeBackend(body: unknown = {}) {
  const queue: Answer[] = [];
  let failGeneration = false;
  const fetchMock = jest.fn(async (url: string, init: Init = {}) => {
    if (init.method !== 'POST') return reply(500, { message: 'no simulado' }, {});
    if (String(url).endsWith('/generation')) {
      if (failGeneration) throw new TypeError('Network request failed');
      return reply(201, { items: [] }, {});
    }
    const how = queue.shift() ?? 'fresh';
    if (how === 'lost') throw new TypeError('Network request failed');
    if (how === 'unreadable') return reply(201, body);
    return reply(201, body, how === 'replayed' ? { 'Idempotent-Replayed': 'true' } : {});
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  const sent = (generation: boolean) =>
    fetchMock.mock.calls.filter(
      ([url, init]) =>
        init?.method === 'POST' && String(url).endsWith('/generation') === generation,
    );
  return {
    next: (...answers: Answer[]) => void queue.push(...answers),
    failGeneration: () => void (failGeneration = true),
    posts: () => sent(false),
    keyOf: (n: number) => sent(false)[n][1]!.headers!['Idempotency-Key'],
    generations: () => sent(true).length,
  };
}
