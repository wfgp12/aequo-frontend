import {
  createCard,
  createCardPayment,
  createCashAdvance,
  getCard,
  listCards,
  listFixedCharges,
  updateCard,
  updateFixedCharge,
} from '@/lib/api/cards';
import {
  getContributionSettings,
  getContributionsSummary,
  putContributionSettings,
} from '@/lib/api/contributions';
import { createDebtPayment, createLoan } from '@/lib/api/debts';
import {
  createGoal,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  saveActualSavings,
  updateGoal,
} from '@/lib/api/savings';
import { listCategories } from '@/lib/api/categories';
import { listTransactions, updateTransaction } from '@/lib/api/transactions';
import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { EMPTY_AMOUNT, eraseLast, typeKeys } from './helpers/amount';
import * as budget from './helpers/budget';
import { BUDGETS, obligation } from './helpers/budget-data';
import * as card from './helpers/card-detail';
import * as cardPayment from './helpers/card-payment';
import { monthNext, OPTION, selectCard, toDate, toSummary, wait } from './helpers/card-purchase';
import { button } from './helpers/cards';
import { AMEX, NETFLIX, VISA, VISA_ID, withDebtData } from './helpers/cards-data';
import { SETTINGS, SUMMARY } from './helpers/contributions-data';
import {
  advanceForm,
  cardPaymentForm,
  chargeForm,
  debtPaymentForm,
  loanForm,
  newObligationForm,
  payNowForm,
  recurringForm,
  settle,
  start,
  type Form,
} from './helpers/duplicates';
import * as loans from './helpers/loans';
import * as recurring from './helpers/recurring';
import { SALARY } from './helpers/recurring-data';
import { setRouteParams } from './helpers/router-mock';

// El campo de valor con centavos en cada formulario que guarda dinero (criteria/20-amount-cents.md, issue #165).
// El backend se simula en el borde de los adaptadores. El registro por pasos y en escritorio está en
// amount-comma.test.tsx, y la edición de compras y avances en card-purchases-edit.test.tsx.
jest.mock('expo-router', () => {
  const mock = require('./helpers/budget-router').budgetRouterMock();
  const { router } = require('./helpers/router-mock');
  return { ...mock, router, useRouter: () => ({ ...router, canGoBack: () => true }) };
});
jest.mock('@/lib/api/auth');
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/contributions');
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

afterEach(() => jest.useRealTimers());

// --- Ayudas ---

type View = Pick<Form, 'today' | 'prepare' | 'screen' | 'open'>;
const show = (view: View) => start(view as Form);

const screenOf = (path: () => { default: () => ReactNode }) =>
  function load() {
    const Screen = path().default;
    return <Screen />;
  };

const tap = async (target: Parameters<typeof fireEvent.press>[0]) => {
  await fireEvent.press(target);
  await settle();
};
const press = async (name: string | RegExp) => tap(await screen.findByRole('button', { name }));

type Field = () => ReturnType<typeof screen.getByLabelText>;
const type = (field: Field, text: string) => fireEvent.changeText(field(), text);
const pesos: Field = () => screen.getByLabelText('Monto en pesos');
const limit: Field = () => screen.getByLabelText('Cupo (opcional)');
const base: Field = () => screen.getByLabelText('Base de cotización mensual');
const SEPTEMBER = new Date(2026, 8, 17, 12);
const NOVEMBER = new Date(2026, 10, 19, 12);
const DECEMBER = new Date(2026, 11, 16, 12);

// --- Cada formulario ---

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

const movement = (amount: number): View => ({
  today: SEPTEMBER,
  prepare: () => {
    jest
      .mocked(listTransactions)
      .mockReset()
      .mockResolvedValue({
        items: [
          {
            id: 't-a',
            type: 'EXPENSE',
            amount,
            date: '2026-09-17',
            categoryId: 'c-food',
            category: FOOD,
            paymentMethod: 'DEBIT',
            description: 'Almuerzo',
            flowType: 'REGULAR',
            createdAt: '2026-09-17T15:00:00.000Z',
          },
        ] as Awaited<ReturnType<typeof listTransactions>>['items'],
        nextCursor: null,
      });
    jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
    jest.mocked(updateTransaction).mockReset();
  },
  screen: screenOf(() => require('@/app/transactions')),
  open: async () => {
    await tap(await screen.findByText('Almuerzo'));
    await screen.findByText('Editar movimiento');
  },
});

const newCard: View = {
  today: NOVEMBER,
  prepare: () => {
    jest.mocked(listCards).mockReset().mockResolvedValue([AMEX]);
    jest.mocked(createCard).mockReset();
  },
  screen: screenOf(() => require('@/app/cards')),
  open: async () => {
    await press('+ Agregar tarjeta');
    await screen.findByText('Nueva tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '29,21');
  },
};

const editCard = (creditLimit: number): View => ({
  today: NOVEMBER,
  prepare: () => {
    setRouteParams({ id: VISA_ID, name: 'Visa Bancolombia' });
    card.serveDetail();
    jest.mocked(getCard).mockResolvedValue(withDebtData(VISA, { creditLimit }));
    jest.mocked(updateCard).mockReset();
  },
  screen: screenOf(() => require('@/app/cards/[id]')),
  open: async () => {
    await card.waitLoad();
    await press('Editar tarjeta');
    await screen.findByText('Guardar tarjeta');
  },
});

const editCharge = (value: number): View => ({
  today: NOVEMBER,
  prepare: () => {
    setRouteParams({ id: VISA_ID, name: 'Visa Bancolombia' });
    jest
      .mocked(listFixedCharges)
      .mockReset()
      .mockResolvedValue([{ ...NETFLIX, value }]);
    jest.mocked(updateFixedCharge).mockReset();
  },
  screen: screenOf(() => require('@/app/cards/[id]/charges')),
  open: async () => {
    await press(/^Netflix, /);
    await screen.findByText('Editar cargo fijo');
  },
});

const budgetLimit = (amount: number): View => ({
  today: DECEMBER,
  prepare: () => {
    budget.resetApi();
    budget.api.budgets.mockResolvedValue([{ ...BUDGETS[0], amount }, BUDGETS[1]]);
    setRouteParams({ month: '2026-12' });
  },
  screen: screenOf(() => require('@/app/budget-limits')),
  open: async () => {
    await tap(await screen.findByText('Alimentación'));
    await screen.findByText('Límite de Alimentación');
  },
});

const editObligation = (budgetedAmount: number): View => ({
  today: DECEMBER,
  prepare: () => {
    budget.resetApi();
    budget.api.obligations.mockResolvedValue([obligation({ budgetedAmount })]);
  },
  screen: screenOf(() => require('@/app/budget')),
  open: async () => {
    await press(/^Energía, /);
    await screen.findByText('Gasto fijo');
  },
});

const payObligation = (budgetedAmount: number): View => ({
  ...editObligation(budgetedAmount),
  open: async () => {
    await press(/^Energía, /);
    await screen.findByText('Gasto fijo');
    await budget.pressInSheet('Marcar como pagado');
    await screen.findByText('¿Cómo lo pagaste?');
    await budget.pressInSheet('Registrar el pago ahora');
    await settle();
  },
});

const editRecurring = (amount: number): View => ({
  today: new Date(2026, 11, 18, 12),
  prepare: () => {
    recurring.resetApi();
    recurring.api.list.mockResolvedValue([{ ...SALARY, amount }]);
  },
  screen: screenOf(() => require('@/app/recurring-incomes')),
  open: async () => {
    await press(/^Salario, /);
    await screen.findByText('Ingreso recurrente');
  },
});

const contributions = (contributionBase: number): View => ({
  today: DECEMBER,
  prepare: () => {
    jest
      .mocked(getContributionSettings)
      .mockReset()
      .mockResolvedValue({ ...SETTINGS, contributionBase });
    jest.mocked(putContributionSettings).mockReset().mockResolvedValue(SETTINGS);
    jest.mocked(getContributionsSummary).mockReset().mockResolvedValue(SUMMARY);
  },
  screen: screenOf(() => require('@/app/contributions')),
  open: async () => void (await screen.findByRole('button', { name: 'Guardar configuración' })),
});

type Goal = NonNullable<Awaited<ReturnType<typeof getMonthGoal>>>;
const goalOf = (changes: Partial<Goal>) =>
  ({
    id: 'meta-1',
    period: '2026-09',
    goalType: 'FIXED_AMOUNT',
    targetValue: 500000,
    actualSavings: 0,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    ...changes,
  }) as Goal;

function serveSavings(goal: Goal | null) {
  jest.mocked(getMonthGoal).mockReset().mockResolvedValue(goal);
  jest
    .mocked(getSavingsProgress)
    .mockReset()
    .mockImplementation(() => new Promise<never>(() => undefined));
  jest
    .mocked(getCumulativeSavings)
    .mockReset()
    .mockResolvedValue({
      total: goal?.actualSavings ?? 0,
      months: goal
        ? [
            {
              period: goal.period,
              actualSavings: goal.actualSavings,
              cumulative: goal.actualSavings,
            },
          ]
        : [],
    });
  jest.mocked(createGoal).mockReset();
  jest.mocked(updateGoal).mockReset();
  jest.mocked(saveActualSavings).mockReset();
}
const savingsScreen = screenOf(() => require('@/app/savings-goal'));

const goalByAmount = (goal: Goal | null): View => ({
  today: SEPTEMBER,
  prepare: () => serveSavings(goal),
  screen: savingsScreen,
  open: async () => void (await screen.findByRole('button', { name: 'Guardar meta' })),
});

/** El ahorro de agosto, sin anotar (abre con «Anotar») o anotado (con «Cambiar»). */
const actualSavings = (saved: number): View => ({
  today: SEPTEMBER,
  prepare: () => serveSavings(goalOf({ period: '2026-08', actualSavings: saved })),
  screen: savingsScreen,
  open: async () => {
    await press(/^(Anotar|Cambiar) el ahorro de agosto 2026$/);
    await screen.findByRole('button', { name: 'Guardar ahorro' });
  },
});
const actualField: Field = () => budget.amountField();

// --- CA-RF06-182: se envía exactamente lo que se ve ---

/** El préstamo, con lo tecleado en el valor y, si se da, en el interés en pesos. */
async function saveLoan(amount: string, interest?: string) {
  await show(loanForm);
  await type(loans.fieldValue, amount);
  await loans.advance();
  await screen.findByText('¿Quién te prestó?');
  await loans.newLender('Juan');
  await screen.findByText('¿Tiene interés?');
  if (interest) {
    await fireEvent.press(button('Valor fijo'));
    await type(loans.fieldValue, interest);
  }
  await loans.aTheDate();
  await loans.aTheNote();
  await tap(loanForm.saveButton());
}

/** Abre el formulario, hace lo que dice `fill`, guarda y devuelve el adaptador llamado. */
async function send(form: Form, fill: () => Promise<unknown>) {
  await show(form);
  await fill();
  await settle();
  await tap(form.saveButton());
  return form.post();
}

const SENDS: [string, object | number, () => Promise<jest.Mock>][] = [
  [
    'el préstamo',
    { amount: 1500.75 },
    async () => {
      await saveLoan('150075');
      return jest.mocked(createLoan) as jest.Mock;
    },
  ],
  [
    'el préstamo con interés en pesos',
    { amount: 45000, interestValue: 0.29 },
    async () => {
      await saveLoan('4500000', '29');
      return jest.mocked(createLoan) as jest.Mock;
    },
  ],
  [
    'el avance en efectivo',
    { value: 1500.75 },
    async () => {
      await show(advanceForm);
      await type(pesos, '150075');
      await fireEvent.press(screen.getByText('Siguiente'));
      await screen.findByRole('button', { name: '+ Agregar tarjeta' });
      await selectCard(OPTION.visa);
      await monthNext(1);
      await wait(400);
      await toDate();
      await toSummary();
      await tap(advanceForm.saveButton());
      return jest.mocked(createCashAdvance) as jest.Mock;
    },
  ],
  [
    'el abono',
    { amount: 1500.75 },
    () => send(debtPaymentForm, () => type(loans.fieldAmount, '150075')),
  ],
  [
    'el pago de tarjeta',
    { value: 1500.75 },
    () => send(cardPaymentForm, () => type(cardPayment.fieldValue, '150075')),
  ],
  [
    'el cargo fijo',
    { value: 1500.75 },
    () =>
      send(chargeForm, async () => {
        await fireEvent.changeText(screen.getByLabelText('Descripción'), 'Netflix');
        await type(pesos, '150075');
      }),
  ],
  [
    'el ingreso recurrente',
    { amount: 1500.75 },
    () =>
      send(recurringForm, async () => {
        await recurring.fill({ amount: '', day: '15' });
        await type(recurring.amountField, '150075');
      }),
  ],
  [
    'el gasto fijo',
    { budgetedAmount: 1500.75 },
    () =>
      send(newObligationForm, async () => {
        await fireEvent.changeText(screen.getByPlaceholderText('Ej: Arriendo'), 'Internet');
        await budget.pressInSheet('Elegir categoría');
        await press('Servicios');
        await type(budget.amountField, '150075');
      }),
  ],
  [
    'el pago de un gasto fijo',
    { expense: expect.objectContaining({ amount: 1500.75 }) },
    () =>
      send(payNowForm, async () => {
        await type(budget.amountField, '150075');
        await budget.pressInSheet('Efectivo');
      }),
  ],
  [
    'el cupo de una tarjeta nueva',
    { creditLimit: 1500.75 },
    async () => {
      await show(newCard);
      await type(limit, '150075');
      await tap(button('Guardar tarjeta'));
      return jest.mocked(createCard) as jest.Mock;
    },
  ],
  [
    'el límite de presupuesto',
    { amount: 1500.75 },
    async () => {
      await show(budgetLimit(600000));
      await type(budget.amountField, '150075');
      await tap(budget.sheetButton('Guardar'));
      return budget.api.putBudget as jest.Mock;
    },
  ],
  [
    'la base de cotización',
    { contributionBase: 1500.75 },
    async () => {
      await show(contributions(3000000));
      await type(base, '150075');
      await tap(button('Guardar configuración'));
      return jest.mocked(putContributionSettings) as jest.Mock;
    },
  ],
  [
    'el ahorro del mes',
    1500.75,
    async () => {
      await show(actualSavings(0));
      await type(actualField, '150075');
      await tap(budget.sheetButton('Guardar ahorro'));
      return jest.mocked(saveActualSavings) as jest.Mock;
    },
  ],
  [
    'la meta de ahorro por monto',
    { targetValue: 1500.75 },
    async () => {
      await show(goalByAmount(null));
      await type(pesos, '150075');
      await tap(button('Guardar meta'));
      return jest.mocked(createGoal) as jest.Mock;
    },
  ],
];

/** Uno de los argumentos de la llamada es (o contiene) lo esperado. */
const sentWith = (expected: object | number) =>
  typeof expected === 'number' ? expected : expect.objectContaining(expected);

describe('Centavos: lo que se envía', () => {
  it.each(SENDS)('CA-RF06-182 %s envía exactamente lo que se ve', async (_name, expected, run) => {
    const post = await run();

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]).toContainEqual(sentWith(expected));
  });
});

// --- CA-RF06-186 a 188: cargar para editar ---

type Edit = {
  name: string;
  view: (stored: number) => View;
  field: Field;
  save: () => Parameters<typeof fireEvent.press>[0];
  post: () => jest.Mock;
  /** El nombre del valor en lo que se envía; sin nombre, viaja como número suelto. */
  key?: string;
};

const EDITS: Edit[] = [
  {
    name: 'el movimiento',
    view: movement,
    field: () => screen.getByLabelText(/^(Valor|Monto en pesos)$/),
    save: () => button('Guardar cambios'),
    post: () => jest.mocked(updateTransaction) as jest.Mock,
    key: 'amount',
  },
  {
    name: 'el cupo de la tarjeta',
    view: editCard,
    field: limit,
    save: () => button('Guardar tarjeta'),
    post: () => jest.mocked(updateCard) as jest.Mock,
    key: 'creditLimit',
  },
  {
    name: 'el cargo fijo',
    view: editCharge,
    field: pesos,
    save: () => button('Guardar cargo fijo'),
    post: () => jest.mocked(updateFixedCharge) as jest.Mock,
    key: 'value',
  },
  {
    name: 'el límite de presupuesto',
    view: budgetLimit,
    field: () => budget.amountField(),
    save: () => budget.sheetButton('Guardar'),
    post: () => budget.api.putBudget as jest.Mock,
    key: 'amount',
  },
  {
    name: 'el gasto fijo',
    view: editObligation,
    field: () => budget.amountField(),
    save: () => budget.sheetButton('Guardar'),
    post: () => budget.api.update as jest.Mock,
    key: 'budgetedAmount',
  },
  {
    name: 'el ingreso recurrente',
    view: editRecurring,
    field: () => recurring.amountField(),
    save: () => recurring.save(),
    post: () => recurring.api.update as jest.Mock,
    key: 'amount',
  },
  {
    name: 'la base de cotización',
    view: contributions,
    field: base,
    save: () => button('Guardar configuración'),
    post: () => jest.mocked(putContributionSettings) as jest.Mock,
    key: 'contributionBase',
  },
  {
    name: 'el ahorro del mes',
    view: actualSavings,
    field: actualField,
    save: () => budget.sheetButton('Guardar ahorro'),
    post: () => jest.mocked(saveActualSavings) as jest.Mock,
  },
  {
    name: 'la meta de ahorro',
    view: (stored) => goalByAmount(goalOf({ targetValue: stored })),
    field: pesos,
    save: () => button('Guardar meta'),
    post: () => jest.mocked(updateGoal) as jest.Mock,
    key: 'targetValue',
  },
];

const editRows = EDITS.map((edit) => [edit.name, edit] as const);

/** Los valores que se enviaron, en cada llamada que lo llevó. */
function valuesSent({ post, key }: Edit): unknown[] {
  return post().mock.calls.flatMap((args: unknown[]) =>
    args.flatMap((arg) => {
      if (!key) return typeof arg === 'number' ? [arg] : [];
      const found = (arg as Record<string, unknown> | null)?.[key];
      return found === undefined ? [] : [found];
    }),
  );
}

describe('Centavos: cargar para editar', () => {
  it.each(editRows)(
    'CA-RF06-186 %s guardado en 1254700.5 se ve con sus centavos',
    async (_n, edit) => {
      await show(edit.view(1254700.5));

      expect(edit.field()).toHaveDisplayValue('$ 1.254.700,50');
    },
  );

  it.each(editRows)('CA-RF06-186 %s guardado en 45000 se ve «$ 45.000,00»', async (_n, edit) => {
    await show(edit.view(45000));

    expect(edit.field()).toHaveDisplayValue('$ 45.000,00');
  });

  it.each(editRows)(
    'CA-RF06-187 guardar %s sin tocar el valor no lo envía, o envía exactamente lo guardado',
    async (_n, edit) => {
      await show(edit.view(1254700.5));

      await tap(edit.save());

      for (const value of valuesSent(edit)) expect(value).toBe(1254700.5);
    },
  );

  it('CA-RF06-187 guardar la meta de ahorro sin tocar el valor envía exactamente lo guardado, una vez', async () => {
    const [, goal] = editRows.find(([name]) => name === 'la meta de ahorro')!;
    await show(goal.view(1254700.5));

    await tap(goal.save());

    expect(valuesSent(goal)).toEqual([1254700.5]);
  });

  it.each([
    ['el movimiento', /^(Descripción \(opcional\)|Nota)$/],
    ['el cargo fijo', 'Descripción'],
  ])('CA-RF06-187 en %s cambiar solo la descripción no envía el valor', async (name, label) => {
    const [, edit] = editRows.find(([row]) => row === name)!;
    await show(edit.view(1254700.5));

    await fireEvent.changeText(screen.getByLabelText(label), 'Otra cosa');
    await tap(edit.save());

    expect(edit.post()).toHaveBeenCalledTimes(1);
    expect(valuesSent(edit)).toEqual([]);
  });

  it.each(editRows)(
    'CA-RF06-188 en %s cambiar solo los centavos envía 1500.76',
    async (_n, edit) => {
      await show(edit.view(1500.75));
      expect(edit.field()).toHaveDisplayValue('$ 1.500,75');

      await eraseLast(edit.field);
      await typeKeys(edit.field, '6');
      await tap(edit.save());

      expect(valuesSent(edit)).toEqual([1500.76]);
    },
  );
});

// --- CA-RF06-184 y 185: el cupo vacío y el cero guardado ---

describe('Centavos: el cupo opcional', () => {
  it('CA-RF06-184 sin cupo se ve en blanco, no «$ 0,00», y la primera cifra muestra «$ 0,05»', async () => {
    await show(newCard);

    expect(limit()).toHaveDisplayValue('');
    expect(limit().props.placeholder).toBe('');

    await type(limit, '5');

    expect(limit()).toHaveDisplayValue('$ 0,05');
  });

  it('CA-RF06-184 borrar un cupo guardado hasta el final lo deja en blanco y envía null', async () => {
    await show(editCard(0.12));
    expect(limit()).toHaveDisplayValue('$ 0,12');

    await type(limit, '$ 0,1');
    expect(limit()).toHaveDisplayValue('$ 0,01');
    await type(limit, '$ 0,0');

    expect(limit()).toHaveDisplayValue('');
    await tap(button('Guardar tarjeta'));
    expect(updateCard).toHaveBeenCalledWith(VISA_ID, { creditLimit: null });
  });
});

const ZEROS: [string, () => View, Field, () => jest.Mock][] = [
  ['el cupo', () => editCard(0), limit, () => jest.mocked(updateCard) as jest.Mock],
  [
    'la base de cotización',
    () => contributions(0),
    base,
    () => jest.mocked(putContributionSettings) as jest.Mock,
  ],
];

describe('Centavos: un cero guardado', () => {
  it.each(ZEROS)(
    'CA-RF06-185 %s en 0 se ve «$ 0,00», teclear ceros no lo cambia y «5» muestra «$ 0,05»',
    async (_name, view, field) => {
      await show(view());
      expect(field()).toHaveDisplayValue(EMPTY_AMOUNT);

      await type(field, `${EMPTY_AMOUNT}0`);
      expect(field()).toHaveDisplayValue(EMPTY_AMOUNT);

      await type(field, `${EMPTY_AMOUNT}5`);
      expect(field()).toHaveDisplayValue('$ 0,05');
    },
  );

  it.each(ZEROS)('CA-RF06-185 borrar una vez %s en 0 lo deja vacío', async (_name, view, field) => {
    await show(view());

    await type(field, '$ 0,0');

    expect(field()).toHaveDisplayValue('');
  });

  it('CA-RF06-185 borrar el cupo en 0 y guardar envía null', async () => {
    await show(editCard(0));
    await type(limit, '$ 0,0');

    await tap(button('Guardar tarjeta'));

    expect(updateCard).toHaveBeenCalledWith(VISA_ID, { creditLimit: null });
  });

  it('CA-RF06-185 guardar el cupo en 0 sin tocarlo no lo envía', async () => {
    await show(editCard(0));
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');

    await tap(button('Guardar tarjeta'));

    expect(updateCard).toHaveBeenCalledWith(VISA_ID, { name: 'Visa Oro' });
  });

  it('CA-RF06-185 la base en 0 sin ningún otro cambio no envía nada', async () => {
    await show(contributions(0));

    await tap(button('Guardar configuración'));

    expect(putContributionSettings).not.toHaveBeenCalled();
  });

  it('CA-RF06-185 la base en 0 con otro cambio viaja en 0, como estaba', async () => {
    await show(contributions(0));
    await fireEvent.changeText(screen.getByLabelText('% Salud'), '5');

    await tap(button('Guardar configuración'));

    expect(putContributionSettings).toHaveBeenCalledTimes(1);
    expect(jest.mocked(putContributionSettings).mock.calls[0][0].contributionBase).toBe(0);
  });
});

// --- CA-RF06-189: valores sugeridos ---

describe('Centavos: valores sugeridos', () => {
  it('CA-RF06-189 el pago de tarjeta trae el estimado redondeado al peso y así se envía', async () => {
    await show(cardPaymentForm);
    expect(cardPayment.fieldValue()).toHaveDisplayValue('$ 346.270,00');

    await tap(cardPaymentForm.saveButton());

    expect(jest.mocked(createCardPayment).mock.calls[0]).toContainEqual(
      expect.objectContaining({ value: 346270 }),
    );
  });

  it('CA-RF06-189 el pago de un gasto fijo trae los centavos del estimado y así se envía', async () => {
    await show(payObligation(120000.55));
    expect(budget.amountField()).toHaveDisplayValue('$ 120.000,55');

    await budget.pressInSheet('Efectivo');
    await tap(budget.sheetButton('Guardar pago'));

    expect(budget.api.pay.mock.calls[0][1]).toMatchObject({ expense: { amount: 120000.55 } });
  });

  it('CA-RF06-189 el abono sigue empezando vacío, en «$ 0,00»', async () => {
    await show(debtPaymentForm);

    expect(loans.fieldAmount()).toHaveDisplayValue('');
    expect(loans.fieldAmount().props.placeholder).toBe(EMPTY_AMOUNT);
    expect(createDebtPayment).not.toHaveBeenCalled();
  });
});

// --- CA-RF06-192: avisos después de guardar (sin resumen antes) ---

describe('Centavos: avisos', () => {
  it('CA-RF06-192 el aviso del pago de tarjeta dice el valor con sus centavos', async () => {
    await send(cardPaymentForm, () => {
      jest
        .mocked(createCardPayment)
        .mockResolvedValue(cardPayment.paymentRegisteredOf({ value: 1500.75 }, { paid: 1500.75 }));
      return type(cardPayment.fieldValue, '150075');
    });

    expect(await screen.findByText(/Registramos tu pago.*\$ 1\.500,75/)).toBeOnTheScreen();
  });

  it('CA-RF06-192 el aviso del abono dice el valor con sus centavos', async () => {
    await send(debtPaymentForm, () => {
      jest.mocked(createDebtPayment).mockResolvedValue(loans.paymentRegistered(1500.75));
      return type(loans.fieldAmount, '150075');
    });

    expect(await screen.findByText(/Registramos tu abono.*\$ 1\.500,75/)).toBeOnTheScreen();
  });

  it('CA-RF06-192 el préstamo dice el valor y el interés en pesos con sus centavos, antes y después', async () => {
    await show(loanForm);
    jest.mocked(createLoan).mockResolvedValue(loans.registered('Juan', 1500.75));
    await type(loans.fieldValue, '150075');
    await loans.advance();
    await screen.findByText('¿Quién te prestó?');
    await loans.newLender('Juan');
    await screen.findByText('¿Tiene interés?');
    await fireEvent.press(button('Valor fijo'));
    await type(loans.fieldValue, '250050');
    await loans.aTheDate();
    await loans.aTheNote();

    expect(screen.getAllByText(/\$ 1\.500,75/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\$ 2\.500,50/).length).toBeGreaterThan(0);

    await tap(loanForm.saveButton());

    expect(await screen.findByText(/te prestó.*\$ 1\.500,75/)).toBeOnTheScreen();
  });
});

describe('Centavos: resúmenes del avance y listas', () => {
  it('CA-RF06-192 el avance dice el valor con sus centavos, antes y después de guardar', async () => {
    await show(advanceForm);
    await type(pesos, '150075');
    await fireEvent.press(screen.getByText('Siguiente'));
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });
    await selectCard(OPTION.visa);
    await monthNext(1);
    await wait(400);
    await toDate();
    await toSummary();

    expect(screen.getAllByText(/\$ 1\.500,75/).length).toBeGreaterThan(0);

    await tap(advanceForm.saveButton());

    expect(await screen.findByText(/Registramos tu avance de \$ 1\.500,75/)).toBeOnTheScreen();
  });

  it('CA-RF06-193 la lista y el diálogo de eliminar redondean al peso', async () => {
    await show({
      ...movement(1500.75),
      open: async () => void (await screen.findByText('Almuerzo')),
    });
    expect(screen.getByText(/\$ 1\.501(?![,.\d])/)).toBeOnTheScreen();

    await tap(screen.getByText('Almuerzo'));
    await tap(await screen.findByText('Eliminar movimiento'));
    await screen.findByText('¿Eliminar este movimiento?');

    expect(screen.getAllByText(/\$ 1\.501(?![,.\d])/).length).toBeGreaterThan(1);
    expect(screen.queryByText(/\$ 1\.500,75/)).toBeNull();
  });
});

// --- CA-RF06-197: cada campo abre el teclado que le corresponde ---

/** El teclado que abre el campo, se pida con \`keyboardType\` o con \`inputMode\`. */
function keyboardOf({ props }: ReturnType<typeof screen.getByLabelText>) {
  const asked = [props.keyboardType, props.inputMode];
  if (asked.some((k) => k === 'decimal-pad' || k === 'decimal')) return 'con decimales';
  if (asked.some((k) => k === 'number-pad' || k === 'numeric')) return 'numérico';
  return asked.every((k) => k === undefined || k === 'default' || k === 'text') ? 'texto' : asked;
}

/** Los campos de la pantalla (por su nombre para el lector o por su ayuda) con el teclado que abre cada uno. */
const keyboards = (names: string[]) =>
  Object.fromEntries(
    names.map((name) => [
      name,
      keyboardOf(screen.queryByLabelText(name) ?? screen.getByPlaceholderText(name)),
    ]),
  );

const KEYBOARDS: [string, () => Promise<unknown>, Record<string, string>][] = [
  [
    'la tarjeta',
    () => show(newCard),
    {
      Alias: 'texto',
      'Tasa de interés E.A.': 'con decimales',
      'Cupo (opcional)': 'numérico',
      'Día de corte (opcional)': 'numérico',
      'Día de pago (opcional)': 'numérico',
    },
  ],
  [
    'el cargo fijo',
    () => show(editCharge(45000)),
    { Descripción: 'texto', 'Monto en pesos': 'numérico' },
  ],
  [
    'el ingreso recurrente',
    () => show(editRecurring(45000)),
    { 'Ej: Salario': 'texto', Monto: 'numérico', 'Ej: 30': 'numérico' },
  ],
  [
    'la seguridad social',
    () => show(contributions(3000000)),
    {
      '% Salud': 'con decimales',
      '% Pensión': 'con decimales',
      '% ARL': 'con decimales',
      'Base de cotización mensual': 'numérico',
    },
  ],
  ['la meta por monto', () => show(goalByAmount(null)), { 'Monto en pesos': 'numérico' }],
  [
    'la meta por porcentaje',
    async () => {
      await show(goalByAmount(null));
      await tap(button('Porcentaje'));
    },
    { 'Porcentaje de tus ingresos': 'con decimales' },
  ],
  [
    'el gasto fijo',
    () => show(editObligation(120000)),
    { 'Ej: Arriendo': 'texto', 'Monto en pesos': 'numérico' },
  ],
  ['el abono', () => show(debtPaymentForm), { 'Monto en pesos': 'numérico', Nota: 'texto' }],
  [
    'el prestamista',
    async () => {
      await show(loanForm);
      await type(loans.fieldValue, '4500000');
      await loans.advance();
      await fireEvent.press(await screen.findByRole('button', { name: '+ Nuevo prestamista' }));
    },
    { '¿Cómo se llama?': 'texto' },
  ],
  [
    'el interés cada mes',
    async () => {
      await show(loanForm);
      await type(loans.fieldValue, '4500000');
      await loans.advance();
      await screen.findByText('¿Quién te prestó?');
      await loans.newLender('Juan');
      await screen.findByText('¿Tiene interés?');
      await tap(button('Cada mes'));
    },
    { 'Porcentaje de interés al mes': 'con decimales' },
  ],
];

describe('El teclado de cada campo', () => {
  it.each(KEYBOARDS)(
    'CA-RF06-197 en %s cada campo abre su teclado',
    async (_name, open, fields) => {
      await open();

      expect(keyboards(Object.keys(fields))).toEqual(fields);
    },
  );

  it('CA-RF06-197 al editar un movimiento, el valor es numérico y la descripción de texto', async () => {
    await show(movement(45000));

    expect(keyboardOf(screen.getByLabelText(/^(Valor|Monto en pesos)$/))).toBe('numérico');
    expect(keyboardOf(screen.getByLabelText(/^(Descripción \(opcional\)|Nota)$/))).toBe('texto');
  });
});
