// Ayuda de las pruebas de integración que simulan `fetch` con el layout real. No es una prueba: Jest solo corre los
// archivos *.test.ts(x).
//
// Con una sesión activa, la app pide al abrir `POST /recurring-incomes/generation` (criteria/07-income-contributions.md,
// CA-RF44-F01). Esa llamada es de la app, no de lo que cada prueba verifica: se responde aparte (201 con
// `{ items: [] }`) para que no cuente como llamada de la prueba ni consuma sus respuestas.

export const GENERATION = /\/recurring-incomes\/generation$/;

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
  fetchMock.mockImplementation(async (url: string) => {
    if (GENERATION.test(String(url))) return generationResponse();
    const reply = replies[Math.min(next++, replies.length - 1)];
    if (reply instanceof Error) throw reply;
    return reply;
  });
}

/** Las llamadas de `fetchMock` sin la generación de ingresos recurrentes. */
export const withoutGeneration = (fetchMock: jest.Mock) =>
  fetchMock.mock.calls.filter(([url]) => !GENERATION.test(String(url)));
