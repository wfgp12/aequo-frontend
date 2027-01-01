import type { RegisteredDebtPayment, RegisteredLoan } from '@/lib/api/debts';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { button, pending, theSheet, UUID } from './helpers/cards';
import { NETWORK_EN } from './helpers/english';
import { expectNoDoubtAfter, unknownWithoutAction, withCode } from './helpers/errors';
import {
  BANCOLOMBIA,
  DAD,
  DAD_PAID,
  deleteMock,
  fetchDebtsMock,
  JUAN,
  leaveToday,
  listMock,
  mountDetail,
  mountList,
  mountRegister,
  pay,
  PAYMENT_NOV,
  PAYMENT_OCT,
  paymentOf,
  paymentRegistered,
  payments,
  registered,
  registerMock,
  removePayment,
  servePayments,
  setToday,
  summary,
  ZOE,
} from './helpers/loans';
import { resetRouter, setRouteParams } from './helpers/router-mock';
import { keys } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Préstamos en inglés: lista, detalle, abonos y registro (criteria/08-languages-part-2.md). Hoy es el 28 de noviembre
// de 2026; el backend se simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));

const BOB = {
  ...JUAN,
  id: 'deuda-bob',
  creditor: 'Bob',
  interestType: 'FIXED_AMOUNT' as const,
  interestValue: 50000,
};

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue([BANCOLOMBIA, DAD, DAD_PAID, JUAN, ZOE]);
  fetchDebtsMock()
    .mockReset()
    .mockResolvedValue(summary([BANCOLOMBIA, DAD, DAD_PAID, BOB, ZOE]));
  servePayments();
  registerMock().mockReset().mockResolvedValue(registered());
  deleteMock().mockReset().mockResolvedValue(undefined);
  pay().mockReset().mockResolvedValue(paymentRegistered());
  removePayment().mockReset().mockResolvedValue(undefined);
});

afterEach(() => leaveToday());

const alertSays = async (notice: string) =>
  expect(await screen.findByRole('alert', { name: notice })).toBeOnTheScreen();
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};
const labels = (...list: string[]) => {
  for (const label of list) expect(screen.getByLabelText(label)).toBeOnTheScreen();
};
const write = (label: string, value: string) =>
  fireEvent.changeText(
    screen.getByLabelText(label),
    label === 'Amount in pesos' ? keys(value) : value,
  );
const next = () => fireEvent.press(button('Next'));

describe('Mis préstamos', () => {
  async function show() {
    await mountList();
    await screen.findByText('Bancolombia');
  }

  it('CA-RF47-75 título, total, botón y nota en inglés', async () => {
    await show();

    texts(
      'My loans',
      'Total you owe',
      'Money lent to you counts as money received, not as your own income.',
    );
    labels('Total you owe, $ 1.570.000');
    expect(button('+ Add loan')).toBeOnTheScreen();
    expect(button('Back')).toBeOnTheScreen();
  });

  it('CA-RF47-75 cada deuda dice su subtítulo y su saldo en inglés', async () => {
    await show();

    for (const name of [
      'Bancolombia, Interest: 2 % per month · 1 loan, Left to pay $ 1.020.000',
      'Papá, No interest · 2 loans, Left to pay $ 550.000',
      'Papá, No interest · 1 loan · Paid off, Left to pay $ 0',
      'Bob, Total interest: $ 50.000 · 1 loan, Left to pay $ 300.000',
      'Zoe, No interest · 1 loan · Paid off, Balance in your favor $ 80.000',
    ]) {
      expect(button(name)).toBeOnTheScreen();
    }
    texts('No interest · 2 loans', 'In your favor $ 80.000');
  });

  it('CA-RF47-75 la carga y la lista vacía, en inglés', async () => {
    fetchDebtsMock().mockReturnValueOnce(new Promise(() => {}));
    const view = await mountList();
    expect(screen.getByLabelText('Loading your loans')).toBeOnTheScreen();
    await view.unmount();

    fetchDebtsMock().mockResolvedValue(summary([], 0));
    await mountList();

    expect(
      await screen.findByText(
        "You don't have any loans yet. Add your first one when someone lends you money.",
      ),
    ).toBeOnTheScreen();
  });

  it.each([
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't load your loans. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF47-45 / CA-RF47-75 si %s, lo dice en inglés con "Try again"',
    async (_c, failure, notice) => {
      fetchDebtsMock().mockRejectedValue(failure);
      await mountList();
      await expectInWindow(notice);

      await fireEvent.press(button('Try again'));

      expect(fetchDebtsMock()).toHaveBeenCalledTimes(2);
    },
  );
});

describe('Detalle de una deuda', () => {
  async function show(debt: { id: string; creditor: string } = DAD) {
    await mountDetail(debt);
    await screen.findByText('PAYMENT HISTORY');
  }

  it('CA-RF47-76 condiciones, resumen, historial, préstamos y botones en inglés', async () => {
    await show();

    texts(
      'No interest',
      'Left to pay',
      'Borrowed',
      'Interest',
      'Paid',
      'PAYMENT HISTORY',
      "WHAT YOU'VE BORROWED",
    );
    labels('Left to pay, $ 550.000', 'Borrowed, $ 700.000', 'Interest, $ 0', 'Paid, $ 150.000');
    for (const name of [
      'Add payment',
      'Delete the $ 100.000 payment, November 15, 2026',
      'Delete the $ 200.000 loan, September 20, 2026',
    ]) {
      expect(button(name)).toBeOnTheScreen();
    }
    expect(screen.getAllByText('Delete')).toHaveLength(4);
  });

  it('CA-RF47-76 una deuda pagada lo dice en inglés y no ofrece abonar', async () => {
    await show(DAD_PAID);

    texts(
      'No interest · Paid off',
      "This debt is already paid off: it doesn't need more payments.",
    );
    expect(screen.queryByText('Add payment')).toBeNull();
  });

  it('CA-RF47-76 con saldo a favor y sin abonos, en inglés', async () => {
    await show(ZOE);
    labels('Balance in your favor, $ 80.000');
    await screen.unmount();

    await show(JUAN);
    texts("You haven't added any payments yet.");
  });

  it('CA-RF47-76 mientras carga y sin nombre, el encabezado dice "Loan"', async () => {
    listMock().mockReturnValue(new Promise(() => {}));
    setRouteParams({ id: 'deuda-papa' });
    const Detail = require('@/app/loans/[id]').default;
    const { render } = require('@testing-library/react-native');
    await render(<Detail />);

    texts('Loan');
    expect(screen.getByLabelText('Loading the loan')).toBeOnTheScreen();
  });

  it.each([
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't load your loans. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-76 si %s, lo dice en inglés', async (_case, failure, notice) => {
    listMock().mockRejectedValue(failure);
    await mountDetail(DAD);

    await expectInWindow(notice);
  });

  it('CA-RF47-76 si la deuda ya no existe lo dice en inglés', async () => {
    listMock().mockResolvedValue([]);
    await mountDetail(DAD);

    expect(await screen.findByText('This loan no longer exists.')).toBeOnTheScreen();
  });

  it('CA-RF47-77 las notas por defecto se ven en inglés y las escritas, tal cual', async () => {
    payments().mockResolvedValue([
      PAYMENT_NOV,
      PAYMENT_OCT,
      paymentOf('casi', 1000, '2026-10-01', 'abono a deuda'),
      paymentOf('casi-2', 2000, '2026-10-02', 'Abono a deuda de julio'),
    ]);
    const ofAna = {
      ...DAD.loans[0],
      id: 'p-ana',
      amount: 3000,
      date: '2026-09-01',
      description: 'Préstamo recibido de Ana',
    };
    listMock().mockResolvedValue([{ ...DAD, loans: [...DAD.loans, ofAna] }]);
    await show();

    labels(
      'Debt payment, October 20, 2026, $ 50.000',
      'Cuota de noviembre, November 15, 2026, $ 100.000',
      'abono a deuda, October 1, 2026, $ 1.000',
      'Abono a deuda de julio, October 2, 2026, $ 2.000',
      'Préstamo recibido de Ana, September 1, 2026, $ 3.000',
      'Loan received, August 15, 2026, $ 500.000',
      'Para el arriendo, September 20, 2026, $ 200.000',
    );
    texts('Debt payment', 'Loan received', 'Abono a deuda de julio', 'Préstamo recibido de Ana');
    expect(screen.queryByText('Abono a deuda')).toBeNull();
    expect(screen.queryByText('Préstamo recibido')).toBeNull();
  });

  const dialogButton = (name: string) => theSheet().getByRole('button', { name });

  async function openPaymentDialog() {
    await show();
    await fireEvent.press(button('Delete the $ 100.000 payment, November 15, 2026'));
    await screen.findByText('Delete this payment?');
  }
  async function openLoanDialog(
    debt = DAD,
    name = 'Delete the $ 200.000 loan, September 20, 2026',
  ) {
    await show(debt);
    await fireEvent.press(button(name));
    await screen.findByText('Delete this loan?');
  }

  it('CA-RF47-45 / CA-RF47-46 / CA-RF47-78 eliminar un abono: diálogo en inglés y una sola solicitud', async () => {
    const response = pending<void>();
    removePayment().mockReturnValue(response.promise);
    await openPaymentDialog();

    expect(
      theSheet().getByText(
        "The $ 100.000 payment (November 15, 2026) and its transaction will be removed. What you owe will go back up. This can't be undone.",
      ),
    ).toBeOnTheScreen();
    expect(dialogButton('Cancel')).toBeOnTheScreen();
    const remove = dialogButton('Delete');
    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(removePayment()).toHaveBeenCalledTimes(1);
    expect(removePayment()).toHaveBeenCalledWith('deuda-papa', 'abono-nov');
  });

  it.each([
    [
      'ya hay otra deuda activa',
      withCode(409, 'DEBT_ALREADY_ACTIVE'),
      "You already have another open debt with this person, so this one can't be reopened. Pay off or delete the other one first.",
    ],
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't delete the payment. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-78 al eliminar un abono, si %s, lo dice en inglés', async (_c, failure, notice) => {
    removePayment().mockRejectedValue(failure);
    await openPaymentDialog();

    await fireEvent.press(dialogButton('Delete'));

    await expectInWindow(notice);
  });

  it('CA-RF47-45 / CA-RF47-46 / CA-RF47-78 eliminar un préstamo: diálogo en inglés y una sola solicitud', async () => {
    const response = pending<void>();
    deleteMock().mockReturnValue(response.promise);
    await openLoanDialog();

    expect(
      theSheet().getByText(
        "The $ 200.000 loan (September 20, 2026) and its transaction will be removed. This can't be undone.",
      ),
    ).toBeOnTheScreen();
    expect(dialogButton('Cancel')).toBeOnTheScreen();
    const remove = dialogButton('Delete');
    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteMock()).toHaveBeenCalledTimes(1);
    expect(deleteMock()).toHaveBeenCalledWith('deuda-papa', 'p-arriendo');
  });

  it('CA-RF47-78 con un solo préstamo avisa que la persona sale de la lista', async () => {
    await openLoanDialog(JUAN, 'Delete the $ 300.000 loan, July 5, 2026');

    expect(
      theSheet().getByText(
        "The $ 300.000 loan (July 5, 2026) and its transaction will be removed. This can't be undone. It's the only one, so Juan will be removed from your loans.",
      ),
    ).toBeOnTheScreen();
  });

  it.each([
    [
      'la deuda tiene abonos',
      withCode(409, 'DEBT_HAS_PAYMENTS'),
      'This debt already has payments, so none of its loans can be deleted. Delete its payments first.',
    ],
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't delete the loan. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF47-78 al eliminar un préstamo, si %s, lo dice en inglés',
    async (_c, failure, notice) => {
      deleteMock().mockRejectedValue(failure);
      await openLoanDialog();

      await fireEvent.press(dialogButton('Delete'));

      await expectInWindow(notice);
    },
  );
});

describe('Pagar una deuda', () => {
  async function openSheet() {
    await mountDetail(DAD);
    await screen.findByText('PAYMENT HISTORY');
    await fireEvent.press(button('Add payment'));
    // La hoja se reconoce por su botón: "Debt payment" también es la nota por defecto de una fila del historial
    await screen.findByRole('button', { name: 'Save payment' });
  }
  const saveButton = () => button('Save payment');
  const writeAmount = (value: string) => write('Amount in pesos', value);

  it('CA-RF47-79 la hoja está en inglés', async () => {
    await openSheet();
    const sheet = theSheet();

    for (const text of [
      'Debt payment',
      'Papá · Left to pay $ 550.000',
      'Payment amount',
      'Date',
      'Note (optional)',
    ]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    expect(sheet.getByLabelText('Note')).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Save payment' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('CA-RF47-79 guardar vacío avisa en inglés', async () => {
    await openSheet();

    await fireEvent.press(saveButton());

    await alertSays('Enter an amount greater than zero.');
    expect(pay()).not.toHaveBeenCalled();
  });

  it.each([
    [
      'el abono es de más',
      withCode(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'),
      'That payment is more than you owe. Check the amount and try a smaller one.',
    ],
    [
      'la deuda ya está pagada',
      withCode(409, 'DEBT_SETTLED'),
      "This debt is already paid off: it doesn't need more payments.",
    ],
    ['la deuda ya no existe', withCode(404, 'DEBT_NOT_FOUND'), 'This loan no longer exists.'],
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your payment is still being saved. Wait a few seconds and try again.',
    ],
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't save your payment. Check the details and try again.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-79 si %s, avisa en inglés', async (_case, failure, notice) => {
    pay().mockRejectedValue(failure);
    await openSheet();
    await writeAmount('100000');

    await fireEvent.press(saveButton());

    await expectInWindow(notice);
    expectNoDoubtAfter(failure);
  });

  it('CA-RF47-46 / CA-RF47-79 con doble toque guarda una vez y confirma con lo que queda', async () => {
    const response = pending<RegisteredDebtPayment>();
    pay().mockReturnValue(response.promise);
    await openSheet();
    await writeAmount('100000');
    const save = saveButton();

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(paymentRegistered()));

    expect(pay()).toHaveBeenCalledTimes(1);
    expect(pay().mock.calls[0][0]).toBe('deuda-papa');
    expect(pay().mock.calls[0][1]).toStrictEqual({
      amount: 100000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
    });
    expect(pay().mock.calls[0][2]).toMatch(UUID);
    texts('All set!', 'We recorded your $ 100.000 payment to Papá.', 'You still owe $ 450.000.');
  });

  it('CA-RF47-79 si la deuda queda saldada lo dice en inglés', async () => {
    pay().mockResolvedValue(paymentRegistered(550000, { balance: 0, settled: true }));
    await openSheet();
    await writeAmount('550000');

    await fireEvent.press(saveButton());

    expect(await screen.findByText('You no longer owe Papá anything.')).toBeOnTheScreen();
  });
});

describe('Registrar un préstamo', () => {
  async function toLender() {
    await mountRegister();
    await write('Amount in pesos', '500000');
    await next();
    await screen.findByText('Who lent you the money?');
  }
  async function toInterest(name = 'Juan') {
    listMock().mockResolvedValue([BANCOLOMBIA, DAD]);
    await toLender();
    await fireEvent.press(await screen.findByRole('button', { name: '+ New lender' }));
    await write("What's their name?", name);
    await next();
    await screen.findByText('Is there interest?');
  }
  async function toNote() {
    await fireEvent.press(await screen.findByRole('button', { name: 'Cash' }));
    await screen.findByText('When was it?');
    await next();
    await screen.findByText('Want to add a note?');
  }
  async function toSummary() {
    await toInterest();
    await next();
    await toNote();
  }
  async function toSummaryOfDad() {
    listMock().mockResolvedValue([BANCOLOMBIA, DAD]);
    await toLender();
    await fireEvent.press(await screen.findByRole('button', { name: 'Papá' }));
    await toNote();
  }
  const save = () => fireEvent.press(button('Save'));

  it('CA-RF47-80 título, pregunta del monto y de quién prestó, en inglés', async () => {
    await mountRegister();
    texts('Loan received', 'How much did you borrow?');
    await write('Amount in pesos', '500000');
    await next();

    await screen.findByRole('button', { name: '+ New lender' });
    texts('Who lent you the money?');
    await fireEvent.press(button('+ New lender'));

    texts("What's their name?");
    expect(screen.getByLabelText("What's their name?")).toBeOnTheScreen();
    expect(button('Back')).toBeOnTheScreen();
    expect(button('Next')).toBeOnTheScreen();
  });

  it('CA-RF47-80 la carga de las personas y su fallo, en inglés', async () => {
    listMock().mockReturnValueOnce(new Promise(() => {}));
    await toLender();
    expect(screen.getByLabelText('Loading your loans')).toBeOnTheScreen();
    await screen.unmount();

    listMock().mockRejectedValue(unknownWithoutAction());
    await toLender();

    await alertSays("We couldn't load your loans. Please try again in a few minutes.");
    expect(button('Try again')).toBeOnTheScreen();
  });

  it('CA-RF47-80 las tres opciones de interés con sus campos y ayudas en inglés', async () => {
    await toInterest();
    for (const name of ['No interest', 'Monthly', 'Fixed amount']) {
      expect(button(name)).toBeOnTheScreen();
    }

    await fireEvent.press(button('Monthly'));
    expect(screen.getByLabelText('Monthly interest percentage')).toBeOnTheScreen();
    texts('E.g. 2 means 2 % per month');

    await fireEvent.press(button('Fixed amount'));
    texts("It's the total interest, not per month");
    expect(button('Back')).toBeOnTheScreen();
    expect(button('Next')).toBeOnTheScreen();
  });

  it('CA-RF47-81 el resumen de una persona nueva, con interés mensual, en inglés', async () => {
    await toInterest();
    await fireEvent.press(button('Monthly'));
    await write('Monthly interest percentage', '2');
    await next();
    await toNote();

    texts(
      'Lent by',
      'Juan',
      'Terms',
      'Interest: 2 % per month',
      'This counts as money received, not as your own income.',
    );
    expect(screen.getByPlaceholderText('E.g. for the rent')).toBeOnTheScreen();
  });

  it('CA-RF47-81 / CA-RF47-46 guardar una persona nueva: una sola solicitud y confirmación en inglés', async () => {
    const response = pending<RegisteredLoan>();
    registerMock().mockReturnValue(response.promise);
    await toSummary();
    texts('No interest');
    const saveButton = button('Save');

    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);
    await act(async () => response.resolvePromise(registered()));

    expect(registerMock()).toHaveBeenCalledTimes(1);
    expect(registerMock().mock.calls[0][0]).toStrictEqual({
      creditor: 'Juan',
      amount: 500000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
      interestType: 'NO_INTEREST',
    });
    expect(registerMock().mock.calls[0][1]).toMatch(UUID);
    texts(
      'All set!',
      'We recorded that Juan lent you $ 500.000.',
      'This counts as money received, not as your own income.',
    );
  });

  it('CA-RF47-81 sumar a lo que ya se le debe a alguien se confirma en inglés', async () => {
    registerMock().mockResolvedValue(registered('Papá', 500000, false));
    await toSummaryOfDad();
    texts('Lent by', 'Terms', 'No interest');

    await save();

    expect(
      await screen.findByText('We added $ 500.000 to what you already owe Papá.'),
    ).toBeOnTheScreen();
  });

  it.each([
    [
      'el interés es otro',
      withCode(409, 'DEBT_INTEREST_MISMATCH'),
      'You already owe this person with different interest. Go back and pick them from the list to keep it.',
    ],
    [
      'se guardaba otro a la vez',
      withCode(409, 'DEBT_CONCURRENT_REGISTRATION'),
      'Another loan from this person was being saved. Please try again.',
    ],
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your loan is still being saved. Wait a few seconds and try again.',
    ],
    [
      'falla',
      unknownWithoutAction(),
      "We couldn't save your loan. Check the details and try again.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-81 si %s al guardar, avisa en inglés', async (_case, failure, notice) => {
    registerMock().mockRejectedValue(failure);
    await toSummary();

    await save();

    await expectInWindow(notice);
    expectNoDoubtAfter(failure);
  });
});
