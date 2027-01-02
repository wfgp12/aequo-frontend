import { createPurchase } from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { createDebtPayment, createLoan } from '@/lib/api/debts';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { paymentRegisteredOf } from './helpers/card-payment';
import {
  OPTION,
  purchaseOf,
  purchaseToSummary,
  selectCard,
  toCards,
  toDate,
} from './helpers/card-purchase';
import { pending, UUID } from './helpers/cards';
import * as register from './helpers/debt-register';
import {
  advanceForm,
  cardPaymentForm,
  debtPaymentForm,
  loanForm,
  payNowForm,
  press,
  ready,
  settle,
  type Form,
} from './helpers/duplicates';
import { expectNoToast, expectNoWindow, failureWindow, retryButton } from './helpers/feedback';
import * as loans from './helpers/loans';

// «Reintentar» donde se registra dinero y termina en «¡Listo!» o en la confirmación de la hoja
// (criteria/26-save-feedback.md, CA-RF06-236, 237 y 239). La clave es el último argumento de cada `POST`.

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
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn(async () => {}) } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));

type Money = {
  post: () => jest.Mock;
  /** Deja el formulario lleno, a un toque de guardar. */
  arrive: () => Promise<unknown>;
  save: () => Promise<unknown>;
  /** Lo que responde el backend cuando sale bien. */
  result: () => unknown;
};

const asMock = (fn: unknown) => fn as jest.Mock;

/** Los formularios que ya sabe llenar `helpers/duplicates`. */
const form = (f: Form, result: () => unknown): Money => ({
  post: f.post,
  arrive: () => ready(f),
  save: () => press(f),
  result,
});

/** Los que salen de «Registrar ingreso» y «Registrar egreso», paso a paso. */
const fromRegister = (
  post: unknown,
  result: () => unknown,
  arrive: () => Promise<unknown>,
): Money => ({
  post: () => asMock(post),
  arrive: async () => {
    register.prepare();
    await arrive();
  },
  save: register.save,
  result,
});

const transaction = (type: 'INCOME' | 'EXPENSE', category: string) =>
  fromRegister(
    createTransaction,
    () => ({}),
    async () => {
      await register.toType(type);
      await register.tap(category);
      await register.tap('Efectivo');
      await register.tap('Hoy');
    },
  );

const MONEY: [string, Money][] = [
  ['un ingreso', transaction('INCOME', 'Salario')],
  ['un egreso', transaction('EXPENSE', 'Alimentación')],
  [
    'una compra con tarjeta',
    fromRegister(createPurchase, purchaseOf, async () => {
      await register.openRegister('EXPENSE');
      await toCards();
      await selectCard(OPTION.visa);
      await settle();
      await toDate();
      await purchaseToSummary();
    }),
  ],
  ['un avance', form(advanceForm, () => purchaseOf({ type: 'CASH_ADVANCE', value: 500000 }))],
  ['un préstamo', form(loanForm, () => loans.registered())],
  [
    'un préstamo desde «Registrar ingreso»',
    fromRegister(
      createLoan,
      () => loans.registered(),
      () => register.toLoanSummary(),
    ),
  ],
  ['un abono desde el préstamo', form(debtPaymentForm, () => loans.paymentRegistered())],
  [
    'un abono desde «Registrar egreso»',
    fromRegister(
      createDebtPayment,
      () => loans.paymentRegistered(100000, { balance: 450000 }),
      () => register.toPaymentSummary(),
    ),
  ],
  ['un pago de tarjeta', form(cardPaymentForm, () => paymentRegisteredOf())],
];

afterEach(() => jest.useRealTimers());

describe('Reintentar al registrar dinero', () => {
  it.each(MONEY)(
    'CA-RF06-237 y 239 %s sin conexión: «Reintentar» envía lo mismo con la misma Idempotency-Key, y dos toques hacen una sola petición',
    async (_name, money) => {
      await money.arrive();
      money.post().mockRejectedValueOnce(new NetworkError());
      await money.save();
      await failureWindow();
      const slow = pending<never>();
      money.post().mockReturnValueOnce(slow.promise);
      const again = retryButton();

      await fireEvent.press(again);
      await fireEvent.press(again);
      await settle();

      const calls = money.post().mock.calls;
      expect(calls).toHaveLength(2);
      expect(calls[0].at(-1)).toMatch(UUID);
      expect(calls[1]).toEqual(calls[0]);

      await act(async () => slow.resolvePromise(money.result() as never));
      expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
      expectNoWindow();
    },
  );

  it.each(MONEY)(
    'CA-RF06-227 al guardar %s se ve «¡Listo!» y ningún aviso breve',
    async (_name, money) => {
      await money.arrive();

      await money.save();

      expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
      expectNoToast();
      expectNoWindow();
    },
  );
});

describe('Con la ventana abierta se cierra lo que envió', () => {
  it.each([
    ['la pantalla del avance', advanceForm],
    ['la pantalla del préstamo', loanForm],
    ['la hoja del abono', debtPaymentForm],
    ['la hoja del pago de tarjeta', cardPaymentForm],
    ['la hoja del pago de un gasto fijo', payNowForm],
  ])(
    'CA-RF06-245 si se cierra %s, la ventana queda solo con «Entendido» y no se vuelve a enviar',
    async (_name, f) => {
      const app = await ready(f);
      f.post().mockRejectedValueOnce(new NetworkError());
      await press(f);
      await failureWindow();

      await app.hide();

      const view = await failureWindow();
      expect(view.queryByRole('button', { name: 'Reintentar' })).toBeNull();
      await fireEvent.press(view.getByRole('button', { name: 'Entendido' }));
      expectNoWindow();
      expect(f.post()).toHaveBeenCalledTimes(1);
    },
  );
});
