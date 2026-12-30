import SavingsGoalScreen from '@/app/savings-goal';
import {
  updateGoal,
  createGoal,
  deleteGoal,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  type SavingsGoal,
  type SavingsProgress,
} from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { keys } from './helpers/amount';

// Tarjeta de progreso de la pantalla "Meta de ahorro" (criteria/04-ahorro-progreso.md, CA-RF22-F01 a F32).
// El backend se simula en el borde del adaptador (lib/api/savings). Hoy es el 17 de septiembre de 2026 (reloj
// simulado): el mes actual es 2026-09. Las cifras las "responde" el backend simulado: la tarjeta no calcula nada.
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

const getMock = jest.mocked(getMonthGoal);
const progress = jest.mocked(getSavingsProgress);
const createMock = jest.mocked(createGoal);
const updateMock = jest.mocked(updateGoal);
const deleteMock = jest.mocked(deleteGoal);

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

/** Una respuesta de GET /ahorro/progreso; lo que no se indica queda con valores de ejemplo. */
function response(about: Partial<SavingsProgress> = {}): SavingsProgress {
  return {
    period: '2026-09',
    ownIncome: 4500000,
    expenses: 3250000,
    monthSavings: 1250000,
    goal: GOAL_OF_PROGRESS,
    available: -250000,
    progressPercentage: 83.3333,
    ...about,
  };
}

const MISSING_250 = response(); // el caso del Figma: "83%" y "Te faltan $ 250.000 para tu meta"
const NO_GOAL = response({
  monthSavings: 300000,
  goal: null,
  available: 300000,
  progressPercentage: null,
});
const HALF = response({
  monthSavings: 300000,
  available: -300000,
  progressPercentage: 50,
  goal: { ...GOAL_OF_PROGRESS, targetValue: 600000, goalAmount: 600000 },
});
const EXCEEDED = response({
  monthSavings: 300000,
  available: 100000,
  progressPercentage: 150,
  goal: { ...GOAL_OF_PROGRESS, targetValue: 200000, goalAmount: 200000 },
});
const MET = response({
  monthSavings: 300000,
  available: 0,
  progressPercentage: 100,
  goal: { ...GOAL_OF_PROGRESS, targetValue: 300000, goalAmount: 300000 },
});
const GOAL_PERCENTAGE_OF_PROGRESS = {
  id: 'm2',
  goalType: 'PERCENTAGE' as const,
  targetValue: 20,
  goalAmount: 0,
};

const TEXT = {
  loadingProgress: 'Cargando tu progreso de ahorro',
  loadingGoal: 'Cargando tu meta de ahorro',
  errorProgress: 'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.',
  errorGoal: 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
  network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  month: 'Septiembre 2026',
  captionSavings: 'Ahorro de este mes',
  met: '¡Cumpliste tu meta de este mes!',
  invitation: 'Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.',
  withoutIncome:
    'Todavía no hay ingresos este mes para medir tu meta. Cuando registres uno, verás tu avance.',
  bar: 'Avance de tu meta de ahorro',
  retryProgress: 'Reintentar progreso de ahorro',
  saved: 'Meta guardada.',
  removed: 'Meta quitada.',
  amountEmpty: 'Escribe un monto mayor que cero.',
  percentageEmpty: 'Escribe un porcentaje mayor que 0.',
  percentageHigh: 'El porcentaje no puede pasar de 100.',
  errorSave: 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
  withSavings:
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
  errorRemove: 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
  dialog: '¿Quitar tu meta de ahorro?',
};
// Textos del formulario y del encabezado (lo que NO es de la tarjeta)
const TEXTS_OF_FORM = [
  '‹',
  'Meta de ahorro',
  'Monto',
  'Porcentaje',
  'Meta mensual',
  '% de tus ingresos',
  'Guardar meta',
  'Quitar meta',
  'Esta meta es para septiembre de 2026. Cada mes puedes fijar la tuya.',
  'Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos.',
  'Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos.',
];

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

/** Todos los textos visibles, en el orden en que aparecen en pantalla. */
function textsInOrder(node: unknown = screen.toJSON(), cumulative: string[] = []): string[] {
  if (typeof node === 'string') cumulative.push(node);
  else if (Array.isArray(node)) node.forEach((n) => textsInOrder(n, cumulative));
  else if (node && typeof node === 'object' && 'children' in node) {
    textsInOrder((node as { children: unknown }).children, cumulative);
  }
  return cumulative;
}
const textOfTheScreen = () => textsInOrder().join(' | ');
/** Lo que se lee en la tarjeta: todo el texto menos el encabezado y el formulario. */
const textOfTheCard = () =>
  textsInOrder()
    .filter((t) => !TEXTS_OF_FORM.includes(t))
    .join(' | ');

const button = (name: string, options = {}) =>
  screen.getByRole('button', { name: name, ...options });
const hasButton = (name: string) => screen.queryByRole('button', { name: name }) !== null;
const bar = () => screen.getByRole('progressbar', { name: TEXT.bar });
const hasBar = () => screen.queryByRole('progressbar') !== null;
const fieldAmount = () => screen.getByLabelText('Monto en pesos');
const fieldPercentage = () => screen.getByLabelText('Porcentaje de tus ingresos');
const hasText = (text: string | RegExp) => screen.queryByText(text) !== null;
const dialogOpen = () => screen.queryByText(TEXT.dialog) !== null;

/** Abre la pantalla y espera a que la meta y el progreso terminen de cargar (con éxito o con aviso). */
async function show(goal: SavingsGoal | null = null, data: SavingsProgress = NO_GOAL) {
  getMock.mockResolvedValue(goal);
  progress.mockReset().mockResolvedValue(data);
  await render(<SavingsGoalScreen />);
  await waitLoad();
}
async function waitLoad() {
  await screen.findByRole('button', { name: 'Guardar meta' });
  await waitFor(() => expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull());
}
async function writeAmount(text: string) {
  await fireEvent.changeText(fieldAmount(), keys(text));
}
async function writePercentage(text: string) {
  await fireEvent.changeText(fieldPercentage(), text);
}
async function tapSave() {
  await fireEvent.press(button('Guardar meta'));
}
async function openDialog() {
  await show(GOAL_AMOUNT, MISSING_250);
  await fireEvent.press(button('Quitar meta'));
  await screen.findByText(TEXT.dialog);
}
/** Deja que termine todo lo que está en vuelo (una llamada de más se vería aquí). */
async function waitThatSettles() {
  await act(async () => {});
  await act(async () => {});
}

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
  getMock.mockReset().mockResolvedValue(null);
  progress.mockReset().mockResolvedValue(NO_GOAL);
  createMock
    .mockReset()
    .mockImplementation(async (data) => ({ ...BASE, id: 'creada-1', ...data }) as SavingsGoal);
  updateMock
    .mockReset()
    .mockImplementation(async (id, data) => ({ ...BASE, id, ...data }) as SavingsGoal);
  deleteMock.mockReset().mockResolvedValue(undefined);
  // El ahorro anotado (CA-RF23) tiene sus propias pruebas (ahorro-real-pantalla.test.tsx): aquí se queda cargando
  jest
    .mocked(getCumulativeSavings)
    .mockReset()
    .mockReturnValue(new Promise(() => {}));
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Progreso del ahorro: consulta', () => {
  it('CA-RF22-F01 al entrar pide el progreso y la meta del mes actual, una vez cada uno y a la vez', async () => {
    const ofProgress = pending<SavingsProgress>();
    const ofTheGoal = pending<SavingsGoal | null>();
    progress.mockReturnValueOnce(ofProgress.promise);
    getMock.mockReturnValueOnce(ofTheGoal.promise);

    await render(<SavingsGoalScreen />);

    // Las dos salieron sin que ninguna haya respondido: ninguna espera a la otra
    expect(progress).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenCalledWith('2026-09');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith('2026-09');

    await act(async () => {
      ofProgress.resolvePromise(MISSING_250);
      ofTheGoal.resolvePromise(null);
    });
    await waitLoad();

    expect(progress).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF22-F02 de arriba abajo se ve el título, la tarjeta con el mes y el formulario', async () => {
    await show(null, MISSING_250);

    const texts = textsInOrder();
    const title = texts.indexOf('Meta de ahorro');
    const month = texts.indexOf(TEXT.month);
    const form = texts.indexOf('Meta mensual');
    const save = texts.indexOf('Guardar meta');
    expect(title).toBeGreaterThanOrEqual(0);
    expect(month).toBeGreaterThan(title);
    expect(form).toBeGreaterThan(month);
    expect(save).toBeGreaterThan(form);
  });
});

describe('Progreso del ahorro: con meta', () => {
  it('CA-RF22-F03 muestra el mes, el ahorro del mes, el porcentaje, la barra y lo que falta', async () => {
    await show(GOAL_AMOUNT, MISSING_250);

    expect(screen.getByText(TEXT.month)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.captionSavings)).toBeOnTheScreen();
    expect(screen.getByText('$ 1.250.000')).toBeOnTheScreen();
    expect(screen.getByText('83%')).toBeOnTheScreen();
    expect(bar()).toBeOnTheScreen();
    expect(screen.getByText('Te faltan $ 250.000 para tu meta')).toBeOnTheScreen();
    expect(hasText(TEXT.met)).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasText(TEXT.errorProgress)).toBe(false);
  });

  it.each([
    ['el porcentaje 83,5 se muestra "84%"', { progressPercentage: 83.5 }, '84%'],
    [
      'el porcentaje 723,6138 se muestra "724%"',
      { progressPercentage: 723.6138, available: 5 },
      '724%',
    ],
    [
      'el ahorro del mes 1134897,87 se muestra "$ 1.134.898"',
      { monthSavings: 1134897.87 },
      '$ 1.134.898',
    ],
    [
      'lo que falta (-249999,6) se muestra al peso',
      { available: -249999.6 },
      'Te faltan $ 250.000 para tu meta',
    ],
  ])(
    'CA-RF22-F04 se redondea solo al mostrar: %s, sin decimales',
    async (_case, about, expected) => {
      await show(GOAL_AMOUNT, response(about));

      expect(screen.getByText(expected)).toBeOnTheScreen();
      expect(textOfTheScreen()).not.toMatch(/\d,\d/);
    },
  );

  it('CA-RF22-F05 con la meta cumplida exacta ve 100%, la barra llena y el mensaje, sin "Te faltan"', async () => {
    await show(GOAL_AMOUNT, MET);

    expect(screen.getByText('100%')).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 100 });
    expect(screen.getByText(TEXT.captionSavings)).toBeOnTheScreen();
    expect(screen.getByText('$ 300.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.met)).toBeOnTheScreen();
    expect(hasText(/Te faltan/)).toBe(false);
    expect(hasText(/Ahorraste/)).toBe(false);
  });

  it('CA-RF22-F06 con la meta excedida dice el porcentaje real, la barra llena y lo que sobró', async () => {
    await show(GOAL_AMOUNT, EXCEEDED);

    expect(screen.getByText('150%')).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 100 });
    expect(screen.getByText(TEXT.met)).toBeOnTheScreen();
    expect(screen.getByText('Ahorraste $ 100.000 más de lo que querías.')).toBeOnTheScreen();
    expect(hasText(/Te faltan/)).toBe(false);
  });

  it('CA-RF22-F06 el porcentaje real no tiene tope: 166,6667 se ve "167%"', async () => {
    await show(GOAL_AMOUNT, response({ progressPercentage: 166.6667, available: 100000 }));

    expect(screen.getByText('167%')).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 100 });
  });

  it('CA-RF22-F07 con ahorro negativo ve el signo, "-125%", la barra vacía y lo que falta en positivo', async () => {
    await show(
      GOAL_AMOUNT,
      response({
        monthSavings: -250000,
        available: -450000,
        progressPercentage: -125,
        goal: { ...GOAL_PERCENTAGE_OF_PROGRESS, goalAmount: 200000 },
      }),
    );

    expect(screen.getByText('-$ 250.000')).toBeOnTheScreen();
    expect(screen.getByText('-125%')).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 0 });
    expect(screen.getByText('Te faltan $ 450.000 para tu meta')).toBeOnTheScreen();
    expect(hasText(TEXT.met)).toBe(false);
  });

  it('CA-RF22-F08 con meta de monto fijo y sin ahorro ve "$ 0", "0%", la barra vacía y lo que falta', async () => {
    await show(
      GOAL_AMOUNT,
      response({
        ownIncome: 0,
        expenses: 0,
        monthSavings: 0,
        available: -300000,
        progressPercentage: 0,
        goal: { ...GOAL_OF_PROGRESS, targetValue: 300000, goalAmount: 300000 },
      }),
    );

    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText('0%')).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 0 });
    expect(screen.getByText('Te faltan $ 300.000 para tu meta')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasText(TEXT.errorProgress)).toBe(false);
  });

  it.each([
    [
      'un faltante menor a medio peso se trata como meta cumplida',
      { monthSavings: 299999.7, available: -0.3, progressPercentage: 99.99 },
      TEXT.met,
    ],
    [
      'un sobrante menor a medio peso no agrega lo que sobró',
      { monthSavings: 300000.3, available: 0.3, progressPercentage: 100 },
      TEXT.met,
    ],
    [
      'un ahorro y un porcentaje que quedan en cero se escriben sin signo',
      { monthSavings: -0.3, available: -300000.3, progressPercentage: -0.3 },
      'Te faltan $ 300.000 para tu meta',
    ],
  ])('CA-RF22-F09 los redondeos no dejan textos raros: %s', async (_case, about, expected) => {
    await show(
      GOAL_AMOUNT,
      response({
        ...about,
        goal: { ...GOAL_OF_PROGRESS, targetValue: 300000, goalAmount: 300000 },
      }),
    );

    expect(screen.getByText(expected)).toBeOnTheScreen();
    const text = textOfTheScreen();
    expect(text).not.toMatch(/Te faltan \$ 0(?![\d.])/);
    expect(text).not.toMatch(/-0%/);
    expect(text).not.toMatch(/-\$ 0(?![\d.])/);
    expect(text).not.toMatch(/Ahorraste \$ 0(?![\d.])/);
  });

  it('CA-RF22-F09 un ahorro y un porcentaje en cero por redondeo se leen "$ 0" y "0%"', async () => {
    await show(
      GOAL_AMOUNT,
      response({ monthSavings: -0.3, available: -300000.3, progressPercentage: -0.3 }),
    );

    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText('0%')).toBeOnTheScreen();
  });

  it.each([
    [83.3333, 83, -250000],
    [150, 100, 100000],
    [166.6667, 100, 100000],
    [-125, 0, -450000],
    [0, 0, -300000],
    [100, 100, 0],
  ])(
    'CA-RF22-F10 la barra "Avance de tu meta de ahorro" con %s por ciento vale %s de 0 a 100',
    async (percentage, value, available) => {
      await show(GOAL_AMOUNT, response({ progressPercentage: percentage, available }));

      expect(bar()).toHaveAccessibilityValue({ now: value });
      // El texto sigue mostrando el valor real, sin límite
      expect(screen.getByText(`${Math.round(percentage) || 0}%`)).toBeOnTheScreen();
    },
  );

  it('CA-RF22-F11 muestra lo que responde el backend aunque las cifras no cuadren, sin ingresos, egresos ni monto de la meta', async () => {
    await show(
      GOAL_AMOUNT,
      response({
        ownIncome: 987654,
        expenses: 123456,
        monthSavings: 300000,
        progressPercentage: 37,
        available: -111000,
        goal: { ...GOAL_OF_PROGRESS, targetValue: 600000, goalAmount: 600000 },
      }),
    );

    expect(screen.getByText('37%')).toBeOnTheScreen();
    expect(screen.getByText('Te faltan $ 111.000 para tu meta')).toBeOnTheScreen();
    expect(hasText('50%')).toBe(false);
    expect(hasText('Te faltan $ 300.000 para tu meta')).toBe(false);
    const text = textOfTheScreen();
    expect(text).not.toContain('600.000');
    expect(text).not.toContain('987.654');
    expect(text).not.toContain('123.456');
  });
});

describe('Progreso del ahorro: sin meta y meta sin porcentaje', () => {
  const WITHOUT_PERCENTAGE = [
    ['sin ingresos y sin ahorro', { monthSavings: 0, available: 0 }, '$ 0'],
    ['con un ahorro negativo', { monthSavings: -100000, available: -100000 }, '-$ 100.000'],
  ] as const;

  it('CA-RF22-F12 sin meta ve el mes, el ahorro del mes y la invitación a fijarla, sin porcentaje ni barra', async () => {
    await show(null, NO_GOAL);

    expect(screen.getByText(TEXT.month)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.captionSavings)).toBeOnTheScreen();
    expect(screen.getByText('$ 300.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.invitation)).toBeOnTheScreen();
    expect(hasBar()).toBe(false);
    expect(textOfTheScreen()).not.toMatch(/\d%/);
    expect(hasText(/Te faltan/)).toBe(false);
    expect(hasText(TEXT.met)).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    // La invitación es solo un texto: no hay un botón propio en la tarjeta
    expect(hasButton(TEXT.retryProgress)).toBe(false);
    expect(screen.queryByRole('button', { name: /fijar|hazlo|crear/i })).toBeNull();
  });

  it('CA-RF22-F12 sin meta y con ahorro negativo ve el ahorro con signo', async () => {
    await show(null, response({ ...NO_GOAL, monthSavings: -100000, available: -100000 }));

    expect(screen.getByText('-$ 100.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.invitation)).toBeOnTheScreen();
  });

  it.each(WITHOUT_PERCENTAGE)(
    'CA-RF22-F13 con meta pero sin ingresos del mes (%s) no hay porcentaje, barra ni "Te faltan"',
    async (_case, about, savings) => {
      await show(
        GOAL_AMOUNT,
        response({
          ...about,
          ownIncome: 0,
          progressPercentage: null,
          goal: GOAL_PERCENTAGE_OF_PROGRESS,
        }),
      );

      expect(screen.getByText(TEXT.month)).toBeOnTheScreen();
      expect(screen.getByText(TEXT.captionSavings)).toBeOnTheScreen();
      expect(screen.getByText(savings)).toBeOnTheScreen();
      expect(screen.getByText(TEXT.withoutIncome)).toBeOnTheScreen();
      expect(hasBar()).toBe(false);
      expect(textOfTheScreen()).not.toMatch(/\d%/);
      expect(hasText(/Te faltan/)).toBe(false);
      expect(hasText(TEXT.met)).toBe(false);
      expect(textOfTheScreen()).not.toMatch(/NaN|Infinity|null/);
    },
  );

  const IN_ZERO = { ownIncome: 0, expenses: 0, monthSavings: 0, available: 0 };

  it('CA-RF22-F14 un mes sin movimientos y sin meta ve "$ 0" y la invitación, sin error', async () => {
    await show(null, response({ ...IN_ZERO, goal: null, progressPercentage: null }));

    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.invitation)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasText(TEXT.errorProgress)).toBe(false);
  });

  it('CA-RF22-F14 un mes sin movimientos con meta de monto fijo ve lo mismo que CA-RF22-F08', async () => {
    await show(
      GOAL_AMOUNT,
      response({
        ...IN_ZERO,
        available: -300000,
        progressPercentage: 0,
        goal: { ...GOAL_OF_PROGRESS, targetValue: 300000, goalAmount: 300000 },
      }),
    );

    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText('0%')).toBeOnTheScreen();
    expect(screen.getByText('Te faltan $ 300.000 para tu meta')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF22-F14 un mes sin movimientos con meta de porcentaje ve lo mismo que CA-RF22-F13', async () => {
    await show(
      GOAL_AMOUNT,
      response({
        ...IN_ZERO,
        progressPercentage: null,
        goal: GOAL_PERCENTAGE_OF_PROGRESS,
      }),
    );

    expect(screen.getByText(TEXT.withoutIncome)).toBeOnTheScreen();
    expect(hasBar()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Progreso del ahorro: cargando y errores', () => {
  it('CA-RF22-F15 mientras carga solo se ve el indicador, sin cifras, barra, invitación ni avisos', async () => {
    const ofProgress = pending<SavingsProgress>();
    progress.mockReturnValueOnce(ofProgress.promise);

    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
    expect(hasText(TEXT.month)).toBe(false);
    expect(hasText(TEXT.captionSavings)).toBe(false);
    expect(textOfTheScreen()).not.toMatch(/\d%|\$ \d/);
    expect(hasBar()).toBe(false);
    expect(hasText(TEXT.invitation)).toBe(false);
    expect(hasText(TEXT.errorProgress)).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();

    await act(async () => ofProgress.resolvePromise(MISSING_250));

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull();
  });

  it('CA-RF22-F16 si el progreso llega primero ve la tarjeta con datos y el formulario todavía cargando', async () => {
    const ofProgress = pending<SavingsProgress>();
    const ofTheGoal = pending<SavingsGoal | null>();
    progress.mockReturnValueOnce(ofProgress.promise);
    getMock.mockReturnValueOnce(ofTheGoal.promise);
    await render(<SavingsGoalScreen />);

    await act(async () => ofProgress.resolvePromise(MISSING_250));

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull();
    expect(screen.getByLabelText(TEXT.loadingGoal)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Guardar meta' })).toBeNull();

    await act(async () => ofTheGoal.resolvePromise(null));

    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingGoal)).toBeNull();
  });

  it('CA-RF22-F16 si la meta llega primero ve el formulario y la tarjeta todavía cargando', async () => {
    const ofProgress = pending<SavingsProgress>();
    progress.mockReturnValueOnce(ofProgress.promise);
    await render(<SavingsGoalScreen />);

    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingGoal)).toBeNull();
    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();

    await act(async () => ofProgress.resolvePromise(MISSING_250));

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull();
  });

  it.each([
    ['un 500', new ApiError(500, 'Internal server error')],
    ['un 400', new ApiError(400, 'mes debe tener el formato YYYY-MM')],
  ])(
    'CA-RF22-F17 ante %s avisa en la tarjeta con "Reintentar" y sin cifras',
    async (_case, error) => {
      getMock.mockResolvedValue(null);
      progress.mockReset().mockRejectedValue(error);

      await render(<SavingsGoalScreen />);

      expect(await screen.findByText(TEXT.errorProgress)).toBeOnTheScreen();
      expect(screen.getByText('Reintentar')).toBeOnTheScreen();
      expect(button(TEXT.retryProgress)).toBeOnTheScreen();
      expect(textOfTheScreen()).not.toMatch(/\d%|\$ \d/);
      expect(hasBar()).toBe(false);
      expect(hasText(TEXT.month)).toBe(false);
      expect(hasText(error.message)).toBe(false);
    },
  );

  it('CA-RF22-F18 sin conexión avisa con "Reintentar" y el título y "Volver" siguen visibles', async () => {
    progress.mockReset().mockRejectedValue(new NetworkError());

    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(TEXT.network)).toBeOnTheScreen();
    expect(button(TEXT.retryProgress)).toBeOnTheScreen();
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF22-F19 "Reintentar" vuelve a pedir el mismo mes, muestra la carga y no vuelve a pedir la meta', async () => {
    const second = pending<SavingsProgress>();
    progress
      .mockReset()
      .mockRejectedValueOnce(new ApiError(500, 'x'))
      .mockReturnValueOnce(second.promise);
    await render(<SavingsGoalScreen />);
    await screen.findByText(TEXT.errorProgress);

    await fireEvent.press(button(TEXT.retryProgress));

    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
    expect(hasText(TEXT.errorProgress)).toBe(false);
    expect(progress).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenLastCalledWith('2026-09');
    expect(getMock).toHaveBeenCalledTimes(1);

    await act(async () => second.resolvePromise(MISSING_250));

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(hasText(TEXT.errorProgress)).toBe(false);
  });

  it('CA-RF22-F19 si el reintento falla otra vez ve de nuevo el aviso', async () => {
    progress.mockReset().mockRejectedValue(new ApiError(500, 'x'));
    await render(<SavingsGoalScreen />);
    await screen.findByText(TEXT.errorProgress);

    await fireEvent.press(button(TEXT.retryProgress));

    expect(await screen.findByText(TEXT.errorProgress)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
  });

  it('CA-RF22-F20 ante un 401 la tarjeta no muestra un aviso de error propio', async () => {
    progress.mockReset().mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await render(<SavingsGoalScreen />);
    await waitFor(() => expect(progress).toHaveBeenCalledTimes(1));
    await waitThatSettles();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasText(TEXT.errorProgress)).toBe(false);
    expect(hasButton(TEXT.retryProgress)).toBe(false);
    expect(hasText('Reintentar')).toBe(false);
  });

  it('CA-RF22-F21 un error del progreso no bloquea el formulario: se guarda y se ve "Meta guardada."', async () => {
    progress.mockReset().mockRejectedValueOnce(new ApiError(500, 'x')).mockResolvedValue(NO_GOAL);
    await render(<SavingsGoalScreen />);
    await screen.findByText(TEXT.errorProgress);
    expect(screen.getByRole('button', { name: 'Monto', selected: true })).toBeOnTheScreen();
    expect(fieldAmount()).toBeOnTheScreen();
    expect(hasButton('Quitar meta')).toBe(false);
    await writeAmount('1500000');

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
  });

  it('CA-RF22-F21 con una meta guardada, el formulario completo funciona aunque falle el progreso', async () => {
    getMock.mockResolvedValue(GOAL_AMOUNT);
    progress
      .mockReset()
      .mockRejectedValueOnce(new ApiError(500, 'x'))
      .mockResolvedValue(MISSING_250);
    await render(<SavingsGoalScreen />);
    await screen.findByText(TEXT.errorProgress);
    expect(button('Quitar meta')).toBeOnTheScreen();
    await writeAmount('1800000');

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
  });

  it('CA-RF22-F22 si falla la meta del mes, la tarjeta se ve con sus datos y debajo el aviso con su "Reintentar"', async () => {
    getMock.mockReset().mockRejectedValue(new ApiError(500, 'x'));
    progress.mockReset().mockResolvedValue(MISSING_250);

    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(TEXT.errorGoal)).toBeOnTheScreen();
    expect(screen.getByText('83%')).toBeOnTheScreen();
    expect(screen.getByText('Te faltan $ 250.000 para tu meta')).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Guardar meta' })).toBeNull();
    const texts = textsInOrder();
    expect(texts.indexOf(TEXT.errorGoal)).toBeGreaterThan(texts.indexOf('83%'));
  });

  it('CA-RF22-F22 cada "Reintentar" vuelve a cargar solo lo suyo', async () => {
    getMock.mockReset().mockRejectedValue(new ApiError(500, 'x'));
    progress.mockReset().mockRejectedValue(new ApiError(500, 'x'));
    await render(<SavingsGoalScreen />);
    await screen.findByText(TEXT.errorGoal);
    await screen.findByText(TEXT.errorProgress);

    await fireEvent.press(button(TEXT.retryProgress));
    await waitThatSettles();

    expect(progress).toHaveBeenCalledTimes(2);
    expect(getMock).toHaveBeenCalledTimes(1);

    await fireEvent.press(button('Reintentar'));
    await waitThatSettles();

    expect(getMock).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenCalledTimes(2);
  });
});

describe('Progreso del ahorro: se actualiza al guardar, cambiar o quitar la meta', () => {
  it('CA-RF22-F23 al crear la meta, la tarjeta pasa de la invitación al avance', async () => {
    await show(null, NO_GOAL);
    progress.mockResolvedValueOnce(HALF);
    expect(screen.getByText(TEXT.invitation)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(1);
    await writeAmount('600000');

    await tapSave();

    expect(await screen.findByText('50%')).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenLastCalledWith('2026-09');
    expect(screen.getByText('$ 300.000')).toBeOnTheScreen();
    expect(screen.getByText('Te faltan $ 300.000 para tu meta')).toBeOnTheScreen();
    expect(hasText(TEXT.invitation)).toBe(false);
    expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF22-F24 al cambiar la meta, la tarjeta muestra el nuevo avance', async () => {
    await show(GOAL_AMOUNT, HALF);
    progress.mockResolvedValueOnce(EXCEEDED);
    expect(screen.getByText('Te faltan $ 300.000 para tu meta')).toBeOnTheScreen();
    await writeAmount('200000');

    await tapSave();

    expect(await screen.findByText('150%')).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(screen.getByText(TEXT.met)).toBeOnTheScreen();
    expect(hasText(/Te faltan/)).toBe(false);
    expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF22-F24 al tocar "Guardar meta" sin cambiar nada también se actualiza la tarjeta', async () => {
    await show(GOAL_AMOUNT, MISSING_250);
    progress.mockResolvedValueOnce(MET);

    await tapSave();

    expect(await screen.findByText(TEXT.met)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
  });

  it('CA-RF22-F25 al quitar la meta, la tarjeta vuelve a la invitación, sin porcentaje ni barra', async () => {
    await openDialog();
    progress.mockResolvedValueOnce(NO_GOAL);

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(TEXT.invitation)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenLastCalledWith('2026-09');
    expect(hasBar()).toBe(false);
    expect(textOfTheScreen()).not.toMatch(/\d%/);
    expect(screen.getByText(TEXT.removed)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF22-F26 si la meta ya existía en el servidor (409 al crear) también se actualiza la tarjeta', async () => {
    getMock.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(GOAL_AMOUNT);
    progress.mockReset().mockResolvedValueOnce(NO_GOAL).mockResolvedValueOnce(MISSING_250);
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Ya existe una meta de ahorro para ese mes'),
    );
    await render(<SavingsGoalScreen />);
    await waitLoad();
    await writeAmount('900000');

    await tapSave();

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(progress).toHaveBeenLastCalledWith('2026-09');
  });

  it('CA-RF22-F26 si la meta ya no existía en el servidor (404 al editar) también se actualiza la tarjeta', async () => {
    await show(GOAL_AMOUNT, MISSING_250);
    progress.mockResolvedValueOnce(NO_GOAL);
    updateMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await writeAmount('1800000');

    await tapSave();

    expect(await screen.findByText(TEXT.invitation)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(
      screen.getByText('Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.'),
    ).toBeOnTheScreen();
  });

  it('CA-RF22-F26 si la meta ya estaba quitada (404 al quitar) también se actualiza la tarjeta', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await openDialog();
    progress.mockResolvedValueOnce(NO_GOAL);

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(TEXT.invitation)).toBeOnTheScreen();
    expect(progress).toHaveBeenCalledTimes(2);
  });

  const WITHOUT_CHANGE: [string, () => Promise<void>][] = [
    [
      'un monto vacío',
      async () => {
        await show(null, MISSING_250);
        await tapSave();
        await screen.findByText(TEXT.amountEmpty);
      },
    ],
    [
      'un porcentaje en cero',
      async () => {
        await show(null, MISSING_250);
        await fireEvent.press(button('Porcentaje'));
        await writePercentage('0');
        await tapSave();
        await screen.findByText(TEXT.percentageEmpty);
      },
    ],
    [
      'un porcentaje de 150',
      async () => {
        await show(null, MISSING_250);
        await fireEvent.press(button('Porcentaje'));
        await writePercentage('150');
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
        await show(null, MISSING_250);
        await writeAmount('1500000');
        await tapSave();
        await screen.findByText(notice);
      },
    ]),
    [
      'guardar recibe un 401',
      async () => {
        createMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
        await show(null, MISSING_250);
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
        await waitFor(() => expect(dialogOpen()).toBe(false));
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
        await screen.findByText(notice);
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
  ];

  it.each(WITHOUT_CHANGE)(
    'CA-RF22-F27 si la meta no cambió (%s) la tarjeta no se vuelve a pedir',
    async (_case, action) => {
      await action();
      await waitThatSettles();

      expect(progress).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF22-F28 mientras se actualiza la tarjeta carga, sin cifras viejas, y el formulario ya muestra "Meta guardada."', async () => {
    await show(GOAL_AMOUNT, HALF);
    const newItem = pending<SavingsProgress>();
    progress.mockReturnValueOnce(newItem.promise);
    await writeAmount('200000');

    await tapSave();

    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
    expect(hasText('50%')).toBe(false);
    expect(hasText('Te faltan $ 300.000 para tu meta')).toBe(false);
    expect(hasBar()).toBe(false);
    // El formulario no espera: se puede seguir usando
    expect(button('Guardar meta')).toBeEnabled();
    await writeAmount('250000');
    expect(fieldAmount()).toHaveDisplayValue('$ 250.000,00');

    await act(async () => newItem.resolvePromise(EXCEEDED));

    expect(await screen.findByText('150%')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingProgress)).toBeNull();
  });

  it('CA-RF22-F28 un doble toque en "Guardar meta" produce una sola actualización de la tarjeta', async () => {
    await show(GOAL_AMOUNT, HALF);
    const responseOfTheGoal = pending<SavingsGoal>();
    updateMock.mockReturnValueOnce(responseOfTheGoal.promise);
    progress.mockResolvedValueOnce(EXCEEDED);
    await writeAmount('200000');
    const save = button('Guardar meta');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () =>
      responseOfTheGoal.resolvePromise({ ...GOAL_AMOUNT, targetValue: 200000 }),
    );
    await screen.findByText('150%');
    await waitThatSettles();

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['500', new ApiError(500, 'x'), TEXT.errorProgress],
    ['sin conexión', new NetworkError(), TEXT.network],
  ])(
    'CA-RF22-F29 si la actualización falla (%s) la tarjeta avisa y el formulario queda intacto',
    async (_case, error, notice) => {
      await show(GOAL_AMOUNT, HALF);
      progress.mockRejectedValueOnce(error).mockResolvedValueOnce(EXCEEDED);
      await writeAmount('200000');

      await tapSave();

      expect(await screen.findByText(notice)).toBeOnTheScreen();
      expect(button(TEXT.retryProgress)).toBeOnTheScreen();
      expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
      // El aviso del formulario sigue siendo el de éxito: el único aviso de error es el de la tarjeta
      expect(screen.getAllByText(notice)).toHaveLength(1);
      expect(hasText(TEXT.errorSave)).toBe(false);
      expect(hasText(TEXT.errorGoal)).toBe(false);
      expect(fieldAmount()).toHaveDisplayValue('$ 200.000,00');

      await fireEvent.press(button(TEXT.retryProgress));

      expect(await screen.findByText('150%')).toBeOnTheScreen();
      expect(progress).toHaveBeenCalledTimes(3);
      expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();
    },
  );

  it('CA-RF22-F30 si dos actualizaciones se cruzan, queda la última', async () => {
    await show(null, NO_GOAL);
    const first = pending<SavingsProgress>();
    const second = pending<SavingsProgress>();
    progress.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await writeAmount('600000');
    await tapSave();
    await screen.findByText(TEXT.saved);
    await waitFor(() => expect(progress).toHaveBeenCalledTimes(2));

    // Enseguida la quita: la actualización 2
    await fireEvent.press(button('Quitar meta'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(progress).toHaveBeenCalledTimes(3));

    await act(async () => second.resolvePromise(NO_GOAL));
    expect(await screen.findByText(TEXT.invitation)).toBeOnTheScreen();
    // La respuesta tardía de la 1 (con meta) no pisa a la última
    await act(async () => first.resolvePromise(HALF));
    await waitThatSettles();

    expect(screen.getByText(TEXT.invitation)).toBeOnTheScreen();
    expect(hasText('50%')).toBe(false);
    expect(hasBar()).toBe(false);
  });
});

describe('Progreso del ahorro: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF22-F31 el indicador de carga se anuncia como "Cargando tu progreso de ahorro"', async () => {
    progress.mockReturnValueOnce(pending<SavingsProgress>().promise);

    await render(<SavingsGoalScreen />);

    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
  });

  it('CA-RF22-F31 la barra se anuncia como barra de progreso con su nombre y su valor de 0 a 100', async () => {
    await show(GOAL_AMOUNT, MISSING_250);

    expect(bar()).toBeOnTheScreen();
    expect(bar()).toHaveAccessibilityValue({ now: 83 });
  });

  it('CA-RF22-F31 el aviso de error se anuncia como alerta y el botón como "Reintentar progreso de ahorro"', async () => {
    progress.mockReset().mockRejectedValue(new ApiError(500, 'x'));

    await render(<SavingsGoalScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorProgress);
    expect(button(TEXT.retryProgress)).toBeOnTheScreen();
  });

  it('CA-RF22-F31 el mes, el ahorro, el porcentaje y los mensajes son texto, no solo color', async () => {
    await show(GOAL_AMOUNT, MISSING_250);

    for (const text of [
      TEXT.month,
      TEXT.captionSavings,
      '$ 1.250.000',
      '83%',
      'Te faltan $ 250.000 para tu meta',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    // El orden de lectura: mes, rótulo y ahorro, porcentaje y lo que falta
    const texts = textsInOrder();
    const order = [
      TEXT.month,
      TEXT.captionSavings,
      '$ 1.250.000',
      '83%',
      'Te faltan $ 250.000 para tu meta',
    ].map((t) => texts.indexOf(t));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  const TECHNICAL =
    /disponible|available|ownIncome|egresos|expenses|periodo|period|progressPercentage|goalAmount|\bnull\b|undefined|NaN|Infinity|\b(400|401|500)\b/i;

  it.each([
    ['con meta', GOAL_AMOUNT, MISSING_250],
    ['cumplida', GOAL_AMOUNT, MET],
    ['excedida', GOAL_AMOUNT, EXCEEDED],
    [
      'con ahorro negativo',
      GOAL_AMOUNT,
      response({ monthSavings: -250000, available: -450000, progressPercentage: -125 }),
    ],
    ['sin meta', null, NO_GOAL],
    [
      'con meta sin porcentaje',
      GOAL_AMOUNT,
      response({ progressPercentage: null, goal: GOAL_PERCENTAGE_OF_PROGRESS }),
    ],
  ])(
    'CA-RF22-F32 los textos de la tarjeta %s son cotidianos y sin datos crudos',
    async (_case, goal, data) => {
      await show(goal, data);

      expect(textOfTheCard().length).toBeGreaterThan(0);
      expect(textOfTheCard()).not.toMatch(TECHNICAL);
    },
  );

  it.each([
    ['un error del servidor', new ApiError(500, 'Internal server error en montoMeta')],
    ['un error de parámetros', new ApiError(400, 'mes debe tener el formato YYYY-MM')],
    ['sin conexión', new NetworkError()],
  ])(
    'CA-RF22-F32 el aviso de %s habla con palabras cotidianas y no muestra mensajes del backend',
    async (_case, error) => {
      progress.mockReset().mockRejectedValue(error);

      await render(<SavingsGoalScreen />);
      await screen.findByText(/Inténtalo de nuevo|No hay conexión/);

      const text = textOfTheCard();
      expect(text).not.toMatch(TECHNICAL);
      expect(text).not.toMatch(/Internal|formato|YYYY/i);
    },
  );

  it('CA-RF22-F32 el indicador de carga no muestra textos técnicos', async () => {
    progress.mockReturnValueOnce(pending<SavingsProgress>().promise);

    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    expect(screen.getByLabelText(TEXT.loadingProgress)).toBeOnTheScreen();
    expect(textOfTheCard()).not.toMatch(TECHNICAL);
  });
});
