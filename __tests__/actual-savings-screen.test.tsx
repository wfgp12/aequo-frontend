import SavingsGoalScreen from '@/app/savings-goal';
import {
  updateGoal,
  createGoal,
  deleteGoal,
  saveActualSavings,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  type CumulativeSavings,
  type SavingsGoal,
  type SavingsProgress,
} from '@/lib/api/savings';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  httpError,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import { button, theSheet, pending, NETWORK, textsInOrder, VIEW_ALL } from './helpers/cards';
import { keys, expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Anotar el ahorro real y ver el acumulado en "Meta de ahorro" (criteria/04-ahorro-real.md, CA-RF23-F01 a F31).
// El backend se simula en el borde del adaptador (lib/api/savings) con metas en memoria que se comportan como el
// backend: el acumulado sale de lo guardado en cada meta. Hoy es el 17 de septiembre de 2026 (reloj simulado).
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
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
const cumulative = jest.mocked(getCumulativeSavings);
const save = jest.mocked(saveActualSavings);

const TEXT = {
  section: 'Ahorro que has anotado',
  total: 'Total anotado',
  loading: 'Cargando tu ahorro anotado',
  errorLoad: 'No pudimos cargar tu ahorro anotado. Inténtalo de nuevo en unos minutos.',
  empty:
    'Todavía no hay meses con meta. Cuando fijes tu meta, podrás anotar aquí cuánto ahorraste.',
  retry: 'Reintentar ahorro anotado',
  question: '¿Cuánto pudiste ahorrar?',
  help: 'Es lo que de verdad lograste guardar ese mes. Lo escribes tú.',
  save: 'Guardar ahorro',
  deleteItem: 'Borrar lo anotado',
  fieldEmpty: 'Escribe cuánto ahorraste.',
  errorSave: 'No pudimos guardar tu ahorro. Inténtalo de nuevo en unos minutos.',
  withoutGoal: 'Ese mes ya no tiene meta, así que no se puede anotar el ahorro.',
  dialog: '¿Borrar lo anotado?',
  dialogDetail: 'Se borrará el ahorro anotado de junio 2026. La meta de ese mes no cambia.',
  errorDelete: 'No pudimos borrar lo anotado. Inténtalo de nuevo en unos minutos.',
  withSavings:
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
};
const RECORD_AUGUST = 'Anotar el ahorro de agosto 2026';
const CHANGE_SEPTEMBER = 'Cambiar el ahorro de septiembre 2026';
const CHANGE_JUNE = 'Cambiar el ahorro de junio 2026';

// --- El backend simulado ---

const goalOf = (id: string, period: string, actualSavings: number): SavingsGoal => ({
  id,
  goalType: 'FIXED_AMOUNT',
  targetValue: 1500000,
  period,
  actualSavings,
  createdAt: `${period}-01T10:00:00.000Z`,
  updatedAt: `${period}-01T10:00:00.000Z`,
});
// Julio no tiene meta. Acumulado: junio 250.000, agosto 250.000, septiembre 400.000
const JUNE = goalOf('meta-junio', '2026-06', 250000);
const AUGUST = goalOf('meta-agosto', '2026-08', 0);
const SEPTEMBER = goalOf('meta-septiembre', '2026-09', 150000);

let goals: SavingsGoal[] = [];
const seed = (...newItem: SavingsGoal[]) => {
  goals = newItem.map((m) => ({ ...m }));
};
const removeOfServer = (id: string) => {
  goals = goals.filter((m) => m.id !== id);
};

function cumulativeOfServer(to: string): CumulativeSavings {
  let total = 0;
  const months = goals
    .filter((m) => m.period <= to)
    .sort((a, b) => a.period.localeCompare(b.period))
    .map(({ period, actualSavings }) => {
      total += actualSavings;
      return { period, actualSavings, cumulative: total };
    });
  return { total, months };
}

function progressOfServer(month: string): SavingsProgress {
  const goal = goals.find((m) => m.period === month);
  const goalAmount = goal?.targetValue ?? 0;
  return {
    period: month,
    ownIncome: 4500000,
    expenses: 3250000,
    monthSavings: 1250000,
    goal: goal
      ? { id: goal.id, goalType: goal.goalType, targetValue: goal.targetValue, goalAmount }
      : null,
    available: 1250000 - goalAmount,
    progressPercentage: goalAmount ? (1250000 / goalAmount) * 100 : null,
  };
}

function search(id: string) {
  const goal = goals.find((m) => m.id === id);
  if (!goal) throw new ApiError(404, 'Meta de ahorro no encontrada');
  return goal;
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
  seed(JUNE, AUGUST, SEPTEMBER);
  getMock.mockReset().mockImplementation(async (month) => {
    const goal = goals.find((m) => m.period === month);
    return goal ? { ...goal } : null;
  });
  progress.mockReset().mockImplementation(async (month) => progressOfServer(month));
  cumulative.mockReset().mockImplementation(async (to) => cumulativeOfServer(to));
  save.mockReset().mockImplementation(async (id, actualSavings) => {
    const goal = search(id);
    goal.actualSavings = actualSavings;
    return { ...goal };
  });
  createMock.mockReset().mockImplementation(async (data) => {
    const goal = { ...goalOf('meta-nueva', data.period, 0), ...data };
    goals.push(goal);
    return { ...goal };
  });
  updateMock
    .mockReset()
    .mockImplementation(async (id, data) => ({ ...Object.assign(search(id), data) }));
  deleteMock.mockReset().mockImplementation(async (id) => {
    if (search(id).actualSavings !== 0)
      throw new ApiError(409, 'No se puede eliminar una meta que ya tiene ahorro registrado');
    removeOfServer(id);
  });
});
afterEach(() => {
  jest.useRealTimers();
});

// --- Ayudas de pantalla ---

const hasText = (text: string | RegExp) => screen.queryByText(text, VIEW_ALL) !== null;
const hasButton = (name: string | RegExp) =>
  screen.queryByRole('button', { name: name, ...VIEW_ALL }) !== null;
const hasAlert = () => screen.queryByRole('alert', VIEW_ALL) !== null;
const indicator = () => screen.queryByLabelText(TEXT.loading);
const sheetOpen = (month: string) => hasText(`Ahorro de ${month}`);
const dialogOpen = () => hasText(TEXT.dialog);
const rows = () => screen.queryAllByRole('button', { name: /el ahorro de/, ...VIEW_ALL });

/** Lo que se lee desde el título de la sección hasta el final, sin importar cómo se parta en elementos. */
function textOfTheSection() {
  const texts = textsInOrder().join('');
  const start = texts.indexOf(TEXT.section);
  expect(start).toBeGreaterThanOrEqual(0);
  return texts.slice(start);
}
/** Los fragmentos aparecen en ese orden. */
function inOrder(text: string, fragments: string[]) {
  let from = 0;
  for (const fragment of fragments) {
    const position = text.indexOf(fragment, from);
    expect({ fragment, appears: position >= 0 }).toEqual({ fragment, appears: true });
    from = position + fragment.length;
  }
}

// Dentro de la hoja o del diálogo que está encima (el formulario de la meta también tiene "Monto en pesos")
const field = () => theSheet().getByLabelText('Monto en pesos');
const inTheSheet = (name: string) => theSheet().getByRole('button', { name: name });
const write = (text: string) => fireEvent.changeText(field(), keys(text));
const tapSave = () => fireEvent.press(inTheSheet(TEXT.save));
// El campo vacío sigue avisando en la hoja; los fallos de guardar y borrar, en la ventana
const alertAbove = async (text: string) => {
  if (text !== TEXT.fieldEmpty) return expectInWindow(text);
  await waitFor(() => expect(theSheet().getByRole('alert')).toHaveTextContent(text));
};

async function show() {
  await render(<SavingsGoalScreen />);
  await screen.findByRole('button', { name: 'Guardar meta' });
  await waitFor(() => expect(cumulative).toHaveBeenCalled());
  await waitFor(() => expect(indicator()).toBeNull());
}
async function openSheet(name = RECORD_AUGUST) {
  await fireEvent.press(await screen.findByRole('button', { name: name }));
  await screen.findByRole('button', { name: TEXT.save });
}
async function showSheet(name = RECORD_AUGUST) {
  await show();
  await openSheet(name);
}
async function showDialog() {
  await showSheet(CHANGE_JUNE);
  await fireEvent.press(inTheSheet(TEXT.deleteItem));
  await screen.findByText(TEXT.dialog);
}
/** Deja que termine todo lo que está en vuelo (una llamada de más se vería aquí). */
async function settle() {
  await act(async () => {});
  await act(async () => {});
}

describe('Ahorro anotado: consultar y ver', () => {
  it('CA-RF23-F01 la sección "Ahorro que has anotado" va después de la tarjeta de progreso y del formulario de la meta', async () => {
    await show();

    expect(await screen.findByText(TEXT.section)).toBeOnTheScreen();
    inOrder(textsInOrder().join(''), [
      'Septiembre 2026',
      'Meta mensual',
      'Guardar meta',
      'Quitar meta',
      TEXT.section,
      TEXT.total,
    ]);
  });

  it('CA-RF23-F02 al entrar pide el acumulado hasta el mes actual una sola vez, a la vez que la meta y el progreso', async () => {
    const ofTheGoal = pending<SavingsGoal | null>();
    const ofProgress = pending<SavingsProgress>();
    getMock.mockReturnValueOnce(ofTheGoal.promise);
    progress.mockReturnValueOnce(ofProgress.promise);

    await render(<SavingsGoalScreen />);

    // Las tres salieron sin que la meta ni el progreso hayan respondido
    expect(cumulative).toHaveBeenCalledTimes(1);
    expect(cumulative).toHaveBeenCalledWith('2026-09');
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(progress).toHaveBeenCalledTimes(1);
    // Y la sección no espera a las otras dos para mostrar lo suyo
    expect(await screen.findByText(TEXT.total)).toBeOnTheScreen();

    await act(async () => {
      ofTheGoal.resolvePromise({ ...SEPTEMBER });
      ofProgress.resolvePromise(progressOfServer('2026-09'));
    });
    await settle();

    expect(cumulative).toHaveBeenCalledTimes(1);
  });

  it('CA-RF23-F03 muestra el total y una fila por mes, del más reciente al más antiguo, sin los meses sin meta', async () => {
    await show();
    await screen.findByText(TEXT.total);

    inOrder(textOfTheSection(), [
      TEXT.total,
      '$ 400.000',
      'septiembre 2026',
      'Anotaste $ 150.000',
      'Llevas $ 400.000',
      'agosto 2026',
      'Sin anotar',
      'Llevas $ 250.000',
      'junio 2026',
      'Anotaste $ 250.000',
      'Llevas $ 250.000',
    ]);
    expect(screen.getByText('$ 400.000')).toBeOnTheScreen();
    expect(screen.getByText('Anotaste $ 150.000')).toBeOnTheScreen();
    expect(screen.getByText('Sin anotar')).toBeOnTheScreen();
    expect(screen.getByText('Llevas $ 400.000')).toBeOnTheScreen();
    expect(screen.getAllByText('Llevas $ 250.000')).toHaveLength(2);
    expect(hasText(/julio/i)).toBe(false);
    expect(rows()).toHaveLength(3);
  });

  it('CA-RF23-F04 las filas sin ahorro tienen "Anotar" y las demás "Cambiar"', async () => {
    await show();

    expect(await screen.findByRole('button', { name: RECORD_AUGUST })).toBeOnTheScreen();
    expect(button(CHANGE_SEPTEMBER)).toBeOnTheScreen();
    expect(button(CHANGE_JUNE)).toBeOnTheScreen();
    expect(screen.getAllByText('Anotar')).toHaveLength(1);
    expect(screen.getAllByText('Cambiar')).toHaveLength(2);
    expect(hasButton('Cambiar el ahorro de agosto 2026')).toBe(false);
    expect(hasButton('Anotar el ahorro de junio 2026')).toBe(false);
  });

  it('CA-RF23-F05 redondea al peso al mostrar y escribe los negativos con signo', async () => {
    seed(goalOf('meta-agosto', '2026-08', -80000.4));
    await show();

    expect(await screen.findByText('Anotaste -$ 80.000')).toBeOnTheScreen();
    expect(screen.getByText('Llevas -$ 80.000')).toBeOnTheScreen();
    expect(screen.getByText('-$ 80.000')).toBeOnTheScreen();
    expect(button('Cambiar el ahorro de agosto 2026')).toBeOnTheScreen();
    expect(textOfTheSection()).not.toMatch(/\d,\d|NaN/);
  });

  it('CA-RF23-F05 un valor que se redondea a cero nunca se escribe "-$ 0"', async () => {
    seed(goalOf('meta-agosto', '2026-08', -0.3));
    await show();
    await screen.findByText(TEXT.total);

    expect(textOfTheSection()).not.toMatch(/-\$ 0|-0|\d,\d|NaN/);
    expect(screen.getByText('$ 0')).toBeOnTheScreen();
  });

  it('CA-RF23-F06 muestra las cifras que llegan aunque no cuadren: no suma los meses', async () => {
    const response = cumulativeOfServer('2026-09');
    response.total = 999999;
    response.months[2].cumulative = 5;
    cumulative.mockResolvedValue(response);
    await show();

    expect(await screen.findByText('$ 999.999')).toBeOnTheScreen();
    expect(screen.getByText('Llevas $ 5')).toBeOnTheScreen();
    expect(hasText('$ 400.000')).toBe(false);
    expect(hasText('Llevas $ 400.000')).toBe(false);
  });

  it('CA-RF23-F07 sin meses con meta lo explica, sin total, sin filas y sin aviso de error', async () => {
    seed();
    await show();

    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.section)).toBeOnTheScreen();
    expect(hasText(TEXT.total)).toBe(false);
    expect(rows()).toHaveLength(0);
    expect(hasAlert()).toBe(false);
  });
});

describe('Ahorro anotado: carga y errores', () => {
  it('CA-RF23-F08 mientras carga solo se ve su indicador, y la tarjeta y el formulario se muestran aparte', async () => {
    const load = pending<CumulativeSavings>();
    cumulative.mockReturnValueOnce(load.promise);
    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    expect(hasText(TEXT.total)).toBe(false);
    expect(hasText(TEXT.empty)).toBe(false);
    expect(hasText(TEXT.errorLoad)).toBe(false);
    expect(rows()).toHaveLength(0);
    expect(hasAlert()).toBe(false);

    await act(async () => load.resolvePromise(cumulativeOfServer('2026-09')));

    expect(await screen.findByText(TEXT.total)).toBeOnTheScreen();
    expect(indicator()).toBeNull();
  });

  it.each([400, 500])(
    'CA-RF23-F09 ante un %s avisa en la sección y "Reintentar" vuelve a pedir solo lo suyo',
    async (status) => {
      const second = pending<CumulativeSavings>();
      cumulative
        .mockRejectedValueOnce(new ApiError(status, 'hasta debe tener el formato YYYY-MM'))
        .mockReturnValueOnce(second.promise);
      await show();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorLoad);
      expect(button(TEXT.retry)).toBeOnTheScreen();
      expect(screen.getByText('Reintentar')).toBeOnTheScreen();
      expect(hasText(/formato|YYYY/)).toBe(false);
      expect(hasText(TEXT.total)).toBe(false);
      expect(button('Guardar meta')).toBeEnabled();
      expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();

      await fireEvent.press(button(TEXT.retry));

      expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
      expect(hasText(TEXT.errorLoad)).toBe(false);
      expect(cumulative).toHaveBeenCalledTimes(2);
      expect(cumulative).toHaveBeenLastCalledWith('2026-09');
      expect(getMock).toHaveBeenCalledTimes(1);
      expect(progress).toHaveBeenCalledTimes(1);

      await act(async () => second.resolvePromise(cumulativeOfServer('2026-09')));

      expect(await screen.findByRole('button', { name: CHANGE_JUNE })).toBeOnTheScreen();
      expect(hasAlert()).toBe(false);
    },
  );

  it('CA-RF23-F10 sin conexión lo explica en la sección, con "Reintentar"', async () => {
    cumulative.mockRejectedValue(new NetworkError());
    await show();

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK);
    expect(button(TEXT.retry)).toBeOnTheScreen();
    expect(button('Guardar meta')).toBeOnTheScreen();
  });

  it('CA-RF23-F11 ante un 401 la sección no muestra un aviso propio', async () => {
    cumulative.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));
    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });
    await settle();

    expect(cumulative).toHaveBeenCalledWith('2026-09');
    expect(hasAlert()).toBe(false);
    expect(hasText(TEXT.errorLoad)).toBe(false);
    expect(hasButton(TEXT.retry)).toBe(false);
  });
});

describe('Ahorro anotado: la hoja del mes', () => {
  it('CA-RF23-F12 "Anotar" abre la hoja del mes con el campo vacío y sus textos, sin llamar al backend', async () => {
    await showSheet();

    expect(screen.getByText('Ahorro de agosto 2026')).toBeOnTheScreen();
    expect(theSheet().getByText(TEXT.question)).toBeOnTheScreen();
    expect(theSheet().getByText(TEXT.help)).toBeOnTheScreen();
    expect(field()).toHaveDisplayValue('');
    expect(field().props.placeholder).toBe('$ 0,00');
    expect(inTheSheet(TEXT.save)).toBeOnTheScreen();
    expect(inTheSheet('Volver')).toBeOnTheScreen();
    expect(hasButton(TEXT.deleteItem)).toBe(false);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(cumulative).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });

  it.each([
    [CHANGE_SEPTEMBER, 'septiembre 2026', '$ 150.000,00'],
    [CHANGE_JUNE, 'junio 2026', '$ 250.000,00'],
  ])(
    'CA-RF23-F12 el mes actual y los anteriores se abren igual: "%s"',
    async (name, month, value) => {
      await showSheet(name);

      expect(sheetOpen(month)).toBe(true);
      expectAmount(field(), value);
      expect(getMock).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF23-F13 con ahorro anotado el campo lo trae y se ve "Borrar lo anotado"', async () => {
    await showSheet(CHANGE_JUNE);

    expectAmount(field(), '$ 250.000,00');
    expect(inTheSheet(TEXT.deleteItem)).toBeOnTheScreen();
  });

  it('CA-RF23-F13 si lo anotado es negativo el campo empieza vacío y también se ve "Borrar lo anotado"', async () => {
    seed(goalOf('meta-agosto', '2026-08', -80000));
    await showSheet('Cambiar el ahorro de agosto 2026');

    expect(field()).toHaveDisplayValue('');
    expect(inTheSheet(TEXT.deleteItem)).toBeOnTheScreen();
  });

  it('CA-RF23-F14 el campo no deja signos ni letras, con puntos de miles', async () => {
    await showSheet();

    await write('-abc125000000');

    expectAmount(field(), '$ 1.250.000,00');
  });

  it.each([
    ['vacío', RECORD_AUGUST, ''],
    ['en "0"', RECORD_AUGUST, '0'],
    ['borrado en un mes que ya tenía ahorro', CHANGE_JUNE, ''],
  ])('CA-RF23-F15 con el campo %s avisa y no llama al backend', async (_case, name, text) => {
    await showSheet(name);
    await write(text);

    await tapSave();

    await alertAbove(TEXT.fieldEmpty);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();

    await write('5000');

    expect(hasText(TEXT.fieldEmpty)).toBe(false);
    expect(hasAlert()).toBe(false);
  });

  it.each([
    [RECORD_AUGUST, 'agosto 2026', ''],
    [CHANGE_JUNE, 'junio 2026', '$ 250.000,00'],
  ])(
    'CA-RF23-F16 "Volver" no guarda y al volver a abrir (%s) el campo trae lo guardado',
    async (name, month, saved) => {
      await showSheet(name);
      await write('999000');

      await fireEvent.press(inTheSheet('Volver'));

      await waitFor(() => expect(sheetOpen(month)).toBe(false));
      expect(save).not.toHaveBeenCalled();
      expect(cumulative).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Sin anotar')).toBeOnTheScreen();
      expect(screen.getByText('Anotaste $ 250.000')).toBeOnTheScreen();

      await openSheet(name);

      expectAmount(field(), saved);
    },
  );
});

describe('Ahorro anotado: guardar', () => {
  it('CA-RF23-F17 anota el valor en la meta de ese mes, como número y una sola vez', async () => {
    await showSheet();
    await write('320000');

    await tapSave();

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(getMock).toHaveBeenLastCalledWith('2026-08');
    expect(save).toHaveBeenCalledWith('meta-agosto', 320000);
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF23-F18 al guardar cierra la hoja y actualiza el acumulado sin ocultar las cifras anteriores', async () => {
    await showSheet();
    await write('320000');
    const newItem = pending<CumulativeSavings>();
    cumulative.mockReturnValueOnce(newItem.promise);

    await tapSave();

    await waitFor(() => expect(sheetOpen('agosto 2026')).toBe(false));
    expect(cumulative).toHaveBeenCalledTimes(2);
    expect(cumulative).toHaveBeenLastCalledWith('2026-09');
    // Mientras llega la respuesta: lo de antes, sin indicador
    expect(screen.getByText('$ 400.000')).toBeOnTheScreen();
    expect(screen.getByText('Sin anotar')).toBeOnTheScreen();
    expect(indicator()).toBeNull();

    await act(async () => newItem.resolvePromise(cumulativeOfServer('2026-09')));

    expect(await screen.findByText('Anotaste $ 320.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 720.000')).toBeOnTheScreen();
    expect(screen.getByText('Llevas $ 570.000')).toBeOnTheScreen();
    expect(screen.getByText('Llevas $ 720.000')).toBeOnTheScreen();
    expect(hasText('Sin anotar')).toBe(false);
    expect(button('Cambiar el ahorro de agosto 2026')).toBeOnTheScreen();
    // La meta y el progreso no se vuelven a pedir (la segunda consulta de meta fue la de agosto, para su id)
    expect(getMock.mock.calls).toEqual([['2026-09'], ['2026-08']]);
    expect(progress).toHaveBeenCalledTimes(1);
  });

  it('CA-RF23-F19 guardar sin cambiar nada solo cierra la hoja', async () => {
    await showSheet(CHANGE_JUNE);

    await tapSave();

    await waitFor(() => expect(sheetOpen('junio 2026')).toBe(false));
    await settle();
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    expect(cumulative).toHaveBeenCalledTimes(1);
  });

  it('CA-RF23-F20 mientras guarda muestra un indicador y dos toques envían una sola vez', async () => {
    await showSheet();
    await write('320000');
    const response = pending<SavingsGoal>();
    save.mockReturnValueOnce(response.promise);
    const buttonSave = inTheSheet(TEXT.save);

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(theSheet().queryByText(TEXT.save)).toBeNull();
    expect(buttonSave).toBeDisabled();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await act(async () => response.resolvePromise({ ...AUGUST, actualSavings: 320000 }));
    await waitFor(() => expect(sheetOpen('agosto 2026')).toBe(false));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('CA-RF23-F20 también protege el doble toque mientras consulta la meta del mes', async () => {
    await showSheet();
    await write('320000');
    const query = pending<SavingsGoal | null>();
    getMock.mockReturnValueOnce(query.promise);
    const buttonSave = inTheSheet(TEXT.save);

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(buttonSave).toBeDisabled();
    expect(getMock).toHaveBeenCalledTimes(2);
    await act(async () => query.resolvePromise({ ...AUGUST }));
    await waitFor(() => expect(sheetOpen('agosto 2026')).toBe(false));
    expect(save).toHaveBeenCalledTimes(1);
  });

  /** Hace fallar una vez la consulta de la meta del mes o el guardado. */
  const fail = (where: 'consultar' | 'guardar', error: Error) =>
    where === 'consultar'
      ? getMock.mockRejectedValueOnce(error)
      : save.mockRejectedValueOnce(error);

  it.each([
    ['CA-RF23-F21', 'sin conexión al consultar la meta', 'consultar', new NetworkError(), NETWORK],
    ['CA-RF23-F21', 'sin conexión al guardar', 'guardar', new NetworkError(), NETWORK],
    [
      'CA-RF23-F22',
      'un 500 al consultar la meta',
      'consultar',
      new ApiError(500, 'Internal server error'),
      TEXT.errorSave,
    ],
    [
      'CA-RF23-F22',
      'un 500 al guardar',
      'guardar',
      new ApiError(500, 'Internal server error'),
      TEXT.errorSave,
    ],
    [
      'CA-RF23-F22',
      'un 400 al guardar',
      'guardar',
      new ApiError(400, 'actualSavings debe ser un número'),
      TEXT.errorSave,
    ],
  ] as const)(
    '%s ante %s avisa en la ventana, conserva lo escrito y deja reintentar',
    async (_id, _case, where, error, notice) => {
      await showSheet();
      await write('320000');
      fail(where, error);

      await tapSave();

      await alertAbove(notice);
      expect(sheetOpen('agosto 2026')).toBe(true);
      expectAmount(field(), '$ 320.000,00');
      expect(hasText(error.message)).toBe(false);

      await tapSave();

      await waitFor(() => expect(sheetOpen('agosto 2026')).toBe(false));
      expect(save).toHaveBeenLastCalledWith('meta-agosto', 320000);
      expect(await screen.findByText('Anotaste $ 320.000')).toBeOnTheScreen();
    },
  );

  it('CA-RF23-F23 si el mes ya no tiene meta al consultarla, lo explica, no guarda y actualiza el acumulado', async () => {
    await showSheet();
    await write('320000');
    removeOfServer('meta-agosto');

    await tapSave();

    await alertAbove(TEXT.withoutGoal);
    expect(save).not.toHaveBeenCalled();
    expect(sheetOpen('agosto 2026')).toBe(true);
    await waitFor(() => expect(hasButton(RECORD_AUGUST)).toBe(false));
    expect(cumulative).toHaveBeenCalledTimes(2);
  });

  it('CA-RF23-F23 si guardar responde 404, lo explica y actualiza el acumulado', async () => {
    await showSheet();
    await write('320000');
    save.mockImplementationOnce(async (id) => {
      removeOfServer(id);
      throw new ApiError(404, 'Meta de ahorro no encontrada');
    });

    await tapSave();

    await alertAbove(TEXT.withoutGoal);
    expect(sheetOpen('agosto 2026')).toBe(true);
    expect(hasText('Meta de ahorro no encontrada')).toBe(false);
    await waitFor(() => expect(hasButton(RECORD_AUGUST)).toBe(false));
    expect(cumulative).toHaveBeenCalledTimes(2);
  });

  it.each(['consultar', 'guardar'] as const)(
    'CA-RF23-F24 ante un 401 al %s la hoja no muestra un aviso propio',
    async (where) => {
      await showSheet();
      await write('320000');
      fail(where, new ApiError(401, 'Sesión inválida o vencida'));

      await tapSave();
      await settle();

      expect(getMock).toHaveBeenCalledTimes(2);
      expect(hasAlert()).toBe(false);
      expect(hasText(TEXT.errorSave)).toBe(false);
      expect(hasText(TEXT.withoutGoal)).toBe(false);
    },
  );
});

describe('Ahorro anotado: borrar lo anotado', () => {
  it('CA-RF23-F25 "Borrar lo anotado" pide confirmación sin enviar nada, y "Cancelar" deja la hoja como estaba', async () => {
    await showDialog();

    expect(theSheet().getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(theSheet().getByText(TEXT.dialogDetail)).toBeOnTheScreen();
    expect(inTheSheet('Cancelar')).toBeOnTheScreen();
    expect(inTheSheet('Eliminar')).toBeOnTheScreen();
    expect(save).not.toHaveBeenCalled();

    await fireEvent.press(inTheSheet('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(sheetOpen('junio 2026')).toBe(true);
    expectAmount(field(), '$ 250.000,00');
    expect(save).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF23-F26 confirmar envía 0 una sola vez, cierra diálogo y hoja, y actualiza el acumulado', async () => {
    await showDialog();
    const response = pending<SavingsGoal>();
    save.mockImplementationOnce((id, actualSavings) => {
      search(id).actualSavings = actualSavings;
      return response.promise;
    });
    const confirm = inTheSheet('Eliminar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(theSheet().queryByText('Eliminar')).toBeNull();
    expect(confirm).toBeDisabled();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(getMock).toHaveBeenLastCalledWith('2026-06');
    expect(save).toHaveBeenCalledWith('meta-junio', 0);

    await act(async () => response.resolvePromise({ ...JUNE, actualSavings: 0 }));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(sheetOpen('junio 2026')).toBe(false);
    expect(
      await screen.findByRole('button', { name: 'Anotar el ahorro de junio 2026' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('$ 150.000')).toBeOnTheScreen();
    expect(cumulative).toHaveBeenCalledTimes(2);
    expect(cumulative).toHaveBeenLastCalledWith('2026-09');
    // Borrar lo anotado no quita la meta
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it.each(['la consulta no encuentra la meta', 'guardar responde 404'])(
    'CA-RF23-F26 si la meta ya no existe (%s) cierra todo y actualiza, sin aviso de error',
    async (caseItem) => {
      await showDialog();
      if (caseItem === 'guardar responde 404') {
        save.mockImplementationOnce(async (id) => {
          removeOfServer(id);
          throw new ApiError(404, 'Meta de ahorro no encontrada');
        });
      } else removeOfServer('meta-junio');

      await fireEvent.press(inTheSheet('Eliminar'));

      await waitFor(() => expect(dialogOpen()).toBe(false));
      expect(sheetOpen('junio 2026')).toBe(false);
      await waitFor(() => expect(hasButton(CHANGE_JUNE)).toBe(false));
      expect(cumulative).toHaveBeenCalledTimes(2);
      expect(hasAlert()).toBe(false);
    },
  );

  it.each([
    ['sin conexión al consultar la meta', 'consultar', new NetworkError(), NETWORK],
    ['sin conexión al guardar', 'guardar', new NetworkError(), NETWORK],
    ['un 500 al guardar', 'guardar', new ApiError(500, 'x'), TEXT.errorDelete],
  ] as const)(
    'CA-RF23-F27 ante %s avisa en la ventana y deja intentarlo otra vez',
    async (_case, where, error, notice) => {
      await showDialog();
      if (where === 'consultar') getMock.mockRejectedValueOnce(error);
      else save.mockRejectedValueOnce(error);

      await fireEvent.press(inTheSheet('Eliminar'));

      await alertAbove(notice);
      expect(dialogOpen()).toBe(false);

      await fireEvent.press(inTheSheet(TEXT.deleteItem));
      await fireEvent.press(inTheSheet('Eliminar'));

      await waitFor(() => expect(dialogOpen()).toBe(false));
      expect(save).toHaveBeenLastCalledWith('meta-junio', 0);
    },
  );

  it('CA-RF23-F27 ante un 401 no muestra un aviso propio', async () => {
    await showDialog();
    save.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await fireEvent.press(inTheSheet('Eliminar'));
    await settle();

    expect(save).toHaveBeenCalledTimes(1);
    expect(hasAlert()).toBe(false);
    expect(hasText(TEXT.errorDelete)).toBe(false);
  });
});

describe('Ahorro anotado: relación con la meta del mes', () => {
  const amountOfTheGoal = () => screen.getByLabelText('Monto en pesos');
  const saveGoal = () => fireEvent.press(button('Guardar meta'));
  async function removeGoal() {
    await fireEvent.press(button('Quitar meta'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar' }));
  }

  it('CA-RF23-F28 al fijar la meta se vuelve a pedir el acumulado y aparece la fila del mes', async () => {
    seed(JUNE, AUGUST);
    await show();
    await screen.findByText(TEXT.total);
    expect(hasText('septiembre 2026')).toBe(false);
    await fireEvent.changeText(amountOfTheGoal(), '150000000');

    await saveGoal();

    expect(
      await screen.findByRole('button', { name: 'Anotar el ahorro de septiembre 2026' }),
    ).toBeOnTheScreen();
    expect(cumulative).toHaveBeenCalledTimes(2);
    expect(cumulative).toHaveBeenLastCalledWith('2026-09');
  });

  it('CA-RF23-F28 al quitar la meta se vuelve a pedir el acumulado y desaparece la fila del mes', async () => {
    seed(JUNE, { ...SEPTEMBER, actualSavings: 0 });
    await show();
    await screen.findByText('septiembre 2026');

    await removeGoal();

    await waitFor(() => expect(hasText('septiembre 2026')).toBe(false));
    expect(screen.getByText('junio 2026')).toBeOnTheScreen();
    expect(cumulative).toHaveBeenCalledTimes(2);
    expect(cumulative).toHaveBeenLastCalledWith('2026-09');
  });

  it.each(['la validación', 'sin conexión', 'un 500'])(
    'CA-RF23-F28 si guardar la meta falla por %s no se vuelve a pedir el acumulado',
    async (cause) => {
      seed(JUNE);
      await show();
      await screen.findByText(TEXT.total);
      if (cause !== 'la validación') {
        createMock.mockRejectedValueOnce(
          cause === 'un 500' ? new ApiError(500, 'x') : new NetworkError(),
        );
        await fireEvent.changeText(amountOfTheGoal(), '150000000');
      }

      await saveGoal();
      await screen.findByRole('alert');
      await settle();
      await dismissWindow();

      expect(cumulative).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF23-F29 una meta con ahorro anotado no se puede quitar y se explica qué hacer', async () => {
    await show();
    await screen.findByText(TEXT.total);

    await removeGoal();

    await alertAbove(TEXT.withSavings);
    expect(deleteMock).toHaveBeenCalledWith('meta-septiembre');
    expect(hasText('¿Quitar tu meta de ahorro?')).toBe(false);
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(screen.getByText('Anotaste $ 150.000')).toBeOnTheScreen();
  });
});

describe('Ahorro anotado: accesibilidad y lenguaje (RNF-04, RNF-06)', () => {
  it('CA-RF23-F30 el total y cada fila se leen en una sola frase y cada botón dice su mes', async () => {
    await show();

    expect(await screen.findByLabelText('Total anotado, $ 400.000')).toBeOnTheScreen();
    for (const phrase of [
      'septiembre 2026, anotaste $ 150.000, llevas $ 400.000',
      'agosto 2026, sin anotar, llevas $ 250.000',
      'junio 2026, anotaste $ 250.000, llevas $ 250.000',
    ]) {
      expect(screen.getByLabelText(phrase)).toBeOnTheScreen();
    }
    for (const name of [CHANGE_SEPTEMBER, RECORD_AUGUST, CHANGE_JUNE]) {
      expect(button(name)).toBeOnTheScreen();
    }
  });

  it('CA-RF23-F30 la hoja y el diálogo anuncian sus botones, su campo y sus avisos', async () => {
    await showSheet(CHANGE_JUNE);

    for (const name of [TEXT.save, TEXT.deleteItem, 'Volver']) {
      expect(inTheSheet(name)).toBeOnTheScreen();
    }
    expect(field()).toBeOnTheScreen();
    await write('');
    await tapSave();
    await alertAbove(TEXT.fieldEmpty);

    await fireEvent.press(inTheSheet(TEXT.deleteItem));
    await screen.findByText(TEXT.dialog);

    expect(inTheSheet('Cancelar')).toBeOnTheScreen();
    expect(inTheSheet('Eliminar')).toBeOnTheScreen();
  });

  const TECHNICAL =
    /actualSavings|acumulado|cumulative|periodo|period|meta-(junio|agosto|septiembre)|\b(404|409)\b|NaN|\bnull\b|undefined|Internal|Meta de ahorro no encontrada/i;
  const withoutJargon = () => expect(textsInOrder().join(' | ')).not.toMatch(TECHNICAL);

  it('CA-RF23-F31 la sección cargando, con datos, la hoja, el diálogo y sus avisos usan palabras cotidianas', async () => {
    const load = pending<CumulativeSavings>();
    cumulative.mockReturnValueOnce(load.promise);
    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    withoutJargon();

    await act(async () => load.resolvePromise(cumulativeOfServer('2026-09')));
    await screen.findByText(TEXT.total);
    withoutJargon();

    await openSheet(CHANGE_JUNE);
    withoutJargon();
    await write('300000');
    save.mockRejectedValueOnce(new ApiError(500, 'Internal server error: actualSavings'));
    await tapSave();
    await screen.findAllByRole('alert');
    withoutJargon();
    await alertAbove(TEXT.errorSave);

    await fireEvent.press(inTheSheet(TEXT.deleteItem));
    await screen.findByText(TEXT.dialog);
    save.mockRejectedValueOnce(new ApiError(500, 'Internal server error: actualSavings'));
    await fireEvent.press(inTheSheet('Eliminar'));
    await screen.findAllByRole('alert');
    withoutJargon();
    await alertAbove(TEXT.errorDelete);
  });

  it.each(['vacía', 'con error', 'con el mes sin meta'])(
    'CA-RF23-F31 la sección %s usa palabras cotidianas',
    async (status) => {
      if (status === 'vacía') seed();
      if (status === 'con error')
        cumulative.mockRejectedValue(new ApiError(500, 'Internal server error: periodo'));
      await show();

      if (status === 'vacía') await screen.findByText(TEXT.empty);
      else if (status === 'con error') await screen.findByText(TEXT.errorLoad);
      else {
        await openSheet();
        await write('320000');
        save.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
        await tapSave();
        await alertAbove(TEXT.withoutGoal);
      }

      withoutJargon();
    },
  );
});

// criteria/08-codigos-de-error.md
describe('Ahorro anotado: códigos de error', () => {
  async function failOnRecord(failure: Error) {
    await showSheet();
    await write('320000');
    save.mockRejectedValueOnce(failure);
    await tapSave();
  }
  async function failOnDelete(failure: Error) {
    await showDialog();
    save.mockRejectedValueOnce(failure);
    await fireEvent.press(inTheSheet('Eliminar'));
  }

  it('CA-RNF04-11 con META_NO_ENCONTRADA al anotar dice que el mes ya no tiene meta', async () => {
    await failOnRecord(withCode(404, 'GOAL_NOT_FOUND'));

    await alertAbove(TEXT.withoutGoal);
  });

  it('CA-RNF04-15 una dirección que no existe al anotar muestra el texto general', async () => {
    await failOnRecord(routeNotFound());

    await alertAbove(TEXT.errorSave);
    expect(hasText(TEXT.withoutGoal)).toBe(false);
  });

  it('CA-RNF04-15 una dirección que no existe al borrar no lo da por borrado', async () => {
    await failOnDelete(routeNotFound());

    await expectInWindow(TEXT.errorDelete);
    expect(dialogOpen()).toBe(false);
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s al anotar muestra el texto general, sin lo que manda el servidor',
    async (_id, _code, failure) => {
      await failOnRecord(failure);

      await alertAbove(TEXT.errorSave);
    },
  );

  it('CA-RNF04-17 con ERROR_HTTP al borrar lo anotado muestra el texto general', async () => {
    await failOnDelete(httpError());

    await alertAbove(TEXT.errorDelete);
  });

  it.each([
    ['anotar', failOnRecord],
    ['borrar lo anotado', failOnDelete],
  ])(
    'CA-RNF04-18 con un caso sin texto propio al %s muestra el message y el action',
    async (_action, fail) => {
      await fail(unknown());

      await expectInWindow(MESSAGE_AND_ACTION);
    },
  );
});
