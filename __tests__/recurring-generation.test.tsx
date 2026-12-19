import RootLayout from '@/app/_layout';
import { ApiError, NetworkError } from '@/lib/api/client';
import { generateRecurringIncomes } from '@/lib/api/recurring-incomes';
import { act, render, screen } from '@testing-library/react-native';
import { pending, UUID } from './helpers/cards';
import { backToForeground, watchAppState } from './helpers/recurring-layout';
import { indicators, useClock } from './helpers/recurring';

// Generar los ingresos recurrentes de cada mes: al abrir la app con sesión y al volver a primer plano
// (criteria/07-income-contributions.md, CA-RF44-F01 a F04). Cada prueba usa su propio día, para que nada de lo que
// recuerde la app de una prueba a otra cuente como "hoy".
let mockStatus = 'active';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () =>
  require('./helpers/recurring-layout').safeAreaMock(),
);
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf(mockStatus),
}));
jest.mock('@/lib/api/recurring-incomes', () => ({
  generateRecurringIncomes: jest.fn(),
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
}));
jest.mock('expo-router', () => require('./helpers/recurring-layout').layoutWith());

const generate = jest.mocked(generateRecurringIncomes);
let testNumber = 0;
/** Pasa un día: el mediodía de mañana. */
const nextDay = () => jest.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);

/** Vuelve a primer plano y deja que terminen las respuestas. */
const foreground = () => act(async () => backToForeground());

beforeEach(() => {
  testNumber += 1;
  // Un día distinto para cada prueba: el 11, el 21 y el 31 de enero, el 10 de febrero…
  useClock(2027, 0, 1 + testNumber * 10);
  watchAppState();
  generate.mockReset().mockResolvedValue([]);
  mockStatus = 'active';
});
afterEach(() => jest.useRealTimers());

describe('Generación al abrir la app', () => {
  it('CA-RF44-F01 con sesión activa pide la generación una sola vez, con una clave nueva y sin que se note', async () => {
    const response = pending<[]>();
    generate.mockReturnValue(response.promise);

    await render(<RootLayout />);

    expect(generate).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledWith(expect.stringMatching(UUID));
    // Las pantallas se muestran sin esperar la respuesta, y no hay indicador ni aviso por esa llamada
    expect(screen.getByText('pantalla index')).toBeOnTheScreen();
    expect(indicators()).toBe(0);
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => response.resolvePromise([]));
    expect(generate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF44-F01 aunque la app se repinte, la generación de la apertura se pide una sola vez', async () => {
    const view = await render(<RootLayout />);

    await view.rerender(<RootLayout />);
    await view.rerender(<RootLayout />);
    await act(async () => {});

    expect(generate).toHaveBeenCalledTimes(1);
  });

  it.each(['loading', 'signed-out'])(
    'CA-RF44-F01 sin sesión (%s) no se pide, y al iniciar sesión sí, una vez',
    async (status) => {
      mockStatus = status;
      const view = await render(<RootLayout />);
      await act(async () => {});
      expect(generate).not.toHaveBeenCalled();

      mockStatus = 'active';
      await view.rerender(<RootLayout />);
      await act(async () => {});

      expect(generate).toHaveBeenCalledTimes(1);
      expect(generate).toHaveBeenCalledWith(expect.stringMatching(UUID));
    },
  );
});

describe('Si la generación de la apertura falla', () => {
  it.each([
    ['sin conexión', new NetworkError()],
    ['un 500', new ApiError(500, 'Internal server error', 'INTERNAL_ERROR')],
    ['un 400', new ApiError(400, 'x', 'VALIDATION_ERROR')],
  ])('CA-RF44-F02 %s se ignora: ningún aviso y la app sigue igual', async (_case, failure) => {
    generate.mockRejectedValue(failure);

    await render(<RootLayout />);
    await act(async () => {});

    expect(generate).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('pantalla index')).toBeOnTheScreen();
    expect(screen.queryByText(failure.message)).toBeNull();
  });

  it('CA-RF44-F02 el siguiente regreso a primer plano la vuelve a pedir aunque sea el mismo día', async () => {
    generate.mockRejectedValueOnce(new NetworkError());
    await render(<RootLayout />);
    await act(async () => {});
    expect(generate).toHaveBeenCalledTimes(1);

    await foreground();

    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0]).toMatch(UUID);
  });
});

describe('Al volver a primer plano', () => {
  it('CA-RF44-F03 si la última generación exitosa fue ayer, la pide de nuevo con una clave nueva y sin aviso', async () => {
    await render(<RootLayout />);
    await act(async () => {});
    expect(generate).toHaveBeenCalledTimes(1);

    nextDay();
    await foreground();

    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[1][0]).toMatch(UUID);
    expect(generate.mock.calls[1][0]).not.toBe(generate.mock.calls[0][0]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF44-F03 si la última generación exitosa fue hoy, volver a primer plano no la pide', async () => {
    await render(<RootLayout />);
    await act(async () => {});

    await foreground();
    await foreground();

    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F03 si la última generación falló, volver a primer plano la pide, sea el día que sea', async () => {
    generate.mockRejectedValueOnce(new NetworkError());
    await render(<RootLayout />);
    await act(async () => {});

    await foreground();
    expect(generate).toHaveBeenCalledTimes(2);

    // La segunda sí salió bien: hoy ya no se vuelve a pedir
    await foreground();
    expect(generate).toHaveBeenCalledTimes(2);
  });
});

describe('Nunca dos generaciones a la vez', () => {
  it('CA-RF44-F04 mientras una generación no responde, otros regresos a primer plano no envían otra', async () => {
    const response = pending<[]>();
    generate.mockReturnValue(response.promise);
    await render(<RootLayout />);

    await foreground();
    await foreground();

    expect(generate).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise([]));
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F04 si la que estaba en curso falla, el siguiente regreso a primer plano sí la pide', async () => {
    const response = pending<[]>();
    generate.mockReturnValueOnce(response.promise);
    await render(<RootLayout />);
    await foreground();
    expect(generate).toHaveBeenCalledTimes(1);

    await act(async () => response.rejectPromise(new NetworkError()));
    await foreground();

    expect(generate).toHaveBeenCalledTimes(2);
  });
});
