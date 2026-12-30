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
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  httpError,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import { expectCap, keys } from './helpers/amount';

// Pantalla "Meta de ahorro" (criteria/04-ahorro-meta.md, CA-RF21-F03 a F45). El backend se simula en el borde del
// adaptador (lib/api/savings). Hoy es el 17 de septiembre de 2026 (reloj simulado): el mes actual es 2026-09.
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
const GOAL_PERCENTAGE: SavingsGoal = {
  ...BASE,
  id: 'm2',
  goalType: 'PERCENTAGE',
  targetValue: 12.5,
};

// Mismo formato que valida el backend para Idempotency-Key
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TEXT = {
  loading: 'Cargando tu meta de ahorro',
  errorLoad: 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
  network: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  amountEmpty: 'Escribe un monto mayor que cero.',
  percentageEmpty: 'Escribe un porcentaje mayor que 0.',
  percentageHigh: 'El porcentaje no puede pasar de 100.',
  saved: 'Meta guardada.',
  removed: 'Meta quitada.',
  alreadyExists: 'Ya tienes una meta para este mes. Te mostramos la que está guardada.',
  isResourceGone: 'Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.',
  errorSave: 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
  withSavings:
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
  errorRemove: 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
  note: 'Esta meta es para septiembre de 2026. Cada mes puedes fijar la tuya.',
  helpAmount:
    'Es lo que quieres que te quede cada mes después de restar tus egresos a tus ingresos.',
  helpPercentage:
    'Es la parte de tus ingresos que quieres que te quede cada mes, después de restar tus egresos.',
  dialog: '¿Quitar tu meta de ahorro?',
  dialogDetail: 'Se quitará la meta de septiembre de 2026. Esta acción no se puede deshacer.',
};
// Todos los avisos de error y de validación (el aviso de éxito no cuenta)
const NOTICES_OF_ERROR = [
  TEXT.errorLoad,
  TEXT.network,
  TEXT.amountEmpty,
  TEXT.percentageEmpty,
  TEXT.percentageHigh,
  TEXT.isResourceGone,
  TEXT.errorSave,
  TEXT.withSavings,
  TEXT.errorRemove,
];

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolvePromise = r));
  return { promise, resolvePromise };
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

const button = (name: string, options = {}) =>
  screen.getByRole('button', { name: name, ...options });
const typeAmount = () => button('Monto');
const typePercentage = () => button('Porcentaje');
const fieldAmount = () => screen.getByLabelText('Monto en pesos');
const fieldPercentage = () => screen.getByLabelText('Porcentaje de tus ingresos');
const save = () => button('Guardar meta');
const hasRemove = () => screen.queryByRole('button', { name: 'Quitar meta' }) !== null;
const dialogOpen = () => screen.queryByText(TEXT.dialog) !== null;

async function show(goal: SavingsGoal | null = null) {
  getMock.mockResolvedValue(goal);
  await render(<SavingsGoalScreen />);
  await screen.findByRole('button', { name: 'Guardar meta' });
}
async function writeAmount(text: string) {
  await fireEvent.changeText(fieldAmount(), keys(text));
}
async function writePercentage(text: string) {
  await fireEvent.changeText(fieldPercentage(), text);
}
async function selectPercentage() {
  await fireEvent.press(typePercentage());
}
async function tapSave() {
  await fireEvent.press(save());
}
async function openDialog(goal: SavingsGoal = GOAL_AMOUNT) {
  await show(goal);
  await fireEvent.press(button('Quitar meta'));
  await screen.findByText(TEXT.dialog);
}
function withoutNoticesOfError() {
  NOTICES_OF_ERROR.forEach((notice) => expect(screen.queryByText(notice)).toBeNull());
}
/** Ningún aviso de error ni alerta: el aviso de éxito no cuenta como error, pero podría anunciarse como alerta. */
function withoutAlerts() {
  withoutNoticesOfError();
  expect(screen.queryByRole('alert')).toBeNull();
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
  // La tarjeta de progreso (paquete 4.3.2) tiene sus propias pruebas (meta-de-ahorro-progreso.test.tsx): aquí se
  // queda cargando, para que estas pruebas sigan hablando solo del formulario (CA-RF22, efecto en CA-RF21-F05/F12).
  progress.mockReset().mockReturnValue(new Promise<SavingsProgress>(() => {}));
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

describe('Meta de ahorro: entrada y carga', () => {
  it('CA-RF21-F03 muestra el título "Meta de ahorro" y "Volver" regresa a la pantalla anterior', async () => {
    await show();

    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    await fireEvent.press(button('Volver'));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F04 al entrar consulta una sola vez la meta del mes actual y no envía nada más', async () => {
    await show();

    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith('2026-09');
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F05 mientras carga solo se ve el título y el indicador, sin formulario ni botones ni avisos', async () => {
    const load = pending<SavingsGoal | null>();
    getMock.mockReturnValueOnce(load.promise);

    await render(<SavingsGoalScreen />);

    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    // La tarjeta de progreso tiene su propio indicador ("Cargando tu progreso de ahorro", CA-RF22-F15): el de la
    // meta se busca por su nombre, sin asumir que hay uno solo
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tu progreso de ahorro')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Guardar meta' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Quitar meta' })).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.queryByLabelText('Porcentaje de tus ingresos')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    withoutNoticesOfError();

    await act(async () => load.resolvePromise(null));

    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();
  });

  it('CA-RF21-F06 si la consulta falla avisa, no muestra el formulario y "Reintentar" vuelve a consultar el mismo mes', async () => {
    const second = pending<SavingsGoal | null>();
    getMock.mockRejectedValueOnce(new ApiError(500, 'x')).mockReturnValueOnce(second.promise);
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Guardar meta' })).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();

    await fireEvent.press(button('Reintentar'));

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock).toHaveBeenLastCalledWith('2026-09');

    await act(async () => second.resolvePromise(null));

    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
  });

  it('CA-RF21-F07 sin conexión avisa con "Reintentar" y el título y "Volver" siguen visibles', async () => {
    getMock.mockRejectedValueOnce(new NetworkError());
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(TEXT.network)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF21-F08 ante un 401 la pantalla no muestra un aviso de error propio', async () => {
    getMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await render(<SavingsGoalScreen />);
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(1));
    await act(async () => {});

    withoutAlerts();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Meta de ahorro: lo que se ve según haya o no meta', () => {
  it('CA-RF21-F09 sin meta del mes: "Monto" elegido, campo vacío con "$ 0", "Guardar meta" y sin "Quitar meta"', async () => {
    await show(null);

    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(button('Porcentaje', { selected: false })).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('');
    expect(fieldAmount().props.placeholder).toBe('$ 0,00');
    expect(save()).toBeOnTheScreen();
    expect(hasRemove()).toBe(false);
  });

  it('CA-RF21-F10 con una meta de monto: "Monto" elegido, "$ 1.500.000", "Guardar meta" y "Quitar meta"', async () => {
    await show(GOAL_AMOUNT);

    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(button('Porcentaje', { selected: false })).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
    expect(save()).toBeOnTheScreen();
    expect(button('Quitar meta')).toBeOnTheScreen();
  });

  it('CA-RF21-F11 con una meta de porcentaje: "Porcentaje" elegido, "12,5" con coma, "% de tus ingresos" y los dos botones', async () => {
    await show(GOAL_PERCENTAGE);

    expect(button('Porcentaje', { selected: true })).toBeOnTheScreen();
    expect(button('Monto', { selected: false })).toBeOnTheScreen();
    expect(fieldPercentage()).toHaveDisplayValue('12,5');
    expect(screen.getByText('% de tus ingresos')).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(button('Quitar meta')).toBeOnTheScreen();
  });

  it.each([
    ['sin meta', null],
    ['con una meta de monto', GOAL_AMOUNT],
  ])('CA-RF21-F12 %s: textos fijos y nada de lo que todavía no existe', async (_case, goal) => {
    await show(goal);

    expect(screen.getByText('Meta mensual')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.helpAmount)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.helpPercentage)).toBeNull();
    const text = textsInOrder().join(' ');
    // La tarjeta de progreso sí aparece arriba (CA-RF22-F02 y F03); siguen sin verse estas otras cosas
    expect(text).not.toMatch(
      /Referencia|Ingresos recurrentes|El cambio aplica desde este mes|próximamente/i,
    );
  });

  it('CA-RF21-F12 con "Porcentaje" el texto de ayuda es el del porcentaje y la nota sigue igual', async () => {
    await show(GOAL_PERCENTAGE);

    expect(screen.getByText(TEXT.helpPercentage)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.helpAmount)).toBeNull();
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
  });
});

describe('Meta de ahorro: elegir el tipo y escribir el valor', () => {
  it('CA-RF21-F13 el selector cambia el campo, su etiqueta y el texto de ayuda, y se puede volver a "Monto"', async () => {
    await show(null);

    await selectPercentage();

    expect(button('Porcentaje', { selected: true })).toBeOnTheScreen();
    expect(button('Monto', { selected: false })).toBeOnTheScreen();
    expect(fieldPercentage()).toBeOnTheScreen();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.getByText('% de tus ingresos')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.helpPercentage)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.helpAmount)).toBeNull();

    await fireEvent.press(typeAmount());

    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(fieldAmount()).toBeOnTheScreen();
    expect(screen.queryByLabelText('Porcentaje de tus ingresos')).toBeNull();
    expect(screen.getByText(TEXT.helpAmount)).toBeOnTheScreen();
  });

  it('CA-RF21-F14 cada tipo recuerda su valor y el otro arranca vacío (el monto no se convierte en porcentaje)', async () => {
    await show(null);
    await writeAmount('1500000');
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');

    await selectPercentage();
    expect(fieldPercentage()).toHaveDisplayValue('');
    await writePercentage('20');
    await fireEvent.press(typeAmount());

    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');

    await selectPercentage();

    expect(fieldPercentage()).toHaveDisplayValue('20');
  });

  it.each(['1500000', '1.500.000,00', 'abc150000000'])(
    'CA-RF21-F15 el campo de monto muestra "$ 1.500.000,00" al escribir "%s"',
    async (text) => {
      await show(null);

      await writeAmount(text);

      expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
    },
  );

  it('CA-RF21-F15 el campo de monto no acepta negativos, deja vacío el cero y tiene un tope de 999.999.999.999', async () => {
    await show(null);

    await writeAmount('-50000');
    expect(fieldAmount()).toHaveDisplayValue('$ 500,00');

    await writeAmount('0');
    expect(fieldAmount()).toHaveDisplayValue('');

    await expectCap(fieldAmount);
  });

  it.each(['12,5', '12.5', 'abc12,5'])(
    'CA-RF21-F16 el campo de porcentaje muestra "12,5" al escribir "%s"',
    async (text) => {
      await show(null);
      await selectPercentage();

      await writePercentage(text);

      expect(fieldPercentage()).toHaveDisplayValue('12,5');
    },
  );

  it.each(['12,555', '12.555'])(
    'CA-RF21-F16 el campo de porcentaje conserva solo dos decimales al escribir "%s"',
    async (text) => {
      await show(null);
      await selectPercentage();

      await writePercentage(text);

      expect(fieldPercentage()).toHaveDisplayValue('12,55');
    },
  );

  it('CA-RF21-F16 el campo de porcentaje no admite un segundo separador decimal', async () => {
    await show(null);
    await selectPercentage();
    await writePercentage('1,2');

    await writePercentage('1,2,');

    expect(fieldPercentage()).toHaveDisplayValue(/^\d+,\d{1,2}$/);
  });
});

describe('Meta de ahorro: validación antes de llamar al backend', () => {
  it.each([
    ['vacío', ''],
    ['en cero', '0'],
  ])('CA-RF21-F17 un monto %s no se envía y avisa', async (_case, text) => {
    await show(null);
    await writeAmount(text);

    await tapSave();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.amountEmpty);
    expect(fieldAmount()).toHaveDisplayValue('');
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F17 con una meta guardada, dejar el monto vacío tampoco se envía para editar', async () => {
    await show(GOAL_AMOUNT);
    await writeAmount('');

    await tapSave();

    expect(await screen.findByText(TEXT.amountEmpty)).toBeOnTheScreen();
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it.each(['', '0', '0,0', ','])(
    'CA-RF21-F18 un porcentaje "%s" no se envía y avisa',
    async (text) => {
      await show(null);
      await selectPercentage();
      await writePercentage(text);

      await tapSave();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.percentageEmpty);
      expect(createMock).not.toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
    },
  );

  it.each(['100,5', '150'])(
    'CA-RF21-F19 un porcentaje de "%s" no se envía y avisa',
    async (text) => {
      await show(null);
      await selectPercentage();
      await writePercentage(text);

      await tapSave();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.percentageHigh);
      expect(createMock).not.toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['100', 100],
    ['0,5', 0.5],
  ])('CA-RF21-F19 el extremo válido "%s" sí se envía', async (text, value) => {
    await show(null);
    await selectPercentage();
    await writePercentage(text);

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({
      goalType: 'PERCENTAGE',
      targetValue: value,
      period: '2026-09',
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF21-F20 el aviso de validación desaparece al editar el campo', async () => {
    await show(null);
    await tapSave();
    await screen.findByText(TEXT.amountEmpty);

    await writeAmount('1500000');

    expect(screen.queryByText(TEXT.amountEmpty)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF21-F20 el aviso de validación desaparece al cambiar el tipo', async () => {
    await show(null);
    await tapSave();
    await screen.findByText(TEXT.amountEmpty);

    await selectPercentage();

    expect(screen.queryByText(TEXT.amountEmpty)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Meta de ahorro: guardar', () => {
  it('CA-RF21-F21 sin meta, "Guardar meta" crea con el cuerpo exacto, una clave UUID y nada más', async () => {
    await show(null);
    await writeAmount('1500000');

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      { goalType: 'FIXED_AMOUNT', targetValue: 1500000, period: '2026-09' },
      expect.any(String),
    );
    expect(Object.keys(createMock.mock.calls[0][0]).sort()).toEqual([
      'goalType',
      'period',
      'targetValue',
    ]);
    expect(createMock.mock.calls[0][1]).toMatch(UUID);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F21 con "Porcentaje" y "12,5" envía el porcentaje como número', async () => {
    await show(null);
    await selectPercentage();
    await writePercentage('12,5');

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    const body = createMock.mock.calls[0][0];
    expect(body).toEqual({ goalType: 'PERCENTAGE', targetValue: 12.5, period: '2026-09' });
    expect(typeof body.targetValue).toBe('number');
    expect(body).not.toHaveProperty('actualSavings');
  });

  it('CA-RF21-F22 al crear, la pantalla muestra lo que devolvió el backend con "Meta guardada." y no consulta de nuevo', async () => {
    createMock.mockResolvedValueOnce({ ...GOAL_AMOUNT, id: 'm9', targetValue: 1234000 });
    await show(null);
    await writeAmount('1234567');

    await tapSave();

    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.234.000,00');
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    expect(mockBack).not.toHaveBeenCalled();
    withoutNoticesOfError();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F22 al crear con porcentaje, se ve el tipo y el valor que devolvió el backend', async () => {
    createMock.mockResolvedValueOnce({ ...GOAL_PERCENTAGE, id: 'm9', targetValue: 12.6 });
    await show(null);
    await selectPercentage();
    await writePercentage('12,555');

    await tapSave();

    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(button('Porcentaje', { selected: true })).toBeOnTheScreen();
    expect(fieldPercentage()).toHaveDisplayValue('12,6');
  });

  it('CA-RF21-F22 al editar, la pantalla muestra lo que devolvió el backend con "Meta guardada." y no consulta de nuevo', async () => {
    updateMock.mockResolvedValueOnce({ ...GOAL_AMOUNT, targetValue: 1800500 });
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');

    await tapSave();

    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.800.500,00');
    expect(button('Quitar meta')).toBeOnTheScreen();
    withoutNoticesOfError();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F22 "Meta guardada." se queda hasta que el usuario edita el campo', async () => {
    await show(null);
    await writeAmount('1500000');
    await tapSave();
    await screen.findByText(TEXT.saved);
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(screen.getByText(TEXT.saved)).toBeOnTheScreen();

    await writeAmount('1800000');

    expect(screen.queryByText(TEXT.saved)).toBeNull();
  });

  it('CA-RF21-F22 "Meta guardada." desaparece al cambiar el tipo', async () => {
    await show(null);
    await writeAmount('1500000');
    await tapSave();
    await screen.findByText(TEXT.saved);

    await selectPercentage();

    expect(screen.queryByText(TEXT.saved)).toBeNull();
  });

  it('CA-RF21-F23 tras crear, el siguiente "Guardar meta" edita la meta creada y no crea otra', async () => {
    await show(null);
    await writeAmount('1500000');
    await tapSave();
    await screen.findByText(TEXT.saved);

    await writeAmount('1800000');
    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith('creada-1', {
      goalType: 'FIXED_AMOUNT',
      targetValue: 1800000,
    });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F24 con meta, "Guardar meta" edita con el tipo y el valor juntos y nada más', async () => {
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith('m1', {
      goalType: 'FIXED_AMOUNT',
      targetValue: 1800000,
    });
    expect(Object.keys(updateMock.mock.calls[0][1]).sort()).toEqual(['goalType', 'targetValue']);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F24 al cambiar a "Porcentaje" y escribir 20 envía el tipo nuevo con su valor', async () => {
    await show(GOAL_AMOUNT);
    await selectPercentage();
    await writePercentage('20');

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith('m1', { goalType: 'PERCENTAGE', targetValue: 20 });
    expect(createMock).not.toHaveBeenCalled();
  });

  it.each([
    ['monto', GOAL_AMOUNT, { goalType: 'FIXED_AMOUNT', targetValue: 1500000 }],
    ['porcentaje', GOAL_PERCENTAGE, { goalType: 'PERCENTAGE', targetValue: 12.5 }],
  ])(
    'CA-RF21-F24 sin cambiar nada de una meta de %s se envía igual el mismo cuerpo y avisa que se guardó',
    async (_case, goal, body) => {
      await show(goal);

      await tapSave();

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(updateMock).toHaveBeenCalledWith(goal.id, body);
      expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    },
  );

  it('CA-RF21-F25 al cambiar de tipo en una meta existente, sin escribir el valor nuevo no se envía', async () => {
    await show(GOAL_AMOUNT);
    await selectPercentage();

    await tapSave();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.percentageEmpty);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F26 mientras guarda, "Guardar meta" muestra un indicador, no se puede tocar y lo escrito sigue visible', async () => {
    const response = pending<SavingsGoal>();
    createMock.mockReturnValueOnce(response.promise);
    await show(null);
    await writeAmount('1500000');
    const buttonSave = save();

    await fireEvent.press(buttonSave);

    expect(screen.queryByText('Guardar meta')).toBeNull();
    expect(buttonSave).toBeDisabled();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    await act(async () => response.resolvePromise({ ...GOAL_AMOUNT }));
  });

  it('CA-RF21-F27 dos toques seguidos al crear envían una sola solicitud con una sola clave', async () => {
    const response = pending<SavingsGoal>();
    createMock.mockReturnValueOnce(response.promise);
    await show(null);
    await writeAmount('1500000');
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(createMock).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({ ...GOAL_AMOUNT }));
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F28 dos toques seguidos al editar envían una sola solicitud', async () => {
    const response = pending<SavingsGoal>();
    updateMock.mockReturnValueOnce(response.promise);
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(updateMock).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({ ...GOAL_AMOUNT, targetValue: 1800000 }));
    expect(updateMock).toHaveBeenCalledTimes(1);
  });
});

describe('Meta de ahorro: errores al guardar', () => {
  it('CA-RF21-F29 si ya existe una meta del mes (409 al crear) avisa, carga la que está guardada y el siguiente guardado edita', async () => {
    getMock.mockResolvedValueOnce(null).mockResolvedValueOnce(GOAL_AMOUNT);
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Ya existe una meta de ahorro para ese mes'),
    );
    await show(null);
    await writeAmount('900000');

    await tapSave();

    expect(await screen.findByText(TEXT.alreadyExists)).toBeOnTheScreen();
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(2));
    expect(getMock).toHaveBeenLastCalledWith('2026-09');
    expect(await screen.findByDisplayValue('$ 1.500.000,00')).toBeOnTheScreen();
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(screen.queryByText('Ya existe una meta de ahorro para ese mes')).toBeNull();

    await writeAmount('1800000');
    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith('m1', {
      goalType: 'FIXED_AMOUNT',
      targetValue: 1800000,
    });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F29 si la recarga tras el 409 también falla, muestra el aviso general de guardado', async () => {
    getMock.mockResolvedValueOnce(null).mockRejectedValueOnce(new ApiError(500, 'x'));
    createMock.mockRejectedValueOnce(
      new ApiError(409, 'Ya existe una meta de ahorro para ese mes'),
    );
    await show(null);
    await writeAmount('900000');

    await tapSave();

    expect(await screen.findByText(TEXT.errorSave)).toBeOnTheScreen();
  });

  it('CA-RF21-F30 si la meta ya no existe (404 al editar) avisa, conserva lo escrito, quita "Quitar meta" y el siguiente guardado crea', async () => {
    updateMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');

    await tapSave();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.800.000,00');
    expect(hasRemove()).toBe(false);

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      { goalType: 'FIXED_AMOUNT', targetValue: 1800000, period: '2026-09' },
      expect.stringMatching(UUID),
    );
    expect(updateMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F31 sin conexión al crear avisa, conserva lo escrito y reintenta con la misma clave y el mismo cuerpo', async () => {
    createMock.mockRejectedValueOnce(new NetworkError());
    await show(null);
    await writeAmount('1500000');

    await tapSave();

    expect(await screen.findByText(TEXT.network)).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
    expect(save()).toBeEnabled();

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
    expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
    expect(createMock.mock.calls[1][0]).toEqual(createMock.mock.calls[0][0]);
    await waitFor(() => expect(screen.queryByText(TEXT.network)).toBeNull());
  });

  it('CA-RF21-F31 sin conexión al editar avisa, conserva lo escrito y reintenta el mismo cambio', async () => {
    updateMock.mockRejectedValueOnce(new NetworkError());
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');

    await tapSave();

    expect(await screen.findByText(TEXT.network)).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.800.000,00');

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(updateMock.mock.calls[1]).toEqual(updateMock.mock.calls[0]);
    expect(await screen.findByText(TEXT.saved)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.network)).toBeNull();
  });

  it.each([400, 422, 500])(
    'CA-RF21-F32 ante un %s al crear muestra el mensaje general, sin textos del backend, y reintenta con la misma clave',
    async (status) => {
      createMock.mockRejectedValueOnce(new ApiError(status, 'targetValue debe ser mayor que 0'));
      await show(null);
      await writeAmount('1500000');

      await tapSave();

      expect(await screen.findByText(TEXT.errorSave)).toBeOnTheScreen();
      expect(screen.queryByText(/targetValue/)).toBeNull();
      expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');

      await tapSave();

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
    },
  );

  it.each([400, 422, 500])(
    'CA-RF21-F32 ante un %s al editar muestra el mensaje general con el formulario abierto y lo escrito intacto',
    async (status) => {
      updateMock.mockRejectedValueOnce(new ApiError(status, 'x'));
      await show(GOAL_AMOUNT);
      await writeAmount('1800000');

      await tapSave();

      expect(await screen.findByText(TEXT.errorSave)).toBeOnTheScreen();
      expect(fieldAmount()).toHaveDisplayValue('$ 1.800.000,00');
      expect(save()).toBeEnabled();
    },
  );

  it.each([
    ['falta de conexión', () => new NetworkError(), TEXT.network],
    ['un error del servidor (500)', () => new ApiError(500, 'x'), TEXT.errorSave],
  ])(
    'CA-RF21-F33 si el primer intento falló por %s y el usuario cambia el valor, es una acción nueva con otra clave',
    async (_case, error, notice) => {
      createMock.mockRejectedValueOnce(error());
      await show(null);
      await writeAmount('1500000');
      await tapSave();
      await screen.findByText(notice);

      await writeAmount('1800000');
      await tapSave();

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][0]).toEqual({
        goalType: 'FIXED_AMOUNT',
        targetValue: 1800000,
        period: '2026-09',
      });
      expect(createMock.mock.calls[1][1]).toMatch(UUID);
      expect(createMock.mock.calls[1][1]).not.toBe(createMock.mock.calls[0][1]);
    },
  );

  it.each([
    ['falta de conexión', () => new NetworkError(), TEXT.network],
    ['un error del servidor (500)', () => new ApiError(500, 'x'), TEXT.errorSave],
  ])(
    'CA-RF21-F33 si el primer intento falló por %s y el usuario cambia el tipo, es una acción nueva con otra clave',
    async (_case, error, notice) => {
      createMock.mockRejectedValueOnce(error());
      await show(null);
      await writeAmount('1500000');
      await tapSave();
      await screen.findByText(notice);

      await selectPercentage();
      await writePercentage('20');
      await tapSave();

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][0]).toEqual({
        goalType: 'PERCENTAGE',
        targetValue: 20,
        period: '2026-09',
      });
      expect(createMock.mock.calls[1][1]).toMatch(UUID);
      expect(createMock.mock.calls[1][1]).not.toBe(createMock.mock.calls[0][1]);
    },
  );

  it('CA-RF21-F34 ante un 401 al guardar el formulario no muestra un aviso de error propio', async () => {
    createMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await show(null);
    await writeAmount('1500000');

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText('Guardar meta')).not.toBeNull());
    withoutAlerts();
  });
});

describe('Meta de ahorro: quitar la meta', () => {
  it('CA-RF21-F35 "Quitar meta" pide confirmación con su texto y todavía no quita nada', async () => {
    await openDialog();

    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.dialogDetail)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Quitar')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F36 "Cancelar" cierra el diálogo sin quitar nada y la meta sigue en el formulario', async () => {
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock).not.toHaveBeenCalled();
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
  });

  it('CA-RF21-F37 confirmar quita la meta una sola vez, cierra el diálogo y deja el formulario como sin meta', async () => {
    await openDialog(GOAL_PERCENTAGE);

    await fireEvent.press(button('Quitar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(deleteMock).toHaveBeenCalledWith('m2');
    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(await screen.findByText(TEXT.removed)).toBeOnTheScreen();
    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('');
    expect(hasRemove()).toBe(false);
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F37 después de quitar, el siguiente "Guardar meta" crea una meta nueva con su clave', async () => {
    await openDialog();
    await fireEvent.press(button('Quitar'));
    await screen.findByText(TEXT.removed);

    await writeAmount('900000');
    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      { goalType: 'FIXED_AMOUNT', targetValue: 900000, period: '2026-09' },
      expect.stringMatching(UUID),
    );
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF21-F38 mientras quita, "Quitar" muestra un indicador, los dos botones no se pueden tocar y un doble toque no repite', async () => {
    const response = pending<void>();
    deleteMock.mockReturnValueOnce(response.promise);
    await openDialog();
    const removeMock = button('Quitar');
    const cancel = button('Cancelar');

    await fireEvent.press(removeMock);
    await fireEvent.press(removeMock);

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Quitar')).toBeNull();
    expect(removeMock).toBeDisabled();
    expect(cancel).toBeDisabled();
    await act(async () => response.resolvePromise());
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF21-F39 si la meta tiene ahorro registrado (409) lo explica dentro del diálogo y la meta sigue', async () => {
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'No se puede eliminar una meta que ya tiene ahorro registrado'),
    );
    await openDialog();

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(TEXT.withSavings)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(
      screen.queryByText('No se puede eliminar una meta que ya tiene ahorro registrado'),
    ).toBeNull();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
  });

  it('CA-RF21-F40 si la meta ya estaba quitada (404) cierra el diálogo y deja el formulario sin meta, sin aviso de error', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await openDialog();

    await fireEvent.press(button('Quitar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(hasRemove()).toBe(false);
    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('');
    withoutNoticesOfError();
  });

  it('CA-RF21-F41 sin conexión al quitar avisa dentro del diálogo, "Quitar" vuelve a estar disponible y la meta sigue', async () => {
    deleteMock.mockRejectedValueOnce(new NetworkError());
    await openDialog();

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByText(TEXT.network)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Quitar')).toBeEnabled();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 1.500.000,00');
  });

  it.each([400, 500])(
    'CA-RF21-F41 ante un %s al quitar avisa dentro del diálogo y deja reintentar',
    async (status) => {
      deleteMock.mockRejectedValueOnce(new ApiError(status, 'x'));
      await openDialog();

      await fireEvent.press(button('Quitar'));

      expect(await screen.findByText(TEXT.errorRemove)).toBeOnTheScreen();
      expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
      expect(button('Quitar')).toBeEnabled();

      await fireEvent.press(button('Quitar'));

      await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(dialogOpen()).toBe(false));
    },
  );

  it('CA-RF21-F42 ante un 401 al quitar el diálogo no muestra un aviso de error propio', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await openDialog();

    await fireEvent.press(button('Quitar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByText('Quitar')).not.toBeNull());
    withoutAlerts();
  });
});

describe('Meta de ahorro: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF21-F43 los botones, los campos, los avisos y el diálogo se anuncian con su nombre', async () => {
    await show(GOAL_AMOUNT);

    expect(button('Volver')).toBeOnTheScreen();
    expect(button('Monto', { selected: true })).toBeOnTheScreen();
    expect(button('Porcentaje', { selected: false })).toBeOnTheScreen();
    expect(button('Guardar meta')).toBeOnTheScreen();
    expect(button('Quitar meta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();

    await selectPercentage();
    expect(button('Porcentaje', { selected: true })).toBeOnTheScreen();
    expect(screen.getByLabelText('Porcentaje de tus ingresos')).toBeOnTheScreen();

    await tapSave();
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.percentageEmpty);

    await fireEvent.press(button('Quitar meta'));
    expect(await screen.findByLabelText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Quitar')).toBeOnTheScreen();
  });

  it('CA-RF21-F43 el aviso de error al guardar se anuncia como alerta', async () => {
    createMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await show(null);
    await writeAmount('1500000');
    await tapSave();
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorSave);
  });

  it('CA-RF21-F43 el aviso de error al quitar se anuncia como alerta', async () => {
    deleteMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await openDialog();

    await fireEvent.press(button('Quitar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorRemove);
  });

  it('CA-RF21-F43 el aviso de error al cargar se anuncia como alerta', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<SavingsGoalScreen />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorLoad);
  });

  const TECHNICAL =
    /FIXED_AMOUNT|PERCENTAGE|periodo|period|targetValue|idempotenc|payload|ApiError|NetworkError|internal server|\b(400|404|409|422|500)\b/i;
  // Sin la bandera "i" para las palabras en mayúsculas: "Porcentaje" y "Monto" son textos válidos
  const TECHNICAL_IN_UPPERCASE = /FIXED_AMOUNT|PERCENTAGE\b/;

  it.each([
    ['sin meta', null],
    ['con una meta de monto', GOAL_AMOUNT],
    ['con una meta de porcentaje', GOAL_PERCENTAGE],
  ])(
    'CA-RF21-F44 los textos de la pantalla %s no usan términos técnicos ni contables',
    async (_case, goal) => {
      await show(goal);
      await fireEvent.press(save());

      const text = textsInOrder().join(' | ');
      expect(text).not.toMatch(TECHNICAL_IN_UPPERCASE);
      expect(text.replace(/Porcentaje|porcentaje/g, '')).not.toMatch(TECHNICAL);
    },
  );

  it.each([
    ['la validación del monto', null, 'monto', TEXT.amountEmpty],
    ['la validación del porcentaje', null, 'porcentaje', TEXT.percentageEmpty],
    ['sin conexión', new NetworkError(), 'monto', TEXT.network],
    ['un error del servidor', new ApiError(500, 'Internal server error'), 'monto', TEXT.errorSave],
    [
      'una meta que ya existe',
      new ApiError(409, 'Ya existe una meta de ahorro para ese mes'),
      'monto',
      TEXT.alreadyExists,
    ],
  ])(
    'CA-RF21-F44 el aviso de %s habla con palabras cotidianas',
    async (_case, error, type, notice) => {
      if (error) createMock.mockRejectedValueOnce(error);
      await show(null);
      if (type === 'porcentaje') await selectPercentage();
      else if (error) await writeAmount('1500000');

      await tapSave();
      await screen.findByText(notice);

      const text = textsInOrder().join(' | ');
      expect(text).not.toMatch(TECHNICAL_IN_UPPERCASE);
      expect(text.replace(/Porcentaje|porcentaje/g, '')).not.toMatch(TECHNICAL);
    },
  );

  it('CA-RF21-F44 el diálogo y sus avisos no usan términos técnicos ni contables', async () => {
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'No se puede eliminar una meta que ya tiene ahorro registrado'),
    );
    await openDialog();
    await fireEvent.press(button('Quitar'));
    await screen.findByText(TEXT.withSavings);

    const text = textsInOrder().join(' | ');
    expect(text).not.toMatch(TECHNICAL_IN_UPPERCASE);
    expect(text.replace(/Porcentaje|porcentaje/g, '')).not.toMatch(TECHNICAL);
  });

  it('CA-RF21-F45 un porcentaje no se convierte en pesos: ni se muestra un monto ni se envía otro valor que el escrito', async () => {
    await show(null);
    await selectPercentage();
    await writePercentage('20');

    expect(textsInOrder().join(' ')).not.toContain('$');
    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({
      goalType: 'PERCENTAGE',
      targetValue: 20,
      period: '2026-09',
    });
    await screen.findByText(TEXT.saved);
    expect(textsInOrder().join(' ')).not.toContain('$');
  });

  it('CA-RF21-F45 al editar un porcentaje va tal cual y una meta de porcentaje cargada no muestra pesos', async () => {
    await show(GOAL_PERCENTAGE);
    expect(textsInOrder().join(' ')).not.toContain('$');
    await writePercentage('20');

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith('m2', { goalType: 'PERCENTAGE', targetValue: 20 });
  });

  it('CA-RF21-F45 un monto nunca se envía como porcentaje', async () => {
    await show(null);
    await writeAmount('1500000');

    await tapSave();

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toMatchObject({
      goalType: 'FIXED_AMOUNT',
      targetValue: 1500000,
    });
  });
});

// criteria/08-codigos-de-error.md
describe('Meta de ahorro: códigos de error', () => {
  async function failOnCreate(failure: Error) {
    createMock.mockRejectedValueOnce(failure);
    await show(null);
    await writeAmount('900000');
    await tapSave();
    return screen.findByRole('alert');
  }
  async function failOnEdit(failure: Error) {
    updateMock.mockRejectedValueOnce(failure);
    await show(GOAL_AMOUNT);
    await writeAmount('1800000');
    await tapSave();
    return screen.findByRole('alert');
  }
  async function failOnRemove(failure: Error) {
    deleteMock.mockRejectedValueOnce(failure);
    await openDialog();
    await fireEvent.press(button('Quitar'));
  }
  const keyOfCreate = (n: number) => createMock.mock.calls[n][1];
  async function retry() {
    await tapSave();
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar, no recarga ni reemplaza lo escrito y reintenta con la misma clave', async () => {
    const alert = await failOnCreate(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(
      'Tu meta todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    );
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(fieldAmount()).toHaveDisplayValue('$ 900.000,00');
    await retry();
    expect(keyOfCreate(1)).toBe(keyOfCreate(0));
  });

  it('CA-RNF04-08 si la clave ya se usó muestra el texto general y el siguiente intento lleva otra clave', async () => {
    const alert = await failOnCreate(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

    expect(alert).toHaveTextContent(TEXT.errorSave);
    expect(fieldAmount()).toHaveDisplayValue('$ 900.000,00');
    await retry();
    expect(keyOfCreate(1)).toMatch(UUID);
    expect(keyOfCreate(1)).not.toBe(keyOfCreate(0));
  });

  it('CA-RNF04-09 con META_DUPLICADA avisa y carga la meta guardada', async () => {
    getMock.mockResolvedValueOnce(null).mockResolvedValue(GOAL_AMOUNT);
    createMock.mockRejectedValueOnce(withCode(409, 'GOAL_ALREADY_EXISTS'));
    await render(<SavingsGoalScreen />);
    await screen.findByRole('button', { name: 'Guardar meta' });
    await writeAmount('900000');

    await tapSave();

    expect(await screen.findByText(TEXT.alreadyExists)).toBeOnTheScreen();
    expect(await screen.findByDisplayValue('$ 1.500.000,00')).toBeOnTheScreen();
  });

  it('CA-RNF04-10 con META_CON_AHORRO explica por qué no se puede quitar', async () => {
    await failOnRemove(withCode(409, 'GOAL_HAS_SAVINGS'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.withSavings);
    expect(dialogOpen()).toBe(true);
  });

  it('CA-RNF04-11 con META_NO_ENCONTRADA al guardar dice que la meta ya no existe', async () => {
    const alert = await failOnEdit(withCode(404, 'GOAL_NOT_FOUND'));

    expect(alert).toHaveTextContent(TEXT.isResourceGone);
  });

  it('CA-RNF04-11 con META_NO_ENCONTRADA al quitar la da por quitada', async () => {
    await failOnRemove(withCode(404, 'GOAL_NOT_FOUND'));

    expect(await screen.findByText(TEXT.removed)).toBeOnTheScreen();
    expect(dialogOpen()).toBe(false);
    expect(hasRemove()).toBe(false);
  });

  it('CA-RNF04-15 una dirección que no existe al guardar no olvida la meta: el siguiente intento vuelve a editar', async () => {
    const alert = await failOnEdit(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorSave);
    expect(hasRemove()).toBe(true);

    await tapSave();

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RNF04-15 una dirección que no existe al quitar no da la meta por quitada', async () => {
    await failOnRemove(routeNotFound());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorRemove);
    expect(dialogOpen()).toBe(true);
    expect(screen.queryByText(TEXT.removed)).toBeNull();
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor, y reintenta con la misma clave',
    async (_id, _code, failure) => {
      const alert = await failOnCreate(failure);

      expect(alert).toHaveTextContent(TEXT.errorSave);
      expect(screen.queryByText(failure.message)).toBeNull();
      await retry();
      expect(keyOfCreate(1)).toBe(keyOfCreate(0));
    },
  );

  it('CA-RNF04-17 con ERROR_HTTP al quitar muestra el texto general', async () => {
    await failOnRemove(httpError());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorRemove);
    expect(dialogOpen()).toBe(true);
  });

  it('CA-RNF04-18 con un 409 sin texto propio al crear muestra el message y el action, sin recargar la meta', async () => {
    const alert = await failOnCreate(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(fieldAmount()).toHaveDisplayValue('$ 900.000,00');
  });

  it('CA-RNF04-18 con un 409 sin texto propio al quitar muestra el message y el action', async () => {
    await failOnRemove(unknown());

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(dialogOpen()).toBe(true);
  });
});
