import SavingsGoalScreen from '@/app/savings-goal';
import {
  updateGoal,
  createGoal,
  deleteGoal,
  saveActualSavings,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  type SavingsGoal,
  type SavingsProgress,
} from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  getRecommendations,
  type Recommendation,
  type RecommendationsResponse,
} from '@/lib/api/recommendations';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  CODES_AND_JARGON,
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  routeNotFound,
} from './helpers/errors';
import { theSheet, pending, textsInOrder, VIEW_ALL } from './helpers/cards';
import { keys, expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Recomendaciones de la pantalla "Meta de ahorro" (criteria/04-recomendaciones.md, CA-RF46-F01 a F29).
// El backend se simula en el borde del adaptador (lib/api/savings y lib/api/recommendations). Hoy es el 17 de
// septiembre de 2026 (reloj simulado): el mes actual es 2026-09. La pantalla no escribe los textos de las
// recomendaciones: muestra los `mensaje` que "responde" el backend simulado.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/lib/api/savings', () => ({
  getMonthGoal: jest.fn(),
  getSavingsProgress: jest.fn(),
  createGoal: jest.fn(),
  updateGoal: jest.fn(),
  deleteGoal: jest.fn(),
  getCumulativeSavings: jest.fn(),
  saveActualSavings: jest.fn(),
}));
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));

const getMock = jest.mocked(getMonthGoal);
const progress = jest.mocked(getSavingsProgress);
const createMock = jest.mocked(createGoal);
const updateMock = jest.mocked(updateGoal);
const deleteMock = jest.mocked(deleteGoal);
const cumulative = jest.mocked(getCumulativeSavings);
const saveRecorded = jest.mocked(saveActualSavings);
const recommendations = jest.mocked(getRecommendations);

// --- Datos de ejemplo ---

const BASE = {
  period: '2026-09',
  actualSavings: 0,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-01T10:00:00.000Z',
};
const GOAL_AMOUNT: SavingsGoal = {
  ...BASE,
  id: 'm1',
  goalType: 'FIXED_AMOUNT',
  targetValue: 1500000,
};
const GOAL_OF_PROGRESS = {
  id: 'm1',
  goalType: 'FIXED_AMOUNT' as const,
  targetValue: 1500000,
  goalAmount: 1500000,
};
const PROGRESS_WITHOUT_GOAL: SavingsProgress = {
  period: '2026-09',
  ownIncome: 300000,
  expenses: 0,
  monthSavings: 300000,
  goal: null,
  available: 300000,
  progressPercentage: null,
};
const PROGRESS_WITH_GOAL: SavingsProgress = {
  period: '2026-09',
  ownIncome: 4500000,
  expenses: 3250000,
  monthSavings: 1250000,
  goal: GOAL_OF_PROGRESS,
  available: -250000,
  progressPercentage: 83.3333,
};

const REC = {
  NO_GOAL: {
    code: 'NO_GOAL',
    message:
      'Todavía no defines tu meta de ahorro de este mes. Con una meta sabrás cuánto te falta.',
    data: { monthSavings: 300000 },
  },
  EXPENSES_EXCEED_INCOME: {
    code: 'EXPENSES_EXCEED_INCOME',
    message: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
    data: { ownIncome: 2200000, expenses: 2350000, excess: 150000 },
  },
  GOAL_AT_RISK: {
    code: 'GOAL_AT_RISK',
    message: 'Para llegar a tu meta de ahorro aún te hacen falta $ 250.000. Revisa tus gastos.',
    data: { goalAmount: 1500000, monthSavings: 1250000, missing: 250000 },
  },
  CATEGORY_SPIKE: {
    code: 'CATEGORY_SPIKE',
    message: 'En Comida gastaste $ 120.000 más que el mes pasado.',
    data: {
      categoryId: 'c1',
      name: 'Comida',
      monthSpending: 320000,
      previousMonthSpending: 200000,
      increase: 120000,
      increasePercentage: 60,
    },
  },
  GOAL_MET: {
    code: 'GOAL_MET',
    message: '¡Vas muy bien! Ya cubriste tu meta de ahorro y te sobran $ 100.000.',
    data: { goalAmount: 200000, monthSavings: 300000, surplus: 100000 },
  },
} satisfies Record<string, Recommendation>;
const CODES = Object.keys(REC) as (keyof typeof REC)[];

const list = (...items: Recommendation[]): RecommendationsResponse => ({
  period: '2026-09',
  recommendations: items,
});

const TEXT = {
  title: 'Recomendaciones para tu ahorro',
  loading: 'Cargando tus recomendaciones',
  loadingProgress: 'Cargando tu progreso de ahorro',
  loadingGoal: 'Cargando tu meta de ahorro',
  error: 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.',
  errorProgress: 'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.',
  errorGoal: 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
  network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  retry: 'Reintentar recomendaciones',
  retryProgress: 'Reintentar progreso de ahorro',
  saved: 'Meta guardada.',
  removed: 'Meta quitada.',
  invitation: 'Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.',
  amountEmpty: 'Escribe un monto mayor que cero.',
  percentageEmpty: 'Escribe un porcentaje mayor que 0.',
  percentageHigh: 'El porcentaje no puede pasar de 100.',
  errorSave: 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
  withSavings:
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
  errorRemove: 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
  dialog: '¿Quitar tu meta de ahorro?',
  dialogDelete: '¿Borrar lo anotado?',
};

// --- Ayudas ---

const button = (name: string) => screen.getByRole('button', { name: name });
const hasButton = (name: string) => screen.queryByRole('button', { name: name }) !== null;
const hasText = (text: string | RegExp) => screen.queryByText(text) !== null;
const hasTitle = () => hasText(TEXT.title);
const hasIndicator = () => screen.queryByLabelText(TEXT.loading) !== null;
const fieldAmount = () => screen.getByLabelText('Monto en pesos');
const textOfTheScreen = () => textsInOrder().join(' | ');
const writeAmount = (text: string) => fireEvent.changeText(fieldAmount(), keys(text));
const tapSave = () => fireEvent.press(button('Guardar meta'));
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Un resultado simulado: si es un error, la llamada falla; si no, responde con eso. */
function returnItem<T>(
  mock: {
    mockReset: () => {
      mockResolvedValue: (v: T) => unknown;
      mockRejectedValue: (e: unknown) => unknown;
    };
  },
  value: T | Error,
) {
  const reset = mock.mockReset();
  if (value instanceof Error) reset.mockRejectedValue(value);
  else reset.mockResolvedValue(value);
}

type Scenario = {
  goal?: SavingsGoal | null | Error;
  progress?: SavingsProgress | Error;
  recs?: Recommendation[] | Error;
};

function prepare({ goal = null, progress: p = PROGRESS_WITHOUT_GOAL, recs = [] }: Scenario = {}) {
  returnItem(getMock, goal);
  returnItem(progress, p);
  returnItem(recommendations, recs instanceof Error ? recs : list(...recs));
}

/** Abre la pantalla y espera a que la meta, el progreso y las recomendaciones terminen de cargar (bien o con aviso). */
async function show(scenario: Scenario = {}) {
  prepare(scenario);
  await render(<SavingsGoalScreen />);
  await waitLoad();
}
async function waitLoad() {
  // La meta termina de cargar con el formulario o con su aviso de error
  await waitFor(() => expect(screen.queryByLabelText(TEXT.loadingGoal)).toBeNull());
  await waitFor(() => expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull());
  await waitFor(() => expect(hasIndicator()).toBe(false));
}
async function openDialog(recs: Recommendation[] = [REC.GOAL_AT_RISK]) {
  await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs });
  await fireEvent.press(button('Quitar meta'));
  await screen.findByText(TEXT.dialog);
}
/** Deja que termine todo lo que está en vuelo (una llamada de más se vería aquí). */
async function waitThatSettles() {
  await act(async () => {});
  await act(async () => {});
}

// El ahorro anotado de meses anteriores (CA-RF23): su propia pantalla tiene sus pruebas; aquí solo importa que
// anotarlo no vuelve a pedir las recomendaciones.
const goalOf = (id: string, period: string, actualSavings: number): SavingsGoal => ({
  ...BASE,
  id,
  period,
  actualSavings,
  goalType: 'FIXED_AMOUNT',
  targetValue: 1500000,
});
const JUNE = goalOf('meta-junio', '2026-06', 250000);
const AUGUST = goalOf('meta-agosto', '2026-08', 0);

async function showWithSavingsRecorded() {
  prepare({ recs: [REC.NO_GOAL] });
  getMock
    .mockReset()
    .mockImplementation(async (month) =>
      month === '2026-06' ? JUNE : month === '2026-08' ? AUGUST : null,
    );
  cumulative.mockReset().mockResolvedValue({
    total: 250000,
    months: [
      { period: '2026-06', actualSavings: 250000, cumulative: 250000 },
      { period: '2026-08', actualSavings: 0, cumulative: 250000 },
    ],
  });
  saveRecorded.mockReset().mockImplementation(async (id, actualSavings) => ({
    ...(id === 'meta-junio' ? JUNE : AUGUST),
    actualSavings,
  }));
  await render(<SavingsGoalScreen />);
  await waitLoad();
  await screen.findByRole('button', { name: 'Anotar el ahorro de agosto 2026' });
}
const inTheSheet = (name: string) => theSheet().getByRole('button', { name: name });

// Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
const NO_FAKE = [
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
  'setTimeout',
  'clearTimeout',
] as const;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 8, 17, 12), doNotFake: [...NO_FAKE] });
  mockBack.mockClear();
  prepare();
  createMock
    .mockReset()
    .mockImplementation(async (data) => ({ ...BASE, id: 'creada-1', ...data }) as SavingsGoal);
  updateMock
    .mockReset()
    .mockImplementation(async (id, data) => ({ ...BASE, id, ...data }) as SavingsGoal);
  deleteMock.mockReset().mockResolvedValue(undefined);
  // El ahorro anotado tiene sus propias pruebas: aquí se queda cargando
  cumulative.mockReset().mockReturnValue(new Promise(() => {}));
  saveRecorded.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Recomendaciones: consulta', () => {
  it('CA-RF46-F01 al entrar pide las recomendaciones del mes actual, una vez y a la vez que lo demás', async () => {
    const ofRecs = pending<RecommendationsResponse>();
    const ofProgress = pending<SavingsProgress>();
    const ofTheGoal = pending<SavingsGoal | null>();
    recommendations.mockReset().mockReturnValueOnce(ofRecs.promise);
    progress.mockReset().mockReturnValueOnce(ofProgress.promise);
    getMock.mockReset().mockReturnValueOnce(ofTheGoal.promise);

    await render(<SavingsGoalScreen />);

    // Todas salieron sin que ninguna haya respondido: ninguna espera a las otras
    expect(recommendations).toHaveBeenCalledTimes(1);
    expect(recommendations).toHaveBeenCalledWith('2026-09');
    expect(progress).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(cumulative).toHaveBeenCalledTimes(1);

    await act(async () => {
      ofRecs.resolvePromise(list(REC.NO_GOAL));
      ofProgress.resolvePromise(PROGRESS_WITHOUT_GOAL);
      ofTheGoal.resolvePromise(null);
    });
    await waitLoad();

    expect(recommendations).toHaveBeenCalledTimes(1);
    expect(recommendations).not.toHaveBeenCalledWith('2026-08');
    expect(recommendations).not.toHaveBeenCalledWith('2026-10');
  });

  it('CA-RF46-F02 de arriba abajo se ve el título, la tarjeta, las recomendaciones y el formulario', async () => {
    await show({ recs: [REC.NO_GOAL] });

    const texts = textsInOrder();
    const title = texts.indexOf('Meta de ahorro');
    const month = texts.indexOf('Septiembre 2026');
    const section = texts.indexOf(TEXT.title);
    const message = texts.indexOf(REC.NO_GOAL.message);
    const form = texts.indexOf('Meta mensual');
    const save = texts.indexOf('Guardar meta');
    expect(title).toBeGreaterThanOrEqual(0);
    expect(month).toBeGreaterThan(title);
    expect(section).toBeGreaterThan(month);
    expect(message).toBeGreaterThan(section);
    expect(form).toBeGreaterThan(message);
    expect(save).toBeGreaterThan(form);
  });
});

describe('Recomendaciones: lo que ve el usuario', () => {
  it.each(CODES)('CA-RF46-F03 muestra el texto del backend de %s', async (code) => {
    await show({ recs: [REC[code]] });

    expect(screen.getByText(TEXT.title)).toBeOnTheScreen();
    expect(screen.getByText(REC[code].message)).toBeOnTheScreen();
    expect(hasIndicator()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasButton(TEXT.retry)).toBe(false);
  });

  it('CA-RF46-F03 el texto es el que manda el backend, no uno de la app', async () => {
    const other = {
      ...REC.GOAL_MET,
      message: 'Texto cualquiera que mandó el servidor, sin números.',
    };

    await show({ recs: [other] });

    expect(screen.getByText(other.message)).toBeOnTheScreen();
    expect(hasText(REC.GOAL_MET.message)).toBe(false);
  });

  it.each([
    ['en el orden del contrato', [REC.EXPENSES_EXCEED_INCOME, REC.CATEGORY_SPIKE]],
    ['en un orden distinto al del contrato', [REC.GOAL_MET, REC.CATEGORY_SPIKE, REC.NO_GOAL]],
  ])('CA-RF46-F04 con varias, todas y en el orden en que llegan (%s)', async (_case, recs) => {
    await show({ recs });

    const texts = textsInOrder();
    const positions = recs.map((r) => texts.indexOf(r.message));
    positions.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    recs.forEach((r) => expect(screen.getAllByText(r.message)).toHaveLength(1));
    expect(screen.getAllByText(TEXT.title)).toHaveLength(1);
  });

  it('CA-RF46-F05 muestra el texto, no las cifras de "datos" ni los códigos', async () => {
    const spike = {
      ...REC.EXPENSES_EXCEED_INCOME,
      data: { ownIncome: 1, expenses: 2, excess: 987654.32 },
    };

    await show({ recs: [spike, REC.CATEGORY_SPIKE] });

    expect(screen.getByText(spike.message)).toBeOnTheScreen();
    const all = textOfTheScreen();
    expect(all).toContain('$ 150.000');
    expect(all).not.toMatch(/987\.?654/);
    expect(all).not.toMatch(/EXPENSES_EXCEED_INCOME|CATEGORY_SPIKE/);
    expect(all).not.toMatch(/exceso|categoryId|increasePercentage|previousMonthSpending|ownIncome/);
    expect(all).not.toMatch(/\bnull\b|undefined|\[object Object\]/);
  });

  it('CA-RF46-F06 un código que la app no conoce se ignora y la pantalla sigue funcionando', async () => {
    const newItem = { code: 'META_NUEVA', message: 'Un aviso de un código nuevo.', data: { x: 1 } };

    await show({ recs: [REC.EXPENSES_EXCEED_INCOME, newItem, REC.GOAL_MET] });

    expect(screen.getByText(REC.EXPENSES_EXCEED_INCOME.message)).toBeOnTheScreen();
    expect(screen.getByText(REC.GOAL_MET.message)).toBeOnTheScreen();
    expect(hasText(newItem.message)).toBe(false);
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(button('Guardar meta')).toBeOnTheScreen();
    expect(textOfTheScreen()).not.toMatch(/META_NUEVA/);
  });

  it('CA-RF46-F06 si todas son desconocidas es como una lista vacía', async () => {
    const newItem = { code: 'META_NUEVA', message: 'Un aviso de un código nuevo.', data: {} };

    await show({ recs: [newItem] });

    expect(hasText(newItem.message)).toBe(false);
    expect(hasTitle()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Guardar meta')).toBeOnTheScreen();
  });

  it('CA-RF46-F07 sin recomendaciones no se ve nada de la sección y lo demás sigue igual', async () => {
    await show({ progress: PROGRESS_WITH_GOAL, goal: GOAL_AMOUNT, recs: [] });

    expect(hasTitle()).toBe(false);
    expect(textOfTheScreen()).not.toMatch(/recomendaci/i);
    expect(hasIndicator()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasButton(TEXT.retry)).toBe(false);
    // La tarjeta y el formulario se ven con normalidad
    expect(screen.getByText('83%')).toBeOnTheScreen();
    expect(button('Guardar meta')).toBeOnTheScreen();
    expect(button('Quitar meta')).toBeOnTheScreen();
  });
});

describe('Recomendaciones: cargando y errores', () => {
  it('CA-RF46-F08 mientras carga solo se ve el indicador, sin título, textos ni avisos', async () => {
    const ofRecs = pending<RecommendationsResponse>();
    prepare({ progress: PROGRESS_WITH_GOAL, goal: GOAL_AMOUNT });
    recommendations.mockReset().mockReturnValueOnce(ofRecs.promise);

    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(hasTitle()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasButton(TEXT.retry)).toBe(false);
    CODES.forEach((c) => expect(hasText(REC[c].message)).toBe(false));

    await act(async () => ofRecs.resolvePromise(list(REC.GOAL_AT_RISK)));

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(hasIndicator()).toBe(false);
  });

  it('CA-RF46-F09 si las recomendaciones llegan primero ve sus textos con la tarjeta y el formulario todavía cargando', async () => {
    const ofRecs = pending<RecommendationsResponse>();
    recommendations.mockReset().mockReturnValueOnce(ofRecs.promise);
    progress.mockReset().mockReturnValueOnce(new Promise(() => {}));
    getMock.mockReset().mockReturnValueOnce(new Promise(() => {}));
    await render(<SavingsGoalScreen />);

    await act(async () => ofRecs.resolvePromise(list(REC.GOAL_AT_RISK)));

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(hasIndicator()).toBe(false);
    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loadingGoal)).toBeOnTheScreen();
  });

  it('CA-RF46-F09 si el progreso y la meta llegan primero ve la tarjeta y el formulario con las recomendaciones todavía cargando', async () => {
    const ofRecs = pending<RecommendationsResponse>();
    prepare({ progress: PROGRESS_WITH_GOAL, goal: GOAL_AMOUNT });
    recommendations.mockReset().mockReturnValueOnce(ofRecs.promise);
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull();
    expect(screen.queryByLabelText(TEXT.loadingGoal)).toBeNull();

    await act(async () => ofRecs.resolvePromise(list(REC.GOAL_AT_RISK)));

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(hasIndicator()).toBe(false);
  });

  const FAILURES: [string, Error][] = [
    ['un 500', new ApiError(500, 'Internal server error')],
    ['un 400', new ApiError(400, 'mes must be valid')],
    ...WITH_GENERAL_TEXT.map(([, code, error]): [string, Error] => [`un ${code}`, error]),
    ['un código que la app no conoce', unknown(422)],
    ['una dirección que no existe', routeNotFound()],
    [
      'un código con action',
      withCode(500, 'INTERNAL_ERROR', 'Internal server error', 'Llama a soporte'),
    ],
  ];

  it.each(FAILURES)(
    'CA-RF46-F10 si falla (%s) avisa con el texto de la app y permite reintentar',
    async (_case, error) => {
      await show({ recs: error });

      expect(screen.getByText(TEXT.error)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(new RegExp(`^${escape(TEXT.error)}$`));
      expect(button(TEXT.retry)).toBeOnTheScreen();
      expect(hasTitle()).toBe(false);
      CODES.forEach((c) => expect(hasText(REC[c].message)).toBe(false));
      // Nunca el message, el action ni el code del servidor, ni números de estado
      const all = textOfTheScreen();
      expect(all).not.toMatch(
        /Internal server|must be valid|Revisa los datos marcados|Too Many Requests|Esa deuda|Elimina primero|Llama a soporte|Cannot DELETE/,
      );
      expect(all).not.toMatch(CODES_AND_JARGON);
    },
  );

  it('CA-RF46-F11 sin conexión avisa y deja ver el título y "Volver"', async () => {
    await show({ recs: new NetworkError() });

    expect(screen.getByText(TEXT.network)).toBeOnTheScreen();
    expect(button(TEXT.retry)).toBeOnTheScreen();
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF46-F12 "Reintentar" vuelve a pedir el mismo mes, una sola vez, aunque se toque dos veces', async () => {
    await show({ progress: PROGRESS_WITH_GOAL, goal: GOAL_AMOUNT, recs: new ApiError(500, 'x') });
    const newItem = pending<RecommendationsResponse>();
    recommendations.mockReturnValueOnce(newItem.promise);

    await fireEvent.press(button(TEXT.retry));
    const other = screen.queryByRole('button', { name: TEXT.retry });
    if (other) await fireEvent.press(other);

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(hasText(TEXT.error)).toBe(false);
    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenLastCalledWith('2026-09');
    // Solo las recomendaciones: lo demás no se vuelve a pedir
    expect(progress).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(cumulative).toHaveBeenCalledTimes(1);

    await act(async () => newItem.resolvePromise(list(REC.GOAL_AT_RISK)));

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F12 si al reintentar vuelve a fallar ve de nuevo el aviso', async () => {
    await show({ recs: new ApiError(500, 'x') });

    await fireEvent.press(button(TEXT.retry));

    expect(await screen.findByText(TEXT.error)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F12 si al reintentar responde una lista vacía, la sección desaparece', async () => {
    await show({ recs: new ApiError(500, 'x') });
    recommendations.mockResolvedValueOnce(list());

    await fireEvent.press(button(TEXT.retry));

    await waitFor(() => expect(hasText(TEXT.error)).toBe(false));
    expect(hasTitle()).toBe(false);
    expect(hasIndicator()).toBe(false);
  });

  it.each([
    ['500', new ApiError(500, 'x')],
    ['sin conexión', new NetworkError()],
  ])(
    'CA-RF46-F13 si las recomendaciones fallan (%s) la tarjeta y el formulario siguen funcionando',
    async (_case, error) => {
      await show({ progress: PROGRESS_WITH_GOAL, goal: GOAL_AMOUNT, recs: error });

      expect(screen.getByText('83%')).toBeOnTheScreen();
      await writeAmount('1800000');
      await tapSave();

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    },
  );

  it.each([
    ['INVALID_SESSION', withCode(401, 'INVALID_SESSION', 'Sesión inválida o vencida')],
    ['sin code', new ApiError(401, 'Sesión inválida o vencida')],
    ['un code desconocido', withCode(401, 'ALGO_NUEVO', 'x', 'y')],
  ])(
    'CA-RF46-F14 con un 401 (%s) no hay aviso propio de las recomendaciones',
    async (_case, error) => {
      prepare({ recs: error });
      await render(<SavingsGoalScreen />);
      await screen.findByRole('button', { name: 'Guardar meta' });
      await waitThatSettles();

      expect(recommendations).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(hasText(TEXT.error)).toBe(false);
      expect(hasText(TEXT.network)).toBe(false);
      expect(hasButton(TEXT.retry)).toBe(false);
      expect(hasTitle()).toBe(false);
    },
  );

  it('CA-RF46-F15 si el progreso falla, las recomendaciones se ven y su "Reintentar" no vuelve a pedir lo otro', async () => {
    await show({
      progress: new ApiError(500, 'x'),
      goal: GOAL_AMOUNT,
      recs: [REC.EXPENSES_EXCEED_INCOME],
    });

    expect(screen.getByText(REC.EXPENSES_EXCEED_INCOME.message)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.errorProgress)).toBeOnTheScreen();
    expect(button(TEXT.retryProgress)).toBeOnTheScreen();

    progress.mockResolvedValueOnce(PROGRESS_WITH_GOAL);
    await fireEvent.press(button(TEXT.retryProgress));
    await waitThatSettles();

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenCalledTimes(1);
    expect(screen.getByText(REC.EXPENSES_EXCEED_INCOME.message)).toBeOnTheScreen();
  });

  it('CA-RF46-F15 si la meta del mes falla, las recomendaciones se ven y los "Reintentar" no se tocan entre sí', async () => {
    await show({
      goal: new ApiError(500, 'x'),
      progress: PROGRESS_WITH_GOAL,
      recs: [REC.GOAL_AT_RISK],
    });

    expect(screen.getByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.errorGoal)).toBeOnTheScreen();

    getMock.mockResolvedValueOnce(GOAL_AMOUNT);
    await fireEvent.press(button('Reintentar'));
    await waitThatSettles();

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(screen.getByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
  });

  it('CA-RF46-F15 el "Reintentar" de las recomendaciones no vuelve a pedir el progreso ni la meta', async () => {
    await show({
      goal: new ApiError(500, 'x'),
      progress: new ApiError(500, 'x'),
      recs: new ApiError(500, 'x'),
    });
    expect(screen.getByText(TEXT.error)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.errorProgress)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.errorGoal)).toBeOnTheScreen();

    await fireEvent.press(button(TEXT.retry));
    await waitThatSettles();

    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});

describe('Recomendaciones: se actualizan al guardar, cambiar o quitar la meta', () => {
  it('CA-RF46-F16 al crear la meta, la sección pasa de "sin meta" a "en riesgo"', async () => {
    await show({ goal: null, progress: PROGRESS_WITHOUT_GOAL, recs: [REC.NO_GOAL] });
    recommendations.mockResolvedValueOnce(list(REC.GOAL_AT_RISK));
    expect(screen.getByText(REC.NO_GOAL.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(1);
    await writeAmount('600000');

    await tapSave();

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenLastCalledWith('2026-09');
    expect(hasText(REC.NO_GOAL.message)).toBe(false);
    expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F17 al cambiar la meta, la sección muestra lo nuevo', async () => {
    await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs: [REC.GOAL_AT_RISK] });
    recommendations.mockResolvedValueOnce(list(REC.GOAL_MET));
    await writeAmount('200000');

    await tapSave();

    expect(await screen.findByText(REC.GOAL_MET.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(hasText(REC.GOAL_AT_RISK.message)).toBe(false);
    expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F17 al quitar la meta, la sección muestra lo que responda el backend, sin lo de la meta que ya no existe', async () => {
    await openDialog([REC.GOAL_AT_RISK]);
    recommendations.mockResolvedValueOnce(list(REC.NO_GOAL));

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(REC.NO_GOAL.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenLastCalledWith('2026-09');
    expect(hasText(REC.GOAL_AT_RISK.message)).toBe(false);
    expect(screen.getByText(TEXT.removed)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F18 si la meta ya existía en el servidor (409 al crear) también se actualiza', async () => {
    prepare({ recs: [REC.NO_GOAL] });
    getMock.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(GOAL_AMOUNT);
    recommendations
      .mockReset()
      .mockResolvedValueOnce(list(REC.NO_GOAL))
      .mockResolvedValueOnce(list(REC.GOAL_AT_RISK));
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Ya existe una meta de ahorro para ese mes'),
    );
    await render(<SavingsGoalScreen />);
    await waitLoad();
    await writeAmount('900000');

    await tapSave();
    await dismissWindow();

    expect(await screen.findByText(REC.GOAL_AT_RISK.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
    expect(recommendations).toHaveBeenLastCalledWith('2026-09');
  });

  it('CA-RF46-F18 si la meta ya no existía en el servidor (404 al editar) también se actualiza', async () => {
    await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs: [REC.GOAL_AT_RISK] });
    recommendations.mockResolvedValueOnce(list(REC.NO_GOAL));
    updateMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await writeAmount('1800000');

    await tapSave();

    expect(await screen.findByText(REC.NO_GOAL.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
    await expectInWindow('Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.');
  });

  it('CA-RF46-F18 si la meta ya estaba quitada (404 al quitar) también se actualiza', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await openDialog([REC.GOAL_AT_RISK]);
    recommendations.mockResolvedValueOnce(list(REC.NO_GOAL));

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(REC.NO_GOAL.message)).toBeOnTheScreen();
    expect(recommendations).toHaveBeenCalledTimes(2);
  });

  const WITHOUT_CHANGE: [string, () => Promise<void>][] = [
    [
      'un monto vacío',
      async () => {
        await show({ recs: [REC.NO_GOAL] });
        await tapSave();
        await screen.findByText(TEXT.amountEmpty);
      },
    ],
    [
      'un porcentaje en cero',
      async () => {
        await show({ recs: [REC.NO_GOAL] });
        await fireEvent.press(button('Porcentaje'));
        await fireEvent.changeText(screen.getByLabelText('Porcentaje de tus ingresos'), '0');
        await tapSave();
        await screen.findByText(TEXT.percentageEmpty);
      },
    ],
    [
      'un porcentaje de 150',
      async () => {
        await show({ recs: [REC.NO_GOAL] });
        await fireEvent.press(button('Porcentaje'));
        await fireEvent.changeText(screen.getByLabelText('Porcentaje de tus ingresos'), '150');
        await tapSave();
        await screen.findByText(TEXT.percentageHigh);
      },
    ],
    ...(
      [
        ['sin conexión', new NetworkError(), TEXT.network],
        ['un 400', new ApiError(400, 'x'), TEXT.errorSave],
        ['un 422', new ApiError(422, 'x'), TEXT.errorSave],
        ['un 500', new ApiError(500, 'x'), TEXT.errorSave],
      ] as const
    ).map(([caseItem, error, notice]): [string, () => Promise<void>] => [
      `guardar falla (${caseItem})`,
      async () => {
        createMock.mockRejectedValueOnce(error);
        await show({ recs: [REC.NO_GOAL] });
        await writeAmount('1500000');
        await tapSave();
        await expectInWindow(notice);
      },
    ]),
    [
      'guardar recibe un 401',
      async () => {
        createMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
        await show({ recs: [REC.NO_GOAL] });
        await writeAmount('1500000');
        await tapSave();
        await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      },
    ],
    [
      'se toca "Cancelar" al quitar',
      async () => {
        await openDialog();
        await fireEvent.press(button('Cancelar'));
        await waitFor(() => expect(hasText(TEXT.dialog)).toBe(false));
      },
    ],
    ...(
      [
        ['409 con ahorro', new ApiError(409, 'x'), TEXT.withSavings],
        ['sin conexión', new NetworkError(), TEXT.network],
        ['500', new ApiError(500, 'x'), TEXT.errorRemove],
      ] as const
    ).map(([caseItem, error, notice]): [string, () => Promise<void>] => [
      `quitar falla (${caseItem})`,
      async () => {
        deleteMock.mockRejectedValueOnce(error);
        await openDialog();
        await fireEvent.press(button('Quitar'));
        await expectInWindow(notice);
      },
    ]),
    [
      'quitar recibe un 401',
      async () => {
        deleteMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
        await openDialog();
        await fireEvent.press(button('Quitar'));
        await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
      },
    ],
    [
      'se anota el ahorro de un mes',
      async () => {
        await showWithSavingsRecorded();
        await fireEvent.press(
          screen.getByRole('button', { name: 'Anotar el ahorro de agosto 2026' }),
        );
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.changeText(theSheet().getByLabelText('Monto en pesos'), '32000000');
        await fireEvent.press(inTheSheet('Guardar ahorro'));
        await waitFor(() => expect(saveRecorded).toHaveBeenCalledWith('meta-agosto', 320000));
      },
    ],
    [
      'se cambia el ahorro anotado de un mes',
      async () => {
        await showWithSavingsRecorded();
        await fireEvent.press(
          screen.getByRole('button', { name: 'Cambiar el ahorro de junio 2026' }),
        );
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.changeText(theSheet().getByLabelText('Monto en pesos'), '30000000');
        await fireEvent.press(inTheSheet('Guardar ahorro'));
        await waitFor(() => expect(saveRecorded).toHaveBeenCalledWith('meta-junio', 300000));
      },
    ],
    [
      'se borra el ahorro anotado de un mes',
      async () => {
        await showWithSavingsRecorded();
        await fireEvent.press(
          screen.getByRole('button', { name: 'Cambiar el ahorro de junio 2026' }),
        );
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.press(inTheSheet('Borrar lo anotado'));
        await screen.findByText(TEXT.dialogDelete, VIEW_ALL);
        await fireEvent.press(inTheSheet('Eliminar'));
        await waitFor(() => expect(saveRecorded).toHaveBeenCalledWith('meta-junio', 0));
      },
    ],
  ];

  it.each(WITHOUT_CHANGE)(
    'CA-RF46-F19 si la meta no cambió (%s) las recomendaciones no se vuelven a pedir',
    async (_case, action) => {
      await action();
      await waitThatSettles();

      expect(recommendations).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF46-F20 mientras se actualiza la sección carga, sin textos viejos, y el formulario ya muestra "Meta guardada."', async () => {
    await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs: [REC.GOAL_AT_RISK] });
    const newItem = pending<RecommendationsResponse>();
    recommendations.mockReturnValueOnce(newItem.promise);
    await writeAmount('200000');

    await tapSave();

    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(hasText(REC.GOAL_AT_RISK.message)).toBe(false);
    expect(hasTitle()).toBe(false);
    // El formulario no espera: se puede seguir usando
    expect(button('Guardar meta')).toBeEnabled();
    await writeAmount('250000');
    expectAmount(fieldAmount(), '$ 250.000,00');

    await act(async () => newItem.resolvePromise(list(REC.GOAL_MET)));

    expect(await screen.findByText(REC.GOAL_MET.message)).toBeOnTheScreen();
    expect(hasIndicator()).toBe(false);
  });

  it('CA-RF46-F20 un doble toque en "Guardar meta" produce una sola actualización de las recomendaciones', async () => {
    await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs: [REC.GOAL_AT_RISK] });
    const responseOfTheGoal = pending<SavingsGoal>();
    updateMock.mockReturnValueOnce(responseOfTheGoal.promise);
    recommendations.mockResolvedValueOnce(list(REC.GOAL_MET));
    await writeAmount('200000');
    const save = button('Guardar meta');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () =>
      responseOfTheGoal.resolvePromise({ ...GOAL_AMOUNT, targetValue: 200000 }),
    );
    await screen.findByText(REC.GOAL_MET.message);
    await waitThatSettles();

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(recommendations).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['500', new ApiError(500, 'x'), TEXT.error],
    ['sin conexión', new NetworkError(), TEXT.network],
  ])(
    'CA-RF46-F21 si la actualización falla (%s) la sección avisa y el formulario queda intacto',
    async (_case, error, notice) => {
      await show({ goal: GOAL_AMOUNT, progress: PROGRESS_WITH_GOAL, recs: [REC.GOAL_AT_RISK] });
      recommendations.mockRejectedValueOnce(error).mockResolvedValueOnce(list(REC.GOAL_MET));
      await writeAmount('200000');

      await tapSave();

      expect(await screen.findByText(notice)).toBeOnTheScreen();
      expect(button(TEXT.retry)).toBeOnTheScreen();
      expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
      // El único aviso de error es el de las recomendaciones
      expect(screen.getAllByText(notice)).toHaveLength(1);
      expect(hasText(TEXT.errorSave)).toBe(false);
      expect(hasText(TEXT.errorGoal)).toBe(false);
      expectAmount(fieldAmount(), '$ 200.000,00');

      await fireEvent.press(button(TEXT.retry));

      expect(await screen.findByText(REC.GOAL_MET.message)).toBeOnTheScreen();
      expect(recommendations).toHaveBeenCalledTimes(3);
      expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    },
  );

  it('CA-RF46-F22 si dos actualizaciones se cruzan, queda la última', async () => {
    await show({ goal: null, progress: PROGRESS_WITHOUT_GOAL, recs: [REC.NO_GOAL] });
    const first = pending<RecommendationsResponse>();
    const second = pending<RecommendationsResponse>();
    recommendations.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await writeAmount('600000');
    await tapSave();
    await screen.findByText(TEXT.saved);
    await waitFor(() => expect(recommendations).toHaveBeenCalledTimes(2));

    // Enseguida la quita: la actualización 2
    await fireEvent.press(button('Quitar meta'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(recommendations).toHaveBeenCalledTimes(3));

    const lastResponse = {
      ...REC.NO_GOAL,
      message: 'Sin meta otra vez: este texto es el de la última respuesta.',
    };
    await act(async () => second.resolvePromise(list(lastResponse)));
    expect(await screen.findByText(lastResponse.message)).toBeOnTheScreen();
    // La respuesta tardía de la 1 (con meta) no pisa a la última
    await act(async () => first.resolvePromise(list(REC.GOAL_AT_RISK)));
    await waitThatSettles();

    expect(screen.getByText(lastResponse.message)).toBeOnTheScreen();
    expect(hasText(REC.GOAL_AT_RISK.message)).toBe(false);
  });
});

describe('Recomendaciones: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF46-F28 el indicador de carga se anuncia como "Cargando tus recomendaciones"', async () => {
    recommendations.mockReset().mockReturnValueOnce(pending<RecommendationsResponse>().promise);

    await render(<SavingsGoalScreen />);

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
  });

  it('CA-RF46-F28 el título es un encabezado y cada recomendación es un texto legible, sin nombres de código', async () => {
    await show({ recs: [REC.EXPENSES_EXCEED_INCOME, REC.CATEGORY_SPIKE] });

    const asHeader =
      screen.queryByRole('heading', { name: TEXT.title }) ??
      screen.queryByRole('header', { name: TEXT.title });
    expect(asHeader).toBeOnTheScreen();
    expect(screen.getByText(REC.EXPENSES_EXCEED_INCOME.message)).toBeOnTheScreen();
    expect(screen.getByText(REC.CATEGORY_SPIKE.message)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/EXPENSES_EXCEED_INCOME|CATEGORY_SPIKE/)).toBeNull();
    expect(textOfTheScreen()).not.toMatch(/[A-Z]{2,}_[A-Z_]+/);
  });

  it('CA-RF46-F28 el aviso de error se anuncia como alerta y el botón como "Reintentar recomendaciones"', async () => {
    await show({ recs: new ApiError(500, 'x') });

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.error);
    expect(screen.getByRole('button', { name: TEXT.retry })).toBeOnTheScreen();
  });

  // Lo que escribe la app (no los `mensaje` del backend) no usa términos técnicos ni nombres de códigos
  const TECHNICAL = new RegExp(
    `${CODES_AND_JARGON.source}|\\b(codigo|código|datos|periodo|NaN)\\b`,
  );

  it.each([
    ['con recomendaciones', [REC.GOAL_MET]],
    ['con un error del servidor', new ApiError(500, 'x')],
    ['sin conexión', new NetworkError()],
  ] as [string, Recommendation[] | Error][])(
    'CA-RF46-F29 los textos propios de la app son cotidianos (%s)',
    async (_case, recs) => {
      await show({ recs });

      expect(textOfTheScreen()).not.toMatch(TECHNICAL);
    },
  );

  it('CA-RF46-F29 el texto del indicador de carga es cotidiano', async () => {
    recommendations.mockReset().mockReturnValueOnce(pending<RecommendationsResponse>().promise);

    await render(<SavingsGoalScreen />);

    const indicator = screen.getByLabelText(TEXT.loading);
    expect(indicator.props.accessibilityLabel).toBe(TEXT.loading);
    expect(indicator.props.accessibilityLabel).not.toMatch(TECHNICAL);
  });
});
