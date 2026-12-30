import NewTransaction from '@/app/new-transaction';
import {
  createCard,
  createPurchase,
  getInstallmentPreview,
  listCards,
  type Card,
} from '@/lib/api/cards';
import { listCategories } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FOOD, NETWORK_EN, SPANISH_MARKS, useSeptemberClock } from './helpers/english';
import { button, pending, textsInOrder, theSheet, toggle, UUID } from './helpers/cards';
import { AMEX_T, installmentOf, purchaseOf, VISA_ID, VISA_T } from './helpers/card-purchase';
import { unknown, withCode } from './helpers/errors';
import { keys } from './helpers/amount';

// Compra con tarjeta de crédito en inglés (criteria/08-idiomas.md). Hoy es el 17 de septiembre de 2026; el backend
// se simula en el borde de los adaptadores.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));

const cardsMock = jest.mocked(listCards);
const createCardMock = jest.mocked(createCard);
const previewMock = jest.mocked(getInstallmentPreview);
const buyMock = jest.mocked(createPurchase);

const VISA_OPTION = 'Visa Bancolombia, Yearly rate 29,21 %';
const NOTE = "Estimated with your card's rate. The actual amount on your statement may differ.";

const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => {
  useSeptemberClock();
  jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
  cardsMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  createCardMock.mockReset();
  previewMock.mockReset().mockResolvedValue(installmentOf(119802.13, '2027-09'));
  buyMock.mockReset().mockResolvedValue(purchaseOf());
});

afterEach(() => {
  jest.useRealTimers();
});

// --- Recorridos ---

async function toCards(value = '1254700') {
  await render(<NewTransaction />);
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), keys(value));
  await fireEvent.press(button('Next'));
  await fireEvent.press(await screen.findByLabelText('Food'));
  await fireEvent.press(screen.getByLabelText('Credit card'));
  await screen.findByText('Which card did you use?');
}

async function toInstallments(option = VISA_OPTION, value?: string) {
  await toCards(value);
  await fireEvent.press(await screen.findByRole('button', { name: option }));
  await screen.findByText('How many installments?');
  await wait(0);
}

async function toSummary() {
  await fireEvent.press(button('Next'));
  await screen.findByText('When was it?');
  await fireEvent.press(button('Today'));
  await screen.findByText('Want to add a note?');
}

/** $ 1.254.700 con la Visa, 12 cuotas desde octubre de 2026. */
async function toPurchaseSummary() {
  await toInstallments();
  await fireEvent.press(button('12 installments'));
  await fireEvent.press(button('Next month'));
  await wait(400);
  await toSummary();
}

describe('Elegir la tarjeta', () => {
  it('CA-RF47-31 mientras cargan, el título, la pregunta, el indicador y "Back" están en inglés', async () => {
    cardsMock.mockReturnValue(pending<Card[]>().promise);

    await toCards();

    expect(screen.getByText('Credit card')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your cards')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('CA-RF47-31 sin tarjetas lo dice en inglés y ofrece "+ Add card"', async () => {
    cardsMock.mockResolvedValue([]);

    await toCards();

    expect(
      await screen.findByText("You don't have any cards yet. Add your first one to continue."),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '+ Add card' })).toBeOnTheScreen();
  });

  it.each([
    [
      'CA-RF47-31',
      'un fallo del backend',
      new Error('boom'),
      "We couldn't load your cards. Please try again in a few minutes.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al cargar avisa en inglés y deja reintentar', async (_id, _c, failure, text) => {
    cardsMock.mockRejectedValueOnce(failure);
    await toCards();

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    await fireEvent.press(button('Try again'));

    expect(await screen.findByRole('button', { name: VISA_OPTION })).toBeOnTheScreen();
  });

  it('CA-RF47-31 la tasa se dice en inglés, con coma decimal, y el nombre de la tarjeta no se traduce', async () => {
    await toCards();

    expect(await screen.findByRole('button', { name: VISA_OPTION })).toBeOnTheScreen();
    expect(screen.getByText('Yearly rate 29,21 %')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(flat()).not.toContain('E.A.');
  });
});

describe('Tarjeta nueva desde el registro', () => {
  async function openSheet() {
    await toCards();
    await fireEvent.press(await screen.findByRole('button', { name: '+ Add card' }));
    await screen.findByText('New card');
  }
  const save = () => theSheet().getByRole('button', { name: 'Save card' });
  const fill = async (nickname: string, rate: string) => {
    await fireEvent.changeText(screen.getByLabelText('Nickname'), nickname);
    await fireEvent.changeText(screen.getByLabelText('Yearly rate'), rate);
  };

  it('CA-RF47-32 los campos, los ejemplos y los botones de la hoja están en inglés', async () => {
    await openSheet();

    expect(screen.getByLabelText('Nickname')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('E.g. Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByLabelText('Yearly rate')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('E.g. 24%')).toBeOnTheScreen();
    expect(
      screen.getByRole('switch', { name: 'No interest on 1-installment purchases' }),
    ).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it.each([
    ['sin alias', '', '24', 'Enter a nickname for your card.'],
    [
      'con un alias de 51 letras',
      'x'.repeat(51),
      '24',
      "The nickname can't be longer than 50 characters.",
    ],
    [
      'sin tasa',
      'Nu',
      '',
      "Enter the interest rate. If your card doesn't charge interest, enter 0.",
    ],
    ['con una tasa de 101', 'Nu', '101', "The rate can't be more than 100."],
  ])('CA-RF47-32 al guardar %s avisa en inglés', async (_case, nickname, rate, notice) => {
    await openSheet();
    await fill(nickname, rate);

    await fireEvent.press(save());

    expect(screen.getByRole('alert')).toHaveTextContent(notice);
    expect(createCardMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      'CA-RF47-22',
      'un alias repetido',
      withCode(409, 'CARD_ALREADY_EXISTS'),
      'You already have a card with that nickname. Choose another one.',
    ],
    [
      'CA-RF47-22',
      'un guardado todavía en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your card is still being saved. Wait a few seconds and try again.',
    ],
    [
      'CA-RF47-20',
      'un caso sin texto propio',
      unknown(),
      "We couldn't save your card. Check the details and try again.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s la hoja avisa en inglés y conserva lo escrito', async (_id, _c, failure, text) => {
    createCardMock.mockRejectedValue(failure);
    await openSheet();
    await fill('Nu', '24');
    await toggle('No interest on 1-installment purchases');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(text, { exact: true });
    expect(screen.getByLabelText('Nickname').props.value).toBe('Nu');
    expect(save()).toBeEnabled();
  });
});

describe('Cuotas y cuota estimada', () => {
  it('CA-RF47-33 las opciones, el mes del primer pago y la tarjeta elegida están en inglés', async () => {
    await toInstallments();

    expect(screen.getByText('Visa Bancolombia · Yearly rate 29,21 %')).toBeOnTheScreen();
    for (const name of [
      '1 installment',
      '3 installments',
      '6 installments',
      '12 installments',
      'Other',
    ]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByText('In which month do you pay the first installment?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
  });

  it('CA-RF47-15 el selector del mes del primer pago dice el mes y las flechas en inglés', async () => {
    await toInstallments();

    expect(screen.getByText('September 2026')).toBeOnTheScreen();
    await fireEvent.press(button('Next month'));
    expect(screen.getByText('October 2026')).toBeOnTheScreen();
    await fireEvent.press(button('Previous month'));
    await fireEvent.press(button('Previous month'));
    expect(screen.getByText('August 2026')).toBeOnTheScreen();
  });

  it('CA-RF47-33 con otro número, el campo y su aviso de rango están en inglés', async () => {
    await toInstallments();
    await fireEvent.press(button('Other'));

    expect(screen.getByPlaceholderText('Number of installments')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Number of installments'), '61');

    expect(screen.getByRole('alert')).toHaveTextContent('Choose from 1 to 60 installments.');
  });

  it('CA-RF47-33 mientras calcula la cuota lo dice en inglés', async () => {
    previewMock.mockReturnValue(pending<ReturnType<typeof installmentOf>>().promise);

    await toInstallments();

    expect(screen.getByLabelText('Calculating your installment')).toBeOnTheScreen();
    expect(screen.getByText('Calculating your installment')).toBeOnTheScreen();
  });

  it('CA-RF47-33 la cuota estimada y su nota están en inglés, con el monto igual que en español', async () => {
    await toInstallments();
    await fireEvent.press(button('12 installments'));
    await wait(400);

    expect(screen.getByText('Estimated installment')).toBeOnTheScreen();
    expect(screen.getByText('$ 119.802 x 12')).toBeOnTheScreen();
    expect(screen.getByText(NOTE)).toBeOnTheScreen();
    expect(flat()).not.toMatch(SPANISH_MARKS);
  });

  it('CA-RF47-33 con 1 cuota sin interés lo dice en inglés', async () => {
    previewMock.mockResolvedValue(
      installmentOf(80000, '2026-09', { interestFreeSingleInstallment: true }),
    );

    await toInstallments('Amex, Yearly rate 24,21 %', '80000');

    expect(
      await screen.findByText('1 installment: single payment, no interest.'),
    ).toBeOnTheScreen();
  });

  it.each([
    [
      'CA-RF47-33',
      'un fallo del backend',
      new Error('boom'),
      "We couldn't calculate your installment. Please try again.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al calcular avisa en inglés y deja reintentar', async (_id, _c, failure, text) => {
    previewMock.mockRejectedValueOnce(failure);
    await toInstallments();

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    await fireEvent.press(button('Try again'));

    expect(await screen.findByText('Estimated installment')).toBeOnTheScreen();
  });

  it('CA-RF47-22 si la tarjeta ya no existe, al calcular lo dice en inglés', async () => {
    previewMock.mockRejectedValue(withCode(404, 'CARD_NOT_FOUND'));

    await toInstallments();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This card no longer exists. Go back and choose another one.',
    );
  });
});

describe('Resumen y guardado de la compra', () => {
  it('CA-RF47-34 las filas de la tarjeta, sus valores y la nota de la cuota están en inglés', async () => {
    await toPurchaseSummary();

    expect(flat()).toContain('Amount $ 1.254.700');
    expect(flat()).toContain('Category Food');
    expect(flat()).toContain('Method Credit card');
    expect(flat()).toContain('Card Visa Bancolombia');
    expect(flat()).toContain('Installments 12 installments');
    expect(flat()).toContain('Estimated installment $ 119.802');
    expect(flat()).toContain('First payment October 2026');
    expect(flat()).toContain('Last payment September 2027');
    expect(flat()).toContain('Date Today');
    expect(screen.getByText(NOTE)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(flat()).not.toMatch(SPANISH_MARKS);
  });

  it('CA-RF47-35 al guardar una compra a 12 cuotas confirma con la frase completa en inglés', async () => {
    await toPurchaseSummary();

    await fireEvent.press(button('Save'));

    expect(await screen.findByText('All set!')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'We recorded your $ 1.254.700 purchase in Food with Visa Bancolombia, split into 12 installments of $ 119.802.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  });

  it('CA-RF47-35 con 1 cuota confirma en singular', async () => {
    previewMock.mockResolvedValue(
      installmentOf(80000, '2026-09', { interestFreeSingleInstallment: true }),
    );
    buyMock.mockResolvedValue(purchaseOf({ value: 80000, installments: 1, installment: 80000 }));
    await toInstallments('Amex, Yearly rate 24,21 %', '80000');
    await toSummary();
    expect(flat()).toContain('Installments 1 installment ');

    await fireEvent.press(button('Save'));

    expect(
      await screen.findByText(
        'We recorded your $ 80.000 purchase in Food with Amex, paid in 1 installment of $ 80.000.',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-37 sin nota se ve "Food" y se envía como descripción el nombre del backend, una sola vez', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buyMock.mockReturnValue(response.promise);
    await toPurchaseSummary();
    expect(flat()).toContain('Category Food');
    const save = button('Save');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(purchaseOf()));

    expect(await screen.findByText(/purchase in Food with/)).toBeOnTheScreen();
    expect(buyMock).toHaveBeenCalledTimes(1);
    expect(buyMock).toHaveBeenCalledWith(
      VISA_ID,
      {
        description: 'Alimentación',
        categoryId: 'c-food',
        value: 1254700,
        installments: 12,
        firstPayment: '2026-10',
        date: '2026-09-17',
      },
      expect.stringMatching(UUID),
    );
  });

  it.each([
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
    [
      'CA-RF47-20',
      'un caso sin texto propio',
      unknown(),
      "We couldn't save your purchase. Check the details and try again.",
    ],
    [
      'CA-RF47-22',
      'un guardado todavía en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your purchase is still being saved. Wait a few seconds and try again.',
    ],
    [
      'CA-RF47-22',
      'una tarjeta que ya no existe',
      withCode(404, 'CARD_NOT_FOUND'),
      'This card no longer exists. Go back and choose another one.',
    ],
    [
      'CA-RF47-22',
      'una categoría que ya no existe',
      withCode(404, 'CATEGORY_NOT_FOUND'),
      'This category no longer exists. Go back and choose another one.',
    ],
    [
      'CA-RF47-22',
      'un 404 que no dice qué falta',
      withCode(404, ''),
      'The card or category you chose no longer exists. Go back and choose another one.',
    ],
  ])('%s ante %s al guardar la compra avisa en inglés y conserva el resumen', async (...row) => {
    const [, , failure, notice] = row;
    buyMock.mockRejectedValueOnce(failure);
    await toPurchaseSummary();

    await fireEvent.press(button('Save'));

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
    expect(flat()).toContain('Installments 12 installments');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});
