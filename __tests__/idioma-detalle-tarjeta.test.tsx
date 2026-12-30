import {
  createCardPayment,
  deleteCardPayment,
  type CardPayment,
  type MonthInstallment,
  type RegisteredCardPayment,
} from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  cardRequested,
  EMPTY,
  paymentOf,
  renderDetail,
  serveDetail,
  WITH_INSTALLMENTS,
  type Options,
} from './helpers/card-detail';
import { paymentRegisteredOf } from './helpers/card-payment';
import { button, pending, theSheet, UUID, VIEW_ALL } from './helpers/cards';
import { VISA_ID } from './helpers/cards-data';
import { NETWORK_EN, useSeptemberClock } from './helpers/english';
import { expectNoDoubtAfter, unknown, withCode } from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import { keys } from './helpers/amount';

// Detalle de una tarjeta y sus pagos, en inglés (criteria/08-languages-part-2.md). Hoy es el 17 de septiembre de
// 2026; el backend se simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
  listCardPayments: jest.fn(),
  createCardPayment: jest.fn(),
  deleteCardPayment: jest.fn(),
}));

const payMock = jest.mocked(createCardPayment);
const removeMock = jest.mocked(deleteCardPayment);

const PAID = { ...WITH_INSTALLMENTS, paid: 100000, difference: -246270.05016469 };
const DEFAULT_PAYMENT = paymentOf('p1', { date: '2026-09-15' });
const NOTED_PAYMENT = paymentOf('p2', {
  value: 50000,
  date: '2026-09-17',
  paymentMethod: 'CASH',
  description: 'Abono de la quincena',
});

beforeEach(() => {
  useSeptemberClock();
  resetRouter();
  payMock.mockReset().mockResolvedValue(paymentRegisteredOf({}, { month: '2026-09' }));
  removeMock.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

const withPayments = (payments: CardPayment[] = [DEFAULT_PAYMENT, NOTED_PAYMENT]): Options => ({
  projection: (month) => ({ ...PAID, month }),
  payments: () => payments,
});

/** El detalle con la tarjeta y las cifras cargadas. */
async function show(options: Options = withPayments()) {
  serveDetail(options);
  await renderDetail();
  await screen.findByRole('button', { name: 'Edit card' });
}
const alertSays = async (notice: string) =>
  expect(await screen.findByRole('alert', { name: notice })).toBeOnTheScreen();
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};
const labels = (...list: string[]) => {
  for (const label of list) expect(screen.getByLabelText(label)).toBeOnTheScreen();
};

describe('Cifras del mes', () => {
  it('CA-RF47-67 encabezado, botones, cifras, notas y etiquetas accesibles en inglés', async () => {
    await show();

    texts(
      'Yearly rate 29,21 %',
      'You pay this month',
      'Installments $ 291.270',
      'Fixed charges $ 55.000',
      'Paid this month',
      'You still owe $ 246.270',
      'Left to pay after this month',
      "Adds up the remaining installments, with interest. Fixed charges aren't included.",
      "Estimated with your card's rate. The actual amount on your statement may differ.",
    );
    labels(
      'You pay this month, $ 346.270',
      'Paid this month, $ 100.000',
      'Left to pay after this month, $ 1.766.529',
    );
    for (const name of ['Add payment', 'Edit card', 'View fixed charges', 'Back']) {
      expect(button(name)).toBeOnTheScreen();
    }
  });

  it('CA-RF47-67 en otro mes los rótulos lo nombran', async () => {
    await show();

    await fireEvent.press(button('Next month'));
    await screen.findByText('You pay in October 2026');

    texts(
      'Paid in October 2026',
      'Left to pay after October 2026',
      'Your payments in October 2026',
    );
  });

  it.each([
    [{ paid: 400000, difference: 53729.9 }, 'You paid $ 53.730 extra'],
    [{ paid: 346270, difference: 0.2 }, 'You paid exactly the estimate'],
  ])('CA-RF47-67 con %j dice "%s"', async (figures, phrase) => {
    await show({ projection: (month) => ({ ...WITH_INSTALLMENTS, ...figures, month }) });

    texts(phrase);
  });
});

describe('Cuotas y próximos meses', () => {
  const installment = (
    purchaseId: string,
    description: string,
    installmentNumber = 1,
    totalInstallments = 1,
    type: MonthInstallment['type'] = 'PURCHASE',
  ): MonthInstallment => ({
    purchaseId,
    description,
    type,
    installment: 80000,
    installmentNumber,
    totalInstallments,
  });
  const withDetails = (details: MonthInstallment[]): Options => ({
    projection: (month) => ({ ...WITH_INSTALLMENTS, month, details }),
  });

  it('CA-RF47-68 sección, cuotas de 1 y de varias, y meses siguientes en inglés', async () => {
    await show(withDetails([installment('a', 'Nevera', 2, 12), installment('b', 'Televisor')]));

    texts(
      'Installments this month',
      'Nevera · installment 2/12',
      'Televisor · single payment',
      'Coming months',
    );
    labels(
      'Nevera, installment 2 of 12, $ 80.000',
      'Televisor, single payment, $ 80.000',
      'December 2026, total $ 264.543',
    );
    texts('Installments $ 209.543 · Fixed charges $ 55.000');
  });

  it('CA-RF47-68 en otro mes la sección lo nombra', async () => {
    await show(withDetails([installment('b', 'Televisor')]));

    await fireEvent.press(button('Next month'));

    expect(await screen.findByText('Installments in October 2026')).toBeOnTheScreen();
  });

  it('CA-RF47-69 traduce el avance y las categorías generales que puso el sistema, y nada más', async () => {
    await show(
      withDetails([
        installment('av', 'Avance en efectivo', 2, 12, 'CASH_ADVANCE'),
        installment('c1', 'Alimentación'),
        installment('c2', 'Transporte'),
        installment('c3', 'Hogar'),
        installment('c4', 'Salud'),
        installment('c5', 'Otros egresos'),
        installment('n1', 'alimentación'),
        installment('n2', 'Almuerzo Alimentación'),
        installment('n3', 'constructor'),
      ]),
    );

    labels(
      'Cash advance, installment 2 of 12, $ 80.000',
      'Food, single payment, $ 80.000',
      'Transport, single payment, $ 80.000',
      'Home, single payment, $ 80.000',
      'Health, single payment, $ 80.000',
      'Other expenses, single payment, $ 80.000',
      'alimentación, single payment, $ 80.000',
      'Almuerzo Alimentación, single payment, $ 80.000',
      'constructor, single payment, $ 80.000',
    );
    texts('Cash advance · installment 2/12', 'Food · single payment');
  });
});

describe('Carga, vacío y error', () => {
  it('CA-RF47-70 mientras carga lo anuncia en inglés y el encabezado sin nombre dice "Card"', async () => {
    serveDetail({ projection: () => new Promise(() => {}) });
    cardRequested().mockReturnValue(new Promise(() => {}));
    await renderDetail({ id: VISA_ID });

    expect(screen.getByLabelText('Loading your card')).toBeOnTheScreen();
    texts('Card');
  });

  it('CA-RF47-70 sin pagos pendientes lo explica en inglés', async () => {
    await show({ projection: (month) => ({ ...EMPTY, month }) });

    texts(
      'You have nothing left to pay on this card. Installment purchases and fixed charges you add will show up here.',
    );
  });

  it.each([
    ['falla', unknown(), "We couldn't load your card. Please try again in a few minutes."],
    ['la tarjeta ya no existe', withCode(404, 'CARD_NOT_FOUND'), 'This card no longer exists.'],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-70 si %s, lo dice en inglés', async (_case, failure, notice) => {
    serveDetail();
    cardRequested().mockRejectedValue(failure);
    await renderDetail();

    await alertSays(notice);
  });
});

describe('Pagos del mes y eliminar un pago', () => {
  const DELETE_FIRST = 'Delete the $ 100.000 payment, September 15, 2026';

  async function openDialog() {
    await show();
    await fireEvent.press(button(DELETE_FIRST));
    await screen.findByText('Delete this payment?');
  }
  const confirm = () => theSheet().getByRole('button', { name: 'Delete' });

  it('CA-RF47-71 sección, filas con fecha y método, y "Card payment" como descripción por defecto', async () => {
    await show();

    texts(
      'Your payments this month',
      'Card payment',
      'Abono de la quincena',
      'September 15, 2026 · Bank transfer',
      'Today · Cash',
    );
    labels(
      'Card payment, $ 100.000, September 15, 2026, Bank transfer',
      'Abono de la quincena, $ 50.000, Today, Cash',
    );
    expect(button(DELETE_FIRST)).toBeOnTheScreen();
    expect(screen.getAllByText('Delete')).toHaveLength(2);
  });

  it('CA-RF47-71 una nota que solo se parece a "Pago de tarjeta" se ve tal cual', async () => {
    await show(
      withPayments([
        paymentOf('c1', { value: 1000, date: '2026-09-15', description: 'pago de tarjeta' }),
        paymentOf('c2', {
          value: 2000,
          date: '2026-09-15',
          description: 'Pago de tarjeta de julio',
        }),
      ]),
    );

    texts('pago de tarjeta', 'Pago de tarjeta de julio');
    labels(
      'pago de tarjeta, $ 1.000, September 15, 2026, Bank transfer',
      'Pago de tarjeta de julio, $ 2.000, September 15, 2026, Bank transfer',
    );
    expect(screen.queryByText('Card payment')).toBeNull();
  });

  it('CA-RF47-45 / CA-RF47-46 / CA-RF47-71 el diálogo está en inglés y con doble toque elimina una vez', async () => {
    const response = pending<void>();
    removeMock.mockReturnValue(response.promise);
    await openDialog();

    expect(
      theSheet().getByText("Card payment · $ 100.000 · September 15, 2026. This can't be undone."),
    ).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    const remove = confirm();
    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(removeMock).toHaveBeenCalledWith(VISA_ID, 'p1');
  });

  it.each([
    ['falla', unknown(), "We couldn't delete the payment. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-71 si la eliminación %s, avisa en inglés', async (_case, failure, notice) => {
    removeMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(confirm());

    await alertSays(notice);
  });
});

describe('Nuevo pago', () => {
  async function openSheet() {
    await show({ projection: (month) => ({ ...EMPTY, month }) });
    await fireEvent.press(button('Add payment'));
    await screen.findByText('New payment');
  }
  const writeValue = (value: string) =>
    fireEvent.changeText(screen.getByLabelText('Amount in pesos'), keys(value));
  const saveButton = () => button('Save payment');

  it('CA-RF47-72 campos, métodos, nota y botón en inglés', async () => {
    await openSheet();

    texts('Payment amount', 'Payment date', 'How you paid', 'Note (optional)');
    expect(screen.getByLabelText('Note')).toBeOnTheScreen();
    for (const name of ['Cash', 'Debit card', 'Bank transfer', 'Today', 'Yesterday']) {
      expect(button(name)).toBeOnTheScreen();
    }
    expect(saveButton()).toBeOnTheScreen();
  });

  it('CA-RF47-72 guardar vacío avisa en inglés', async () => {
    await openSheet();

    await fireEvent.press(saveButton());

    await alertSays('Enter an amount greater than zero.');
    expect(payMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your payment is still being saved. Wait a few seconds and try again.',
    ],
    ['la tarjeta ya no existe', withCode(404, 'CARD_NOT_FOUND'), 'This card no longer exists.'],
    ['falla', unknown(), "We couldn't save your payment. Check the details and try again."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-72 si %s, avisa en inglés', async (_case, failure, notice) => {
    payMock.mockRejectedValue(failure);
    await openSheet();
    await writeValue('100000');

    await fireEvent.press(saveButton());

    expect(await screen.findByRole('alert', { ...VIEW_ALL, name: notice })).toBeOnTheScreen();
    expectNoDoubtAfter(failure);
  });

  it('CA-RF47-46 / CA-RF47-72 con doble toque guarda una vez y confirma con las cifras en inglés', async () => {
    const response = pending<RegisteredCardPayment>();
    payMock.mockReturnValue(response.promise);
    await openSheet();
    await writeValue('100000');
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Abono de septiembre');
    const save = saveButton();

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(paymentRegisteredOf({}, { month: '2026-09' })));

    expect(payMock).toHaveBeenCalledTimes(1);
    expect(payMock.mock.calls[0][0]).toBe(VISA_ID);
    expect(payMock.mock.calls[0][1]).toStrictEqual({
      value: 100000,
      date: '2026-09-17',
      paymentMethod: 'TRANSFER',
      description: 'Abono de septiembre',
    });
    expect(payMock.mock.calls[0][2]).toMatch(UUID);
    texts(
      'All set!',
      'We recorded your $ 100.000 payment to Visa Bancolombia.',
      'Estimate for September 2026: $ 346.270',
      'Paid in September 2026: $ 100.000',
      'You still owe $ 246.270',
    );
    expect(button('Done')).toBeOnTheScreen();
  });
});
