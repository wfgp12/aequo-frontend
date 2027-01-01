import CashAdvance from '@/app/cash-advance';
import {
  createCashAdvance,
  getInstallmentPreview,
  listCards,
  type CreditPurchase,
} from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AMEX_T, installmentOf, purchaseOf, VISA_ID, VISA_T } from './helpers/card-purchase';
import { button, pending, textsInOrder, UUID } from './helpers/cards';
import { NETWORK_EN, SPANISH_MARKS, useSeptemberClock } from './helpers/english';
import { expectNoDoubtAfter, unknown, withCode } from './helpers/errors';
import { expectInWindow } from './helpers/feedback';

// Avance en efectivo en inglés (criteria/08-languages-part-2.md). Hoy es el 17 de septiembre de 2026; el backend se
// simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createCashAdvance: jest.fn(),
}));

const saveMock = jest.mocked(createCashAdvance);
const NOTE = 'This counts as money received, not as your own income.';

beforeEach(() => {
  useSeptemberClock();
  jest.mocked(listCards).mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  jest.mocked(getInstallmentPreview).mockReset().mockResolvedValue(installmentOf(47000, '2027-08'));
  saveMock.mockReset().mockResolvedValue(purchaseOf({ installments: 12, installment: 47000 }));
});

afterEach(() => {
  jest.useRealTimers();
});

const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });
const next = () => fireEvent.press(button('Next'));
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};

async function toCards() {
  await render(<CashAdvance />);
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '50000000');
  await next();
  await screen.findByText('Amex');
}

async function toInstallments() {
  await toCards();
  await fireEvent.press(screen.getByText('Visa Bancolombia'));
  await screen.findByText('How many installments?');
  await wait(0);
}

async function toSummary(installments: 1 | 12 = 12) {
  await toInstallments();
  if (installments !== 1) {
    await fireEvent.press(button('12 installments'));
    await wait(400);
  }
  await next();
  await screen.findByText('When was it?');
  await next();
  await screen.findByText('Want to add a note?');
}

const save = () => fireEvent.press(button('Save'));

describe('Pasos del avance', () => {
  it('CA-RF47-73 el título y la pregunta del monto están en inglés', async () => {
    await render(<CashAdvance />);

    texts('Cash advance', 'How much money do you need?');
    expect(button('Next')).toBeOnTheScreen();
  });

  it('CA-RF47-73 la pregunta de la tarjeta está en inglés', async () => {
    await toCards();

    texts('Which card do you need the advance from?');
  });

  it('CA-RF47-73 el resumen avisa que es dinero recibido y no queda nada en español', async () => {
    await toSummary();

    texts('Cash advance', 'Summary', NOTE, '12 installments');
    expect(textsInOrder().join(' ')).not.toMatch(SPANISH_MARKS);
  });
});

describe('Confirmación y errores', () => {
  it.each([
    [
      1,
      'We recorded your $ 500.000 cash advance with Visa Bancolombia, paid in 1 installment of $ 500.000.',
    ],
    [
      12,
      'We recorded your $ 500.000 cash advance with Visa Bancolombia, split into 12 installments of $ 47.000.',
    ],
  ] as const)(
    'CA-RF47-74 a %i cuotas confirma completo en inglés',
    async (installments, phrase) => {
      saveMock.mockResolvedValue(
        purchaseOf({ installments, installment: installments === 1 ? 500000 : 47000 }),
      );
      await toSummary(installments);

      await save();

      expect(await screen.findByText(phrase)).toBeOnTheScreen();
      texts('All set!', NOTE);
      expect(button('Done')).toBeOnTheScreen();
    },
  );

  it('CA-RF47-46 con doble toque guarda un solo avance, sin descripción si no se escribió', async () => {
    const response = pending<CreditPurchase>();
    saveMock.mockReturnValue(response.promise);
    await toSummary();
    const saveButton = button('Save');

    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);
    await act(async () => response.resolvePromise(purchaseOf()));

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock.mock.calls[0][0]).toBe(VISA_ID);
    expect(saveMock.mock.calls[0][1]).toStrictEqual({
      value: 500000,
      installments: 12,
      firstPayment: '2026-09',
      date: '2026-09-17',
    });
    expect(saveMock.mock.calls[0][2]).toMatch(UUID);
  });

  it.each([
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your cash advance is still being saved. Wait a few seconds and try again.',
    ],
    ['falla', unknown(), "We couldn't save your cash advance. Check the details and try again."],
    [
      'la tarjeta ya no existe',
      withCode(404, 'CARD_NOT_FOUND'),
      'This card no longer exists. Go back and choose another one.',
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-74 si %s, avisa en inglés', async (_case, failure, notice) => {
    saveMock.mockRejectedValue(failure);
    await toSummary();

    await save();

    await expectInWindow(notice);
    expectNoDoubtAfter(failure);
  });
});
