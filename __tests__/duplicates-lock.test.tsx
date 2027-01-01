import {
  createCard,
  deleteCard,
  deleteCardPayment,
  deleteFixedCharge,
  listCardPayments,
  listCards,
  listFixedCharges,
  updateCard,
  updateFixedCharge,
} from '@/lib/api/cards';
import {
  deleteCategory,
  listCategories,
  createCategory,
  renameCategory,
} from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { deleteDebtPayment, deleteLoan } from '@/lib/api/debts';
import {
  createGoal,
  deleteGoal,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  saveActualSavings,
} from '@/lib/api/savings';
import { deleteTransaction, listTransactions, updateTransaction } from '@/lib/api/transactions';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { BackHandler, Dimensions, Platform } from 'react-native';
import { DeleteAccountDialog } from '@/components/profile/delete-account-dialog';
import * as budget from './helpers/budget';
import * as card from './helpers/card-detail';
import { button, gestureBack, NETWORK, pending, theSheet } from './helpers/cards';
import { AMEX, createServerOfCharges, NETFLIX, SPOTIFY, VISA_ID } from './helpers/cards-data';
import * as categories from './helpers/categories';
import { FORMS, prepareClock, settle, type Form } from './helpers/duplicates';
import * as loans from './helpers/loans';
import * as recurring from './helpers/recurring';
import { INCOMES } from './helpers/recurring-data';
import { resetRouter, router, setRouteParams } from './helpers/router-mock';
import { backdrop, hasBackdrop, openModals } from './helpers/sheets';
import { storedFor } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Mientras se guarda o se elimina no se puede salir ni cambiar nada (criteria/16-duplicados-formularios.md,
// CA-RF06-160 a 163, issue #148). El backend se simula en el borde de los adaptadores.
jest.mock('expo-router', () => {
  const mock = require('./helpers/budget-router').budgetRouterMock();
  const { router } = require('./helpers/router-mock');
  return { ...mock, router, useRouter: () => ({ ...router, canGoBack: () => true }) };
});
jest.mock('@/lib/api/auth');
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/recurring-incomes');
jest.mock('@/lib/api/savings');
jest.mock('@/lib/api/transactions');
jest.mock('@/lib/api/users');
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn() } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
// El botón atrás de Android: el último que se suscribió responde primero, como en React Native
jest.mock('react-native/Libraries/Utilities/BackHandler', () => {
  const listeners: (() => unknown)[] = [];
  return {
    __esModule: true,
    default: {
      exitApp: jest.fn(),
      addEventListener: (_: string, listener: () => unknown) => {
        listeners.push(listener);
        return {
          remove: () => {
            const i = listeners.indexOf(listener);
            if (i >= 0) listeners.splice(i, 1);
          },
        };
      },
      /** `true` si alguien atendió el «atrás»: la app no sale de la pantalla. */
      pressBack: () =>
        listeners.reduceRight((done, listener) => done || Boolean(listener()), false),
    },
  };
});

const asMock = (fn: unknown) => fn as jest.Mock;
const hang = () => new Promise<never>(() => undefined);
function screenOf(path: () => { default: () => ReactNode }) {
  return function load() {
    const Screen = path().default;
    return <Screen />;
  };
}
const press = async (name: string | RegExp) => {
  await fireEvent.press(await screen.findByRole('button', { name }));
  await settle();
};

type Sheet = {
  name: string;
  today: Date;
  prepare: () => void;
  screen: () => ReactNode;
  /** Hasta dejar el formulario listo para guardar, o el diálogo a la vista. */
  open: () => Promise<unknown>;
  mock: () => jest.Mock;
  /** El botón que envía. */
  send: () => Parameters<typeof fireEvent.press>[0];
  /** Dónde está el formulario, si no es una ventana modal ni una pantalla entera. */
  scope?: () => ReturnType<typeof within>;
};

const SEPTEMBER = new Date(2026, 8, 17, 12);
const NOVEMBER = new Date(2026, 10, 19, 12);
const DECEMBER = new Date(2026, 11, 16, 12);

const fromForm = (form: Form): Sheet => ({
  name: form.name,
  today: form.today,
  prepare: form.prepare,
  screen: form.screen,
  open: async () => {
    await form.open();
    await form.fill();
  },
  mock: form.post,
  send: form.saveButton,
});

// --- Las demás hojas que guardan ---

const serveCards = () => {
  jest.mocked(listCards).mockReset().mockResolvedValue([AMEX]);
};
const serveDetail = () => {
  setRouteParams({ id: VISA_ID, name: 'Visa Bancolombia' });
  card.serveDetail();
};
const openEditCard = async () => {
  await card.waitLoad();
  await press('Editar tarjeta');
  await screen.findByText('Guardar tarjeta');
};
const serveCharges = () => {
  setRouteParams({ id: VISA_ID, name: 'Visa Bancolombia' });
  const server = createServerOfCharges([NETFLIX, SPOTIFY]);
  jest
    .mocked(listFixedCharges)
    .mockReset()
    .mockImplementation(async () => server.listMock());
};
const openEditCharge = async () => {
  await press('Netflix, $ 45.000 al mes');
  await screen.findByText('Editar cargo fijo');
};
const openObligation = async () => {
  await press(/^Energía, /);
  await screen.findByText('Gasto fijo');
};
const openPay = async (way: string) => {
  await openObligation();
  await budget.pressInSheet('Marcar como pagado');
  await screen.findByText('¿Cómo lo pagaste?');
  await budget.pressInSheet(way);
};
const serveSavings = (goal: Awaited<ReturnType<typeof getMonthGoal>>) => () => {
  jest.mocked(getMonthGoal).mockReset().mockResolvedValue(goal);
  jest.mocked(getSavingsProgress).mockReset().mockImplementation(hang);
  const months = goal
    ? [{ period: goal.period, actualSavings: goal.actualSavings, cumulative: goal.actualSavings }]
    : [];
  jest
    .mocked(getCumulativeSavings)
    .mockReset()
    .mockResolvedValue({ total: goal?.actualSavings ?? 0, months });
};
const GOAL = {
  id: 'meta-1',
  period: '2026-09',
  goalType: 'FIXED_AMOUNT',
  targetValue: 500000,
  actualSavings: 0,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-01T10:00:00.000Z',
} as NonNullable<Awaited<ReturnType<typeof getMonthGoal>>>;
const savingsScreen = screenOf(() => require('@/app/savings-goal'));
const serveCategories = () => {
  categories.resetAdapter();
  categories.createServer();
};
const categoriesScreen = screenOf(() => require('@/app/categories'));
const openEditCategory = async () => {
  await categories.loaded();
  await categories.openEdit();
};
const FOOD = {
  id: 'c-food',
  name: 'Alimentación',
  type: 'EXPENSE' as const,
  isDefault: true,
  systemKey: 'FOOD' as const,
  icon: 'TAG' as const,
  entries: 1,
  usageCount: 0,
};
const LUNCH = {
  id: 't-a',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-09-17',
  categoryId: 'c-food',
  category: FOOD,
  paymentMethod: 'DEBIT',
  description: 'Almuerzo',
  flowType: 'REGULAR',
  createdAt: '2026-09-17T15:00:00.000Z',
} as Awaited<ReturnType<typeof listTransactions>>['items'][number];
const serveTransactions = () => {
  jest
    .mocked(listTransactions)
    .mockReset()
    .mockResolvedValue({ items: [LUNCH], nextCursor: null });
  jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
};
const transactionsScreen = screenOf(() => require('@/app/transactions'));
const openEditTransaction = async () => {
  await fireEvent.press(await screen.findByText('Almuerzo'));
  await screen.findByText('Editar movimiento');
};
const serveRecurring = () => recurring.resetApi();
const openEditRecurring = async () => {
  await press(/^Salario, /);
  await screen.findByText('Ingreso recurrente');
};
const recurringScreen = screenOf(() => require('@/app/recurring-incomes'));
const budgetScreen = screenOf(() => require('@/app/budget'));
const limitsScreen = screenOf(() => require('@/app/budget-limits'));
const serveLimits = () => {
  budget.resetApi();
  setRouteParams({ month: '2026-12' });
};
const openLimit = async () => {
  await fireEvent.press(await screen.findByText('Alimentación'));
  await screen.findByText('Límite de Alimentación');
};

const OTHER_SHEETS: Sheet[] = [
  {
    name: 'Tarjeta nueva',
    today: NOVEMBER,
    prepare: serveCards,
    screen: screenOf(() => require('@/app/cards')),
    open: async () => {
      await press('+ Agregar tarjeta');
      await screen.findByText('Nueva tarjeta');
      await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
      await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '29,21');
    },
    mock: () => asMock(createCard),
    send: () => button('Guardar tarjeta'),
  },
  {
    name: 'Tarjeta al editar',
    today: NOVEMBER,
    prepare: serveDetail,
    screen: screenOf(() => require('@/app/cards/[id]')),
    open: async () => {
      await openEditCard();
      await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
    },
    mock: () => asMock(updateCard),
    send: () => button('Guardar tarjeta'),
  },
  {
    name: 'Cargo fijo al editar',
    today: NOVEMBER,
    prepare: serveCharges,
    screen: screenOf(() => require('@/app/cards/[id]/charges')),
    open: async () => {
      await openEditCharge();
      await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '4990000');
    },
    mock: () => asMock(updateFixedCharge),
    send: () => button('Guardar cargo fijo'),
  },
  {
    name: 'Gasto fijo al editar',
    today: DECEMBER,
    prepare: budget.resetApi,
    screen: budgetScreen,
    open: async () => {
      await openObligation();
      await budget.writeAmount('130000');
    },
    mock: () => asMock(budget.api.update),
    send: () => budget.sheetButton('Guardar'),
  },
  {
    name: 'Pago de gasto fijo ya anotado',
    today: DECEMBER,
    prepare: budget.resetApi,
    screen: budgetScreen,
    open: async () => {
      await openPay('Ya lo anoté en Movimientos');
      await fireEvent.press(await screen.findByText('Recibo de luz'));
    },
    mock: () => asMock(budget.api.pay),
    send: () => budget.sheetButton('Guardar pago'),
  },
  {
    name: 'Pago de gasto fijo con tarjeta',
    today: DECEMBER,
    prepare: budget.resetApi,
    screen: budgetScreen,
    open: async () => {
      await openPay('Lo pagué con tarjeta de crédito');
      await fireEvent.press(await theSheet().findByText('Visa'));
      await fireEvent.press(await screen.findByText('Internet anual'));
    },
    mock: () => asMock(budget.api.pay),
    send: () => budget.sheetButton('Guardar pago'),
  },
  {
    name: 'Ingreso recurrente al editar',
    today: new Date(2026, 11, 18, 12),
    prepare: serveRecurring,
    screen: recurringScreen,
    open: async () => {
      recurring.api.list.mockResolvedValue(INCOMES);
      await openEditRecurring();
      await fireEvent.changeText(theSheet().getByPlaceholderText('Ej: Salario'), 'Sueldo');
    },
    mock: () => asMock(recurring.api.update),
    send: () => recurring.save(),
  },
  {
    name: 'Ahorro del mes',
    today: SEPTEMBER,
    prepare: serveSavings({ ...GOAL, period: '2026-08' }),
    screen: savingsScreen,
    open: async () => {
      await press('Anotar el ahorro de agosto 2026');
      await fireEvent.changeText(theSheet().getByLabelText('Monto en pesos'), '32000000');
    },
    mock: () => asMock(saveActualSavings),
    send: () => budget.sheetButton('Guardar ahorro'),
  },
  {
    name: 'Meta de ahorro',
    today: SEPTEMBER,
    prepare: serveSavings(null),
    screen: savingsScreen,
    open: async () => {
      await screen.findByRole('button', { name: 'Guardar meta' });
      await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '150000000');
    },
    mock: () => asMock(createGoal),
    send: () => button('Guardar meta'),
  },
  {
    name: 'Categoría nueva',
    today: SEPTEMBER,
    prepare: serveCategories,
    screen: categoriesScreen,
    open: async () => {
      await categories.loaded();
      await press('+ Nueva categoría de egreso');
      await screen.findByText('Nueva categoría');
      await fireEvent.changeText(categories.fieldName(), 'Plantas');
    },
    mock: () => asMock(createCategory),
    send: () => button('Guardar'),
  },
  {
    name: 'Categoría al editar',
    today: SEPTEMBER,
    prepare: serveCategories,
    screen: categoriesScreen,
    open: async () => {
      await openEditCategory();
      await categories.write('Animales');
    },
    mock: () => asMock(renameCategory),
    send: () => button('Guardar'),
  },
  {
    name: 'Límite de presupuesto',
    today: DECEMBER,
    prepare: serveLimits,
    screen: limitsScreen,
    open: async () => {
      await openLimit();
      await budget.writeAmount('700000');
    },
    mock: () => asMock(budget.api.putBudget),
    send: () => budget.sheetButton('Guardar'),
  },
  {
    name: 'Edición de movimiento',
    today: SEPTEMBER,
    prepare: serveTransactions,
    screen: transactionsScreen,
    open: async () => {
      await openEditTransaction();
      await fireEvent.changeText(screen.getByLabelText(/^(Valor|Monto en pesos)$/), '5000000');
    },
    mock: () => asMock(updateTransaction),
    send: () => screen.getByRole('button', { name: 'Guardar cambios' }),
    // No es una ventana modal: la lista sigue montada debajo
    scope: () => formOf('Editar movimiento', /^(Valor|Monto en pesos)$/),
  },
];

const SHEETS = [...FORMS.map(fromForm), ...OTHER_SHEETS];

// --- Los diálogos de confirmar eliminar ---

/** El botón del diálogo que no es el de volver atrás. */
const confirmButton = () =>
  theSheet()
    .getAllByRole('button')
    .filter((b) => !/^(Cancelar|Volver)$/.test(b.props.accessibilityLabel ?? textOf(b)))
    .at(-1)!;

const dialog = (
  name: string,
  today: Date,
  prepare: () => void,
  view: () => ReactNode,
  open: () => Promise<unknown>,
  mock: () => jest.Mock,
): Sheet => ({ name, today, prepare, screen: view, open, mock, send: confirmButton });

const serveLoanDetail = () => {
  setRouteParams({ id: loans.DAD.id, name: loans.DAD.creditor });
  loans.listMock().mockReset().mockResolvedValue([loans.DAD]);
  loans.servePayments();
};
const loanDetail = screenOf(() => require('@/app/loans/[id]'));

const DIALOGS: Sheet[] = [
  dialog(
    'Eliminar tarjeta',
    NOVEMBER,
    serveDetail,
    screenOf(() => require('@/app/cards/[id]')),
    async () => {
      await openEditCard();
      await press('Eliminar tarjeta');
    },
    () => asMock(deleteCard),
  ),
  dialog(
    'Eliminar pago de tarjeta',
    NOVEMBER,
    () => {
      serveDetail();
      jest.mocked(listCardPayments).mockResolvedValue([card.PAYMENT_3]);
    },
    screenOf(() => require('@/app/cards/[id]')),
    () => press('Eliminar el pago de $ 100.000, 15 de noviembre de 2026'),
    () => asMock(deleteCardPayment),
  ),
  dialog(
    'Eliminar cargo fijo',
    NOVEMBER,
    serveCharges,
    screenOf(() => require('@/app/cards/[id]/charges')),
    async () => {
      await openEditCharge();
      await press('Eliminar cargo fijo');
    },
    () => asMock(deleteFixedCharge),
  ),
  dialog(
    'Eliminar préstamo',
    new Date(2026, 10, 28, 12),
    serveLoanDetail,
    loanDetail,
    () => press('Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026'),
    () => asMock(deleteLoan),
  ),
  dialog(
    'Eliminar abono',
    new Date(2026, 10, 28, 12),
    serveLoanDetail,
    loanDetail,
    () => press('Eliminar el abono de $ 100.000, 15 de noviembre de 2026'),
    () => asMock(deleteDebtPayment),
  ),
  dialog(
    'Quitar gasto fijo',
    DECEMBER,
    budget.resetApi,
    budgetScreen,
    async () => {
      await openObligation();
      await fireEvent.press(budget.sheetButton('Quitar de este mes'));
      await screen.findByText('¿Quitar este gasto fijo?');
    },
    () => asMock(budget.api.remove),
  ),
  dialog(
    'Quitar límite',
    DECEMBER,
    serveLimits,
    limitsScreen,
    async () => {
      await openLimit();
      await fireEvent.press(budget.sheetButton('Quitar límite'));
      await screen.findByText('¿Quitar este límite?');
    },
    () => asMock(budget.api.deleteBudget),
  ),
  dialog(
    'Eliminar ingreso recurrente',
    new Date(2026, 11, 18, 12),
    serveRecurring,
    recurringScreen,
    async () => {
      await openEditRecurring();
      await fireEvent.press(budget.sheetButton('Eliminar ingreso recurrente'));
      await screen.findByText('¿Eliminar este ingreso recurrente?');
    },
    () => asMock(recurring.api.remove),
  ),
  dialog(
    'Eliminar categoría',
    SEPTEMBER,
    serveCategories,
    categoriesScreen,
    async () => {
      await openEditCategory();
      await press('Eliminar categoría');
    },
    () => asMock(deleteCategory),
  ),
  dialog(
    'Eliminar movimiento',
    SEPTEMBER,
    serveTransactions,
    transactionsScreen,
    async () => {
      await openEditTransaction();
      await press('Eliminar movimiento');
    },
    () => asMock(deleteTransaction),
  ),
  dialog(
    'Borrar lo anotado',
    SEPTEMBER,
    serveSavings({ ...GOAL, period: '2026-08', actualSavings: 250000 }),
    savingsScreen,
    async () => {
      await press('Cambiar el ahorro de agosto 2026');
      await fireEvent.press(budget.sheetButton('Borrar lo anotado'));
    },
    () => asMock(saveActualSavings),
  ),
  dialog(
    'Quitar meta',
    SEPTEMBER,
    serveSavings(GOAL),
    savingsScreen,
    () => press('Quitar meta'),
    () => asMock(deleteGoal),
  ),
];

// --- Lo que se mira ---

type Element = ReturnType<typeof screen.getByRole>;
const textOf = (node: any): string =>
  typeof node === 'string' ? node : (node?.children ?? []).map(textOf).join('');
const EXIT = /^(✕|Cerrar|Volver|Cancelar|Atrás)$/;
const nameOf = (node: Element) =>
  String(node.props.accessibilityLabel ?? node.props.placeholder ?? textOf(node));

/** El bloque que contiene el título y ese campo. */
function formOf(title: string, field: RegExp) {
  let node = screen.getByText(title).parent!;
  while (!within(node).queryAllByLabelText(field).length) node = node.parent!;
  return within(node);
}

/** Todo lo que se puede tocar o escribir en el formulario (la hoja de encima, o la pantalla si es entera). */
function controls(scope?: Sheet['scope']): Element[] {
  const top = openModals().at(-1);
  const part = scope?.();
  const root = top ? theSheet() : (part ?? screen);
  const pressable = (['button', 'switch', 'radio', 'checkbox', 'link', 'tab'] as const).flatMap(
    (role) => root.queryAllByRole(role),
  );
  const inputs = part
    ? root.queryAllByDisplayValue(/.*/)
    : (top ?? screen.container).queryAll((node) => node.type === 'TextInput');
  return [...pressable, ...(inputs as Element[])].filter(
    (node) => node.props.testID !== 'sheet-backdrop',
  );
}
function isDisabled(node: Element) {
  try {
    expect(node).toBeDisabled();
    return true;
  } catch {
    return false;
  }
}
/** Los nombres de los que siguen habilitados. */
const enabled = (which: (name: string) => boolean, scope?: Sheet['scope']) =>
  controls(scope)
    .filter((node) => which(nameOf(node)) && !isDisabled(node))
    .map(nameOf);

/** El botón que contiene ese texto (o él mismo). */
function buttonOf(node: any): Element {
  let found = node;
  while (found.props.accessibilityRole !== 'button' && found.props.role !== 'button') {
    found = found.parent;
  }
  return found;
}
/** Los que estaban antes de tocar y ya no están a la vista. */
const missing = (names: string[], scope?: Sheet['scope']) => {
  const now = controls(scope).map(nameOf);
  return names.filter((name) => !now.includes(name));
};

/** Abre, toca el botón que envía y deja la respuesta sin llegar. */
async function sending(sheet: Sheet, { twice = false, beforeSend = () => {} } = {}) {
  resetRouter();
  prepareClock({ today: sheet.today } as Form);
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('sin red'));
  sheet.mock().mockReset();
  sheet.prepare();
  await render(<>{sheet.screen()}</>);
  await settle();
  await sheet.open();
  await settle();
  const response = pending<never>();
  const mock = sheet.mock().mockReturnValueOnce(response.promise);
  const target = sheet.send();
  const send = buttonOf(target);
  // El nombre del botón de envío puede cambiar al mostrar el indicador: se mira aparte
  const sendName = nameOf(send);
  const before = controls(sheet.scope)
    .map(nameOf)
    .filter((name) => name !== sendName);
  beforeSend();
  await fireEvent.press(target);
  if (twice) await fireEvent.press(target);
  await settle();
  return { response, mock, send, before };
}

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const all = [...SHEETS, ...DIALOGS].map((sheet) => [sheet.name, sheet] as const);

describe('Mientras se guarda o se elimina', () => {
  it.each(all)(
    'CA-RF06-160 (%s) dos toques envían una sola solicitud, con un indicador en el botón',
    async (_name, sheet) => {
      const { mock, send } = await sending(sheet, { twice: true });

      expect(mock).toHaveBeenCalledTimes(1);
      expect(send).toBeOnTheScreen();
      expect(send.queryAll((node) => node.type === 'ActivityIndicator')).not.toHaveLength(0);
    },
  );

  it.each(all)(
    'CA-RF06-161 (%s) no se puede salir: botones deshabilitados, ni atrás ni tocar fuera',
    async (_name, sheet) => {
      jest.replaceProperty(Platform, 'OS', 'android');
      const { before } = await sending(sheet);
      const open = openModals().length;
      const exits = before.filter((name) => EXIT.test(name));

      expect(exits).not.toHaveLength(0);
      expect(missing(exits, sheet.scope)).toEqual([]);
      expect(enabled((name) => EXIT.test(name), sheet.scope)).toEqual([]);
      if (open > 0) {
        if (hasBackdrop()) await fireEvent.press(backdrop());
        await gestureBack();
        await settle();
        expect(openModals()).toHaveLength(open);
      } else {
        const handled = (BackHandler as unknown as { pressBack: () => boolean }).pressBack();
        for (const exit of controls(sheet.scope).filter((node) => EXIT.test(nameOf(node)))) {
          await fireEvent.press(exit);
        }
        await settle();
        expect(router.back).not.toHaveBeenCalled();
        expect(router.replace).not.toHaveBeenCalled();
        expect(handled).toBe(true);
      }
    },
  );

  it.each(all)(
    'CA-RF06-162 (%s) no se puede cambiar nada: campos, opciones y demás acciones deshabilitados',
    async (_name, sheet) => {
      const { send, before } = await sending(sheet);

      const others = before.filter((name) => !EXIT.test(name));
      expect(missing(others, sheet.scope)).toEqual([]);
      expect(send).toBeOnTheScreen();
      expect(send).toBeDisabled();
      expect(enabled((name) => !EXIT.test(name), sheet.scope)).toEqual([]);
    },
  );
});

// El diálogo de eliminar la cuenta recibe «eliminando» de la pantalla: sus botones ya los prueba
// delete-account-dialog.test.tsx
it('CA-RF06-161 (Eliminar cuenta) mientras elimina, el atrás de Android no cierra el diálogo', async () => {
  const onCancel = jest.fn();
  await render(
    <DeleteAccountDialog deleting error={null} onCancel={onCancel} onConfirm={jest.fn()} />,
  );

  await gestureBack();

  expect(onCancel).not.toHaveBeenCalled();
});

describe('En escritorio, lo de atrás no reemplaza el panel', () => {
  const setWidth = (width: number) => {
    const metrics = { width, height: 900, scale: 1, fontScale: 1 };
    Dimensions.set({ window: metrics, screen: metrics });
  };
  beforeEach(() => setWidth(1280));
  afterEach(() => setWidth(360));

  const buttons = (name: string | RegExp) =>
    screen.getAllByRole('button', { name, includeHiddenElements: true });
  // Puede estar deshabilitado: se toca igual, como lo haría la persona
  const tap = async (name: string | RegExp) => {
    await fireEvent.press(buttons(name)[0]);
    await settle();
  };

  type Panel = Sheet & { field: string; others: (string | RegExp)[]; other: string | RegExp };
  const write = (placeholder: string, value: string) =>
    fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);
  const PANELS: Panel[] = [
    {
      name: 'Gasto fijo',
      today: DECEMBER,
      prepare: budget.resetApi,
      screen: budgetScreen,
      open: async () => {
        await press('+ Agregar gasto fijo');
        await write('Ej: Arriendo', 'Internet');
        await fireEvent.press(screen.getByText('Elegir categoría'));
        await press('Servicios');
        await write('$ 0,00', '8000000');
      },
      mock: () => asMock(budget.api.create),
      send: () => button('Guardar'),
      field: 'Internet',
      others: [/^Energía, /, '+ Agregar gasto fijo'],
      other: /^Energía, /,
    },
    {
      name: 'Ingreso recurrente',
      today: new Date(2026, 11, 18, 12),
      prepare: serveRecurring,
      screen: recurringScreen,
      open: async () => {
        await press('+ Agregar ingreso recurrente');
        await write('Ej: Salario', 'Sueldo');
        await fireEvent.press(screen.getByText('Elegir categoría'));
        await press('Salario');
        await fireEvent.press(screen.getByText('Elegir método'));
        await press('Transferencia');
        await write('$ 0,00', '350000000');
        await write('Ej: 30', '15');
      },
      mock: () => asMock(recurring.api.create),
      send: () => button('Guardar ingreso recurrente'),
      field: 'Sueldo',
      others: [/^Salario, /, '+ Agregar ingreso recurrente'],
      other: /^Salario, /,
    },
    {
      name: 'Tarjeta',
      today: NOVEMBER,
      prepare: serveCards,
      screen: screenOf(() => require('@/app/cards')),
      open: async () => {
        await press('+ Agregar tarjeta');
        await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
        await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '29,21');
      },
      mock: () => asMock(createCard),
      send: () => button('Guardar tarjeta'),
      field: 'Visa Oro',
      others: [/^Amex, /, '+ Agregar tarjeta', 'Avance en efectivo'],
      other: /^Amex, /,
    },
    {
      name: 'Categoría',
      today: SEPTEMBER,
      prepare: serveCategories,
      screen: categoriesScreen,
      open: async () => {
        await openEditCategory();
        await categories.write('Animales');
      },
      mock: () => asMock(renameCategory),
      send: () => button('Guardar'),
      field: 'Animales',
      others: ['Gimnasio, 4 movimientos', 'Nueva categoría'],
      other: 'Gimnasio, 4 movimientos',
    },
    {
      name: 'Edición de movimiento',
      today: SEPTEMBER,
      prepare: () => {
        serveTransactions();
        jest.mocked(listTransactions).mockResolvedValue({
          items: [LUNCH, { ...LUNCH, id: 't-b', description: 'Taxi', amount: 12000 }],
          nextCursor: null,
        });
      },
      screen: transactionsScreen,
      open: async () => {
        await fireEvent.press(await screen.findByText('Almuerzo'));
        await screen.findByRole('button', { name: 'Guardar cambios' });
        await fireEvent.changeText(screen.getByLabelText(/^(Valor|Monto en pesos)$/), '5000000');
      },
      mock: () => asMock(updateTransaction),
      send: () => button('Guardar cambios'),
      field: '$ 50.000,00',
      others: [],
      other: /Taxi/,
    },
  ];

  it.each(PANELS.map((panel) => [panel.name, panel] as const))(
    'CA-RF06-163 (%s) mientras se guarda el panel no cambia; tras el fallo sí se puede cambiar',
    async (name, panel) => {
      // Cada «otro elemento» existe antes de tocarlo: si no, no se estaría probando nada
      const { response, mock } = await sending(panel, {
        beforeSend: () => {
          panel.others.forEach((other) => buttons(other));
          if (name === 'Edición de movimiento') screen.getByText('Taxi');
        },
      });

      for (const other of panel.others) {
        // Mientras guarda puede haberse escondido: entonces no hay cómo tocarlo
        if (screen.queryAllByRole('button', { name: other, includeHiddenElements: true }).length) {
          await tap(other);
        }
      }
      if (name === 'Edición de movimiento') await fireEvent.press(screen.getByText('Taxi'));

      expect(screen.getByDisplayValue(storedFor(panel.field))).toBeOnTheScreen();
      expect(mock).toHaveBeenCalledTimes(1);
      const navigations = () =>
        router.back.mock.calls.length +
        router.push.mock.calls.length +
        router.replace.mock.calls.length +
        router.navigate.mock.calls.length;
      expect(navigations()).toBe(0);

      await act(async () => response.rejectPromise(new NetworkError()));
      await settle();
      await expectInWindow(NETWORK);

      if (name === 'Edición de movimiento') await fireEvent.press(screen.getByText('Taxi'));
      else await tap(panel.other);
      // En «Mis tarjetas» las filas llevan a otra pantalla: no hay otro panel que abrir
      if (name === 'Tarjeta') expect(navigations()).toBe(1);
      else
        await waitFor(() => expect(screen.queryByDisplayValue(storedFor(panel.field))).toBeNull());
    },
  );
});
