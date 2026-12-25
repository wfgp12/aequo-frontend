// Ayuda de las pruebas de integración que simulan `fetch` con el layout real. No es una prueba: Jest solo corre los
// archivos *.test.ts(x).
//
// Con una sesión activa, la app pide al abrir `POST /recurring-incomes/generation` (criteria/07-income-contributions.md,
// CA-RF44-F01). Esa llamada es de la app, no de lo que cada prueba verifica: se responde aparte (201 con
// `{ items: [] }`) para que no cuente como llamada de la prueba ni consuma sus respuestas.

export const GENERATION = /\/recurring-incomes\/generation$/;

// Con una sesión activa el Inicio (criteria/03-inicio.md) pide también sus cinco consultas de lectura (y, con tarjetas a
// la vista, la deuda total: criteria/11-deuda-inicio-reportes.md). Tampoco son de
// lo que cada prueba verifica: se responden aparte, vacías pero válidas (el Inicio queda en su estado vacío), y no
// cuentan como llamadas de la prueba. Solo son lecturas (GET): crear un movimiento (POST /transactions) sí cuenta.
const HOME_QUERIES =
  /\/(reports\/period|reports\/comparison|indicators|savings\/progress|transactions|debt-summary)(\?|$)/;

const EMPTY_ANSWERS: [RegExp, unknown][] = [
  [
    /\/reports\/period/,
    {
      from: '',
      to: '',
      income: 0,
      expenses: 0,
      cardPayments: 0,
      debtPayments: 0,
      borrowedMoney: 0,
      balance: 0,
    },
  ],
  [/\/reports\/comparison/, { type: 'balance', from: '', to: '', periods: [] }],
  [
    /\/indicators/,
    {
      period: '',
      ownIncome: 0,
      deductedContributions: 0,
      netOwnIncome: 0,
      borrowedMoney: 0,
      expenses: 0,
      savings: 0,
      committedPercentage: null,
      savedPercentage: null,
    },
  ],
  [
    /\/savings\/progress/,
    {
      period: '',
      ownIncome: 0,
      expenses: 0,
      monthSavings: 0,
      goal: null,
      available: 0,
      progressPercentage: null,
    },
  ],
  [/\/transactions/, { items: [], nextCursor: null }],
  [/\/debt-summary/, { cards: 0, loans: 0, total: 0 }],
];

// El registro pide además el último método de pago (criteria/15-metodo-y-orden.md): se responde sin propuesta y
// tampoco cuenta.
const LAST_METHOD = /\/transactions\/last-payment-method\?/;

const isHomeQuery = (url: unknown, init?: { method?: string }) =>
  HOME_QUERIES.test(String(url)) && (init?.method ?? 'GET') === 'GET';

/** La respuesta vacía de una consulta del Inicio, o `null` si la llamada no es una de ellas. */
export function homeQueryReply(url: unknown, init?: { method?: string }) {
  if (!isHomeQuery(url, init)) return null;
  const [, body] = EMPTY_ANSWERS.find(([route]) => route.test(String(url)))!;
  return { ok: true, status: 200, statusText: 'x', json: async () => body };
}

const noProposal = () => ({
  ok: true,
  status: 200,
  statusText: 'x',
  json: async () => ({ paymentMethod: null, cardId: null }),
});

const generationResponse = () => ({
  ok: true,
  status: 201,
  statusText: 'x',
  json: async () => ({ items: [] }),
});

/**
 * `fetch` que responde la generación de ingresos recurrentes y, a las demás llamadas, las `replies` en orden
 * (la última se repite; un `Error` hace que la llamada falle sin conexión).
 */
export function fetchWithGeneration(fetchMock: jest.Mock, ...replies: unknown[]) {
  let next = 0;
  fetchMock.mockImplementation(async (url: string, init?: { method?: string }) => {
    if (GENERATION.test(String(url))) return generationResponse();
    const home = homeQueryReply(url, init);
    if (home) return home;
    if (LAST_METHOD.test(String(url))) return noProposal();
    const reply = replies[Math.min(next++, replies.length - 1)];
    if (reply instanceof Error) throw reply;
    return reply;
  });
}

/** Las llamadas de `fetchMock` sin la generación de ingresos recurrentes ni las consultas del Inicio (ni la del último método). */
export const withoutGeneration = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.filter(
    ([url, init]) =>
      !GENERATION.test(String(url)) && !LAST_METHOD.test(String(url)) && !isHomeQuery(url, init),
  );
