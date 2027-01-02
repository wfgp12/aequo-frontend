import { ObligationSheet } from '@/components/budget/obligation-sheet';
import { CardSheet } from '@/components/cards/card-sheet';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { listBudgets, payFixedObligation } from '@/lib/api/budgets';
import { createCard, createFixedCharge, deleteCard, updateCard } from '@/lib/api/cards';
import * as client from '@/lib/api/client';
import { createCategory, deleteCategory, listCategories } from '@/lib/api/categories';
import {
  getContributionSettings,
  getContributionsSummary,
  putContributionSettings,
} from '@/lib/api/contributions';
import { fetchDebts, listDebtPayments, listDebts } from '@/lib/api/debts';
import {
  createRecurringIncome,
  generateRecurringIncomes,
  listRecurringIncomes,
  updateRecurringIncome,
} from '@/lib/api/recurring-incomes';
import { createGoal, getMonthGoal, updateGoal } from '@/lib/api/savings';
import { getProfile } from '@/lib/api/users';
import { SessionUserContext } from '@/lib/session/session-user';
import {
  act,
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import { AccessibilityInfo, Animated, View } from 'react-native';
import { BUDGETS, CATEGORIES, ENERGY } from './helpers/budget-data';
import { gestureBack, pending, UUID, VIEW_ALL } from './helpers/cards';
import { VISA } from './helpers/cards-data';
import { SETTINGS, SUMMARY as CONTRIBUTIONS } from './helpers/contributions-data';
import { routeNotFound, withCode, WITH_GENERAL_TEXT } from './helpers/errors';
import {
  closeWindow,
  expectFailure,
  expectNoToast,
  expectNoWindow,
  expectOffline,
  expectToast,
  failureWindow,
  NO_CONNECTION,
  own,
  retry,
  retryButton,
  TOAST,
  WINDOW,
  type Failure,
} from './helpers/feedback';
import {
  confirmIn,
  CREATES,
  EDITS,
  GOAL,
  handlers,
  LUNCH,
  press,
  REMOVALS,
  TOGGLE,
  type Action,
} from './helpers/feedback-actions';
import { DAD, PAYMENT_NOV, summary } from './helpers/loans';
import { fill, indicators, useDecember18 } from './helpers/recurring';
import { CATEGORIES as INCOME_CATEGORIES, RENT, SALARY } from './helpers/recurring-data';
import { openModals } from './helpers/sheets';

// El resultado de guardar, editar y eliminar (criteria/26-save-feedback.md, issue #182): el aviso breve, la ventana
// de fallo y «Reintentar». El backend se simula en el borde de los adaptadores.

jest.mock('expo-router', () => {
  const mock = require('./helpers/budget-router').budgetRouterMock();
  const { router } = require('./helpers/router-mock');
  return { ...mock, useRouter: () => ({ ...router, canGoBack: () => true }) };
});
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({ signOut: jest.fn(async () => {}), session: null }),
}));
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/contributions');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/recurring-incomes');
jest.mock('@/lib/api/savings');
jest.mock('@/lib/api/transactions');
jest.mock('@/lib/api/users');

const ALL = [...CREATES, ...EDITS, TOGGLE, ...REMOVALS];
const SAVES = [...CREATES, ...EDITS, TOGGLE];
const named = <T extends Action>(list: T[], name: string) => list.find((a) => a.name === name) as T;
const CARD = named(EDITS, 'la tarjeta');
const serverFailure = () => withCode(500, 'INTERNAL_ERROR', 'Internal server error');
const networkFailure = () => new client.NetworkError();

const resolves = (fn: unknown, value: unknown) =>
  (fn as jest.Mock).mockReset().mockResolvedValue(value);

// Las acciones son de diciembre de 2026: con el reloj real, «Hoy» se sale del mes y el pago pide la fecha. Solo se
// simula la fecha; los temporizadores siguen siendo los de verdad
const freezeDate = () =>
  jest.useFakeTimers({
    now: new Date(2026, 11, 18, 12),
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
      'setTimeout',
      'clearTimeout',
    ],
  });

beforeEach(() => {
  freezeDate();
  jest.clearAllMocks();
  ALL.forEach((a) => resolves(a.write(), undefined));
  resolves(createCategory, { id: 'u-new', name: 'Mascotas', type: 'EXPENSE', icon: 'TAG' });
  resolves(createGoal, GOAL);
  resolves(updateGoal, GOAL);
  resolves(putContributionSettings, SETTINGS);
  resolves(getMonthGoal, GOAL);
  (listCategories as jest.Mock).mockImplementation(async (type) =>
    type === 'INCOME' ? INCOME_CATEGORIES : CATEGORIES,
  );
  resolves(listBudgets, BUDGETS);
  resolves(listDebts, [DAD]);
  resolves(fetchDebts, summary([DAD]));
  resolves(listDebtPayments, [PAYMENT_NOV]);
  resolves(listRecurringIncomes, [SALARY, RENT]);
  resolves(generateRecurringIncomes, []);
  resolves(getProfile, { id: 'u1', name: 'Ana', email: 'ana@correo.com', photoUrl: null });
  resolves(getContributionSettings, SETTINGS);
  resolves(getContributionsSummary, CONTRIBUTIONS);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const settle = () => act(async () => {});
async function run(action: Action) {
  await action.ready();
  await action.send();
  await settle();
}
const fakeTimers = () =>
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'performance'] });
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

/** La ventana (`Modal`) más cercana que contiene el elemento. */
type Node = ReturnType<typeof screen.getByTestId>;
const modalOf = (element: Node) => {
  let node: Node | null = element;
  while (node && node.type !== 'Modal') node = node.parent;
  return node;
};
function expectInsideSheet(element: Node, title: string) {
  const modal = modalOf(element);
  expect(modal).not.toBeNull();
  expect(within(modal as Node).getAllByText(title, VIEW_ALL).length).toBeGreaterThan(0);
  const outer = openModals().filter((m) => m.parent === null || modalOf(m.parent) === null);
  expect(outer).toHaveLength(1);
}

describe('El aviso breve al salir bien', () => {
  it.each(SAVES)('CA-RF06-227 al guardar $name ve «$toast»', async (action) => {
    await run(action);

    await expectToast(action.toast);
    expectNoWindow();
    expect(action.write()).toHaveBeenCalledTimes(1);
  });

  it.each(REMOVALS)('CA-RF06-228 al eliminar $name ve «$toast»', async (action) => {
    await run(action);

    await expectToast(action.toast);
    expectNoWindow();
    expect(screen.queryByText(action.question, VIEW_ALL)).toBeNull();
  });

  it.each(REMOVALS.filter((a) => a.name !== 'la cuenta'))(
    'CA-RF06-228 si $name ya no existía (404) ve «$toast», sin ventana',
    async (action) => {
      action.write().mockRejectedValue(new client.ApiError(404, 'No encontrado'));
      await run(action);

      await expectToast(action.toast);
      expectNoWindow();
    },
  );

  it('CA-RF06-229 se quita solo a los 4 segundos, sin botones ni otra ventana que bloquee', async () => {
    fakeTimers();
    await run(CARD);
    await expectToast('Tarjeta guardada');

    const toast = within(screen.getByTestId(TOAST, VIEW_ALL));
    expect(toast.queryAllByRole('button', VIEW_ALL)).toHaveLength(0);
    expect(toast.queryAllByText(/Entendido|Cerrar/, VIEW_ALL)).toHaveLength(0);
    await wait(3000);
    expect(screen.getByTestId(TOAST, VIEW_ALL)).toBeOnTheScreen();
    await wait(2000);
    expectNoToast();
  });

  it('CA-RF06-229 sigue a la vista aunque cambie la pantalla', async () => {
    await render(<CardSheet card={VISA} {...handlers} />);
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
    await press('Guardar tarjeta');

    await screen.rerender(<View />);

    await expectToast('Tarjeta guardada');
    expect(openModals()).toHaveLength(0);
  });

  it('CA-RF06-229 si llega otro, lo reemplaza', async () => {
    await run(named(EDITS, 'la meta'));
    await expectToast('Meta guardada.');

    await press('Quitar meta');
    await confirmIn('¿Quitar tu meta de ahorro?', 'Quitar');
    await settle();

    await expectToast('Meta quitada.');
    expect(screen.getAllByTestId(TOAST, VIEW_ALL)).toHaveLength(1);
    expect(screen.queryByText('Meta guardada.', VIEW_ALL)).toBeNull();
  });

  it('CA-RF06-230 se anuncia al lector de pantalla sin mover el foco', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus');
    await run(CARD);
    await expectToast('Tarjeta guardada');

    expect(announce).toHaveBeenCalledWith('Tarjeta guardada');
    const { props } = screen.getByTestId(TOAST, VIEW_ALL);
    expect(props.accessibilityLiveRegion ?? props['aria-live']).toBe('polite');
    expect(focus).not.toHaveBeenCalled();
  });

  it('CA-RF06-230 con «reducir movimiento» no hay animación', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    fakeTimers();
    await run(named(EDITS, 'la meta'));
    await expectToast('Meta guardada.');

    await wait(4100);

    expectNoToast();
    timing.mock.calls.forEach(([, config]) => {
      expect(config.duration).toBe(0);
    });
  });

  it('CA-RF06-231 una edición sin cambios cierra sin aviso', async () => {
    await render(<CardSheet card={VISA} {...handlers} />);
    await press('Guardar tarjeta');

    expect(handlers.onClose).toHaveBeenCalled();
    expect(updateCard).not.toHaveBeenCalled();
    expectNoToast();
    expectNoWindow();
  });

  it('CA-RF06-231 si el cargo fijo ya estaba guardado lo dice y no hay aviso breve', async () => {
    jest.spyOn(client, 'takeReplayed').mockReturnValue(true);
    await run(named(CREATES, 'el cargo fijo nuevo'));

    expect(screen.getByText('Ya se había guardado. No creamos otro.')).toBeOnTheScreen();
    expectNoToast();
  });

  it.each([
    [named(CREATES, 'el gasto fijo nuevo')],
    [named(CREATES, 'el pago del gasto fijo')],
    [named(CREATES, 'el ingreso recurrente nuevo')],
  ])('CA-RF06-231 si $name ya estaba guardado lo dice y no hay aviso breve', async (action) => {
    jest.spyOn(client, 'takeReplayed').mockReturnValue(true);
    await run(action);

    expect(screen.getByText('Ya se había guardado. No creamos otro.')).toBeOnTheScreen();
    expectNoToast();
  });

  it('CA-RF06-231 la tarjeta, que no muestra «Ya se había guardado», avisa como siempre', async () => {
    jest.spyOn(client, 'takeReplayed').mockReturnValue(true);
    await run(named(CREATES, 'la tarjeta nueva'));

    await expectToast('Tarjeta guardada');
    expect(screen.queryByText('Ya se había guardado. No creamos otro.')).toBeNull();
  });

  it.each([[named(EDITS, 'la meta')], [named(EDITS, 'la seguridad social')]])(
    'CA-RF06-247 al guardar $name el texto de éxito no queda en el formulario',
    async (action) => {
      fakeTimers();
      await run(action);
      await expectToast(action.toast);

      expect(screen.getAllByText(action.toast, VIEW_ALL)).toHaveLength(1);
      await wait(5000);
      expect(screen.queryByText(action.toast, VIEW_ALL)).toBeNull();
    },
  );
});

describe('La ventana de fallo', () => {
  it.each(ALL)(
    'CA-RF06-232 si el servidor falla al tocar $name ve la ventana, sin el mensaje del servidor',
    async (action) => {
      action.write().mockRejectedValue(serverFailure());
      await run(action);

      await expectFailure(action.fail);
      expect(screen.queryByText('Internal server error', VIEW_ALL)).toBeNull();
      expectNoToast();
      const { question } = action as { question?: string };
      if (question) expect(screen.queryByText(question, VIEW_ALL)).toBeNull();

      await closeWindow();
      expectNoWindow();
      expect(screen.queryByText(action.fail.title, { exact: false, ...VIEW_ALL })).toBeNull();
    },
  );

  it.each([
    ...WITH_GENERAL_TEXT.map(([, code, error]) => [code, error] as const),
    ['ROUTE_NOT_FOUND', routeNotFound()] as const,
    ['CATEGORY_IS_DEFAULT', withCode(409, 'CATEGORY_IS_DEFAULT', 'del servidor')] as const,
    ['un 4xx sin code', new client.ApiError(422, 'del servidor')] as const,
  ])('CA-RF06-232 con %s usa el texto general', async (_code, error) => {
    CARD.write().mockRejectedValue(error);
    await run(CARD);

    await expectFailure(CARD.fail);
    expect(screen.queryByText(error.message, VIEW_ALL)).toBeNull();
  });

  const OWN: [string, Action, Error, Failure][] = [
    [
      'una tarjeta con compras',
      named(REMOVALS, 'la tarjeta'),
      withCode(409, 'CARD_HAS_PURCHASES'),
      {
        title: 'No pudimos eliminarla',
        cause: 'Esta tarjeta ya tiene compras o pagos registrados.',
        action: 'Elimínalos primero para poder eliminarla.',
      },
    ],
    [
      'un alias repetido',
      named(CREATES, 'la tarjeta nueva'),
      withCode(409, 'CARD_ALREADY_EXISTS'),
      own('save', 'Ya tienes una tarjeta con ese alias.', 'Elige otro.'),
    ],
    [
      'un nombre de categoría repetido',
      named(CREATES, 'la categoría nueva'),
      withCode(409, 'CATEGORY_ALREADY_EXISTS'),
      own('save', 'Ya existe una categoría con ese nombre.', 'Prueba con otro.'),
    ],
    [
      'un préstamo con abonos',
      named(REMOVALS, 'el préstamo'),
      withCode(409, 'DEBT_HAS_PAYMENTS'),
      own(
        'remove',
        'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos.',
        'Elimina primero sus abonos.',
      ),
    ],
    [
      'un abono que reabriría una deuda repetida',
      named(REMOVALS, 'el abono'),
      withCode(409, 'DEBT_ALREADY_ACTIVE'),
      own(
        'remove',
        'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta.',
        'Salda o elimina primero la otra.',
      ),
    ],
    [
      'una meta con ahorro anotado',
      named(REMOVALS, 'la meta'),
      withCode(409, 'GOAL_HAS_SAVINGS'),
      own(
        'takeOut',
        'Ya anotaste ahorro en este mes, así que la meta no se puede quitar.',
        'Borra primero lo anotado.',
      ),
    ],
    [
      'un movimiento que ya no existe',
      named(EDITS, 'el movimiento'),
      withCode(404, 'TRANSACTION_NOT_FOUND'),
      own('save', 'Este movimiento ya no existe.'),
    ],
    [
      'un movimiento de tarjetas o deudas',
      named(REMOVALS, 'el movimiento'),
      withCode(409, 'TRANSACTION_OWNED_BY_OTHER_MODULE'),
      own('remove', 'Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.'),
    ],
    [
      'un gasto fijo ya pagado',
      named(CREATES, 'el pago del gasto fijo'),
      withCode(409, 'OBLIGATION_ALREADY_PAID'),
      own('save', 'Este gasto fijo ya está pagado.', 'Para cambiar el pago, primero deshazlo.'),
    ],
    [
      'un guardado que sigue en proceso',
      named(CREATES, 'la tarjeta nueva'),
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      own(
        'save',
        'Tu tarjeta todavía se está guardando.',
        'Espera unos segundos e inténtalo de nuevo.',
      ),
    ],
  ];

  it.each(OWN)(
    'CA-RF06-233 con %s parte el texto propio en qué pasó y qué hacer',
    async (_case, action, error, failure) => {
      action.write().mockRejectedValue(error);
      await run(action);

      await expectFailure(failure);
    },
  );

  it.each([
    ['con action', 'Elimina primero sus abonos.'],
    ['sin action', undefined],
  ])('CA-RF06-234 un caso que solo explica el servidor, %s', async (_case, action) => {
    CARD.write().mockRejectedValue(
      withCode(409, 'ALGO_NUEVO', 'Eso todavía no se puede hacer.', action),
    );
    await run(CARD);

    const view = await failureWindow();
    expect(view.getByText(/^No pudimos /)).toBeOnTheScreen();
    expect(view.getByText('Eso todavía no se puede hacer.')).toBeOnTheScreen();
    expect(view.queryByText('Qué puedes hacer:') !== null).toBe(action !== undefined);
    if (action) expect(view.getByText(action)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Entendido' })).toBeOnTheScreen();
  });

  it('CA-RF06-235 solo la cierra la persona; la hoja sigue con lo escrito y no se envía nada', async () => {
    fakeTimers();
    CARD.write().mockRejectedValue(serverFailure());
    await run(CARD);
    await failureWindow();

    await wait(60000);
    expect(screen.getByTestId(WINDOW)).toBeOnTheScreen();

    await gestureBack();
    expectNoWindow();
    expect(handlers.onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Alias')).toHaveProp('value', 'Visa Oro');
    expect(updateCard).toHaveBeenCalledTimes(1);

    await press('Guardar tarjeta');
    await failureWindow();
    await closeWindow();
    expectNoWindow();
    expect(updateCard).toHaveBeenCalledTimes(2);
  });

  it.each(ALL)(
    'CA-RF06-236 sin conexión al tocar $name ofrece «Reintentar» y «Cerrar»',
    async (action) => {
      action.write().mockRejectedValue(networkFailure());
      await run(action);

      // Solo guardar un formulario envía algo escrito
      const written = CREATES.includes(action) || EDITS.includes(action);
      await expectOffline(action.verb, { written });
      expectNoToast();
    },
  );

  it('CA-RF06-241 es accesible: encierra el foco, se anuncia y sus botones miden 44 px', async () => {
    CARD.write().mockRejectedValue(networkFailure());
    await run(CARD);
    const view = await failureWindow();

    expect(screen.getByTestId(WINDOW).props.accessibilityViewIsModal).toBe(true);
    expect(view.getByRole('alert')).toBeOnTheScreen();
    ['Reintentar', 'Cerrar'].forEach((name) => {
      expect(view.getByRole('button', { name }).props.className).toMatch(
        /(^|\s)(min-)?h-(11|12|14|\[(4[4-9]|5\d)px\])(\s|$)/,
      );
    });
    const behind = screen.getByLabelText('Alias', VIEW_ALL);
    const otherModal = modalOf(behind) !== modalOf(screen.getByTestId(WINDOW));
    expect(otherModal || isHiddenFromAccessibility(behind)).toBe(true);
  });

  it('CA-RF06-242 con un 401 no hay ventana ni aviso', async () => {
    CARD.write().mockRejectedValue(new client.ApiError(401, 'Sesión vencida'));
    await run(CARD);

    expect(CARD.write()).toHaveBeenCalledTimes(1);
    expectNoWindow();
    expectNoToast();
  });

  it.each([
    ['el aviso breve', TOAST, () => undefined],
    ['la ventana', WINDOW, () => void CARD.write().mockRejectedValue(serverFailure())],
  ])('CA-RF06-242 al vencer la sesión desaparece %s', async (_case, testID, prepare) => {
    prepare();
    const { FeedbackProvider } = require('@/components/common/feedback');
    const app = (userId: string | null) => (
      <SessionUserContext.Provider value={userId}>
        <FeedbackProvider>
          <CardSheet card={VISA} {...handlers} />
        </FeedbackProvider>
      </SessionUserContext.Provider>
    );
    await render(app('u1'));
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
    await press('Guardar tarjeta');
    await screen.findByTestId(testID, VIEW_ALL);

    await screen.rerender(app(null));

    expect(screen.queryByTestId(testID, VIEW_ALL)).toBeNull();
  });

  it('CA-RF06-243 con la clave ocupada solo ve el aviso de posible guardado', async () => {
    jest
      .mocked(createFixedCharge)
      .mockRejectedValue(withCode(422, 'IDEMPOTENCY_KEY_REUSED', 'del servidor'));
    await run(named(CREATES, 'el cargo fijo nuevo'));

    expect(
      screen.getByText('Puede que ya se haya guardado. Revisa tus cargos fijos antes de guardar.'),
    ).toBeOnTheScreen();
    expectNoWindow();
    expectNoToast();
  });
});

describe('En iPhone, con una hoja abierta (no hay segunda ventana al lado)', () => {
  it('CA-RF06-240 la ventana de un guardado está dentro de la ventana de la hoja', async () => {
    CARD.write().mockRejectedValue(serverFailure());
    await run(CARD);
    await failureWindow();

    expectInsideSheet(screen.getByTestId(WINDOW), 'Editar tarjeta');
  });

  it('CA-RF06-240 también después de confirmar un borrado desde la hoja', async () => {
    const action = named(REMOVALS, 'la tarjeta');
    action.write().mockRejectedValue(serverFailure());
    await run(action);
    await failureWindow();

    expectInsideSheet(screen.getByTestId(WINDOW), 'Editar tarjeta');
  });

  it('CA-RF06-240 el aviso de una categoría creada desde una hoja se ve dentro de ella', async () => {
    await render(<EditTransactionSheet item={LUNCH} {...handlers} />);
    await press(/^Categoría/);
    await press('Agregar categoría');
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mascotas');
    await press('Guardar');
    await settle();

    await expectToast('Categoría guardada');
    expectInsideSheet(screen.getByTestId(TOAST, VIEW_ALL), 'Editar movimiento');
  });
});

describe('Reintentar', () => {
  it.each(CREATES)(
    'CA-RF06-237 reintentar $name envía lo mismo con la misma Idempotency-Key, una vez',
    async (action) => {
      action.write().mockRejectedValueOnce(networkFailure());
      await run(action);
      await failureWindow();

      await retry();
      await settle();

      const calls = action.write().mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[1]).toEqual(calls[0]);
      expect(calls[0][calls[0].length - 1]).toMatch(UUID);
      await expectToast(action.toast);
      expectNoWindow();
    },
  );

  it.each([...EDITS, TOGGLE])(
    'CA-RF06-237 reintentar $name repite la misma petición',
    async (action) => {
      action.write().mockRejectedValueOnce(networkFailure());
      await run(action);
      await failureWindow();

      await retry();
      await settle();

      const calls = action.write().mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[1]).toEqual(calls[0]);
      await expectToast(action.toast);
      expectNoWindow();
    },
  );

  it('CA-RF06-237 pasadas 23 horas el reintento lleva una clave nueva', async () => {
    const action = named(CREATES, 'el cargo fijo nuevo');
    action.write().mockRejectedValueOnce(networkFailure());
    jest.useFakeTimers({
      now: new Date(2026, 11, 18, 12),
      doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'performance'],
    });
    await run(action);
    await failureWindow();

    jest.setSystemTime(new Date(2026, 11, 19, 11, 30));
    await retry();
    await settle();

    const [first, second] = action.write().mock.calls;
    expect(second[2]).toMatch(UUID);
    expect(second[2]).not.toBe(first[2]);
  });

  it('CA-RF06-237 con el día de hoy, reintentar vuelve a preguntar antes de enviar', async () => {
    useDecember18();
    jest.mocked(createRecurringIncome).mockRejectedValueOnce(networkFailure());
    await render(<IncomeSheetNew />);
    await fill({ day: '18' });
    await press('Guardar ingreso recurrente');
    await press('Guardar igual');
    await settle();
    await failureWindow();

    await retry();
    await settle();

    expect(screen.getByLabelText('Hoy es el día de este ingreso')).toBeOnTheScreen();
    expect(createRecurringIncome).toHaveBeenCalledTimes(1);

    await press('Guardar igual');
    await settle();
    const [first, second] = jest.mocked(createRecurringIncome).mock.calls;
    expect(second).toEqual(first);
  });

  it.each(REMOVALS)(
    'CA-RF06-238 reintentar el borrado de $name no vuelve a preguntar',
    async (action) => {
      action.write().mockRejectedValueOnce(networkFailure());
      await run(action);
      await failureWindow();

      await retry();
      await settle();

      const calls = action.write().mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[1]).toEqual(calls[0]);
      expect(screen.queryByText(action.question, VIEW_ALL)).toBeNull();
      await expectToast(action.toast);
      expectNoWindow();
    },
  );

  it('CA-RF06-238 si al reintentar ya no existe (404), cuenta como eliminado', async () => {
    const action = named(REMOVALS, 'la categoría');
    jest
      .mocked(deleteCategory)
      .mockRejectedValueOnce(networkFailure())
      .mockRejectedValueOnce(new client.ApiError(404, 'No encontrada'));
    await run(action);
    await failureWindow();

    await retry();
    await settle();

    await expectToast('Categoría eliminada');
    expectNoWindow();
  });

  it.each([
    ['una creación', named(CREATES, 'la tarjeta nueva'), createCard],
    ['un borrado', named(REMOVALS, 'la tarjeta'), deleteCard],
  ])(
    'CA-RF06-239 dos toques en «Reintentar» en %s envían una sola vez y se espera',
    async (_case, action, write) => {
      const slow = pending<never>();
      const mock = write as unknown as jest.Mock;
      mock.mockRejectedValueOnce(networkFailure()).mockReturnValue(slow.promise);
      await run(action);
      await failureWindow();
      const again = retryButton();

      await fireEvent.press(again);
      await fireEvent.press(again);

      expect(mock).toHaveBeenCalledTimes(2);
      expect(indicators()).toBeGreaterThan(0);
      screen
        .queryAllByRole('button', { name: 'Reintentar', ...VIEW_ALL })
        .forEach((b) => expect(b).toBeDisabled());
      if (openModals().length > 0) await gestureBack();
      expect(handlers.onClose).not.toHaveBeenCalled();
      expect(indicators()).toBeGreaterThan(0);

      await act(async () => slow.rejectPromise(networkFailure()));
      expect((await failureWindow()).getByRole('button', { name: 'Reintentar' })).toBeEnabled();
    },
  );

  it('CA-RF06-244 en el interruptor, un 500 al preparar ofrece «Reintentar» y repite todo', async () => {
    jest.mocked(generateRecurringIncomes).mockRejectedValueOnce(serverFailure());
    await run(TOGGLE);

    const view = await failureWindow();
    expect(view.getByText('No pudimos actualizar tus ingresos recurrentes')).toBeOnTheScreen();
    expect(view.getByText('Inténtalo de nuevo en unos minutos.')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    expect(updateRecurringIncome).not.toHaveBeenCalled();

    await retry();
    await settle();

    const keys = jest.mocked(generateRecurringIncomes).mock.calls.map(([key]) => key);
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
    expect(updateRecurringIncome).toHaveBeenCalledTimes(1);
    await expectToast('Ingreso recurrente guardado');
  });

  it('CA-RF06-244 en la hoja, un 500 al preparar trae «Entendido» y «Guardar» repite todo', async () => {
    jest.mocked(generateRecurringIncomes).mockRejectedValueOnce(serverFailure());
    await run(named(EDITS, 'el ingreso recurrente'));

    await expectFailure({
      title: 'No pudimos actualizar tus ingresos recurrentes',
      action: 'Inténtalo de nuevo en unos minutos.',
    });
    expect(updateRecurringIncome).not.toHaveBeenCalled();

    await closeWindow();
    await press('Guardar ingreso recurrente');
    await settle();

    expect(generateRecurringIncomes).toHaveBeenCalledTimes(2);
    expect(updateRecurringIncome).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-245 si se sale mientras guarda y sale bien, ve el aviso breve igual', async () => {
    const slow = pending<never>();
    CARD.write().mockReturnValue(slow.promise);
    await run(CARD);

    await screen.rerender(<View />);
    await act(async () => slow.resolvePromise(undefined as never));

    await expectToast('Tarjeta guardada');
  });

  it('CA-RF06-245 si se sale mientras guarda y falla, la ventana solo trae «Entendido»', async () => {
    const slow = pending<never>();
    CARD.write().mockReturnValue(slow.promise);
    await run(CARD);

    await screen.rerender(<View />);
    await act(async () => slow.rejectPromise(networkFailure()));

    const view = await failureWindow();
    expect(view.getByText('No pudimos guardar')).toBeOnTheScreen();
    expect(view.getByText(NO_CONNECTION)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Entendido' })).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('CA-RF06-245 si la hoja de un pago se cierra con su fallo en cola, al salir trae solo «Entendido»', async () => {
    const card = pending<never>();
    const pay = pending<never>();
    CARD.write().mockReturnValue(card.promise);
    jest.mocked(payFixedObligation).mockReturnValue(pay.promise);
    const both = (paying: boolean) => (
      <>
        <CardSheet card={VISA} {...handlers} />
        {paying ? <ObligationSheet obligation={ENERGY} month="2026-12" {...handlers} /> : null}
      </>
    );
    await render(both(true));
    await press('Marcar como pagado');
    await fireEvent.press(screen.getByText('Registrar el pago ahora'));
    await press('Efectivo');
    await press('Guardar pago');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
    await press('Guardar tarjeta');
    await act(async () => card.rejectPromise(networkFailure()));
    await act(async () => pay.rejectPromise(networkFailure()));
    await failureWindow();

    await screen.rerender(both(false));
    await closeWindow();

    const view = await failureWindow();
    expect(view.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Entendido' }));
    expectNoWindow();
    expect(payFixedObligation).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-246 con dos fallos a la vez ve una ventana y, al cerrarla, la otra', async () => {
    const first = pending<never>();
    const second = pending<never>();
    jest
      .mocked(updateRecurringIncome)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    await run(TOGGLE);
    await fireEvent(
      screen.getByRole('switch', { name: 'Arriendo de local' }),
      'valueChange',
      false,
    );
    await settle();

    await act(async () => {
      first.rejectPromise(serverFailure());
      second.rejectPromise(serverFailure());
    });

    await failureWindow();
    expect(screen.getAllByTestId(WINDOW)).toHaveLength(1);
    await closeWindow();
    expect(screen.getAllByTestId(WINDOW)).toHaveLength(1);
    await closeWindow();
    expectNoWindow();
  });
});

function IncomeSheetNew() {
  const { IncomeSheet } = require('@/components/recurring-incomes/income-sheet');
  return <IncomeSheet income={null} {...handlers} />;
}
