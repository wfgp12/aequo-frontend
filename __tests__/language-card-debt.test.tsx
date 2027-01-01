import Cards from '@/app/cards';
import { registerSessionHandler } from '@/lib/api/authenticated';
import { createCard, listCards, updateCard } from '@/lib/api/cards';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  cardRequested,
  renderDetail,
  serveDetail,
  TECHNICAL_OF_DETAIL,
} from './helpers/card-detail';
import { VISA, withDebtData } from './helpers/cards-data';
import { button, textOfScreen, textsInOrder, theSheet } from './helpers/cards';
import { SPANISH_MARKS, useSeptemberClock } from './helpers/english';
import { resetRouter } from './helpers/router-mock';
import { expectAmount } from './helpers/amount';

// Cupo, días y deuda de las tarjetas, en inglés y con lenguaje cotidiano (criteria/05-card-debt.md, CA-RF48-F29 y
// F30). Hoy es el 17 de septiembre de 2026; el backend se simula en el borde del adaptador y el resumen de deuda por
// `fetch`.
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

const fetchMock = jest.fn();
const WITH_DATA = withDebtData(VISA, {
  creditLimit: 2500000,
  cutoffDay: 15,
  paymentDay: 28,
  availableCredit: 1265432.11,
  nextPayment: { amount: 310000.4, date: '2026-10-28' },
});
const reply = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: 'x',
  json: async () => body,
});

beforeEach(() => {
  useSeptemberClock();
  resetRouter();
  serveDetail();
  jest.mocked(listCards).mockReset().mockResolvedValue([WITH_DATA]);
  jest.mocked(createCard).mockReset().mockResolvedValue(WITH_DATA);
  jest.mocked(updateCard).mockReset().mockResolvedValue(WITH_DATA);
  fetchMock
    .mockReset()
    .mockResolvedValue(reply(200, { cards: 2428233.68, loans: 0, total: 2428233.68 }));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
    onSessionRejected: jest.fn(),
  });
});
afterEach(() => {
  jest.useRealTimers();
  registerSessionHandler(null);
});

const FIELDS = ['Credit limit (optional)', 'Statement day (optional)', 'Payment day (optional)'];

describe('Mis tarjetas en inglés', () => {
  async function show() {
    await render(<Cards />);
    await screen.findByText('Visa Bancolombia');
  }

  it('CA-RF48-F29 el total, la fila y su nombre accesible salen en inglés', async () => {
    await show();

    expect(await screen.findByText('Total card debt')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByText('$ 2.428.234')).toBeOnTheScreen());
    expect(screen.getByText('$ 1.234.568')).toBeOnTheScreen();
    expect(
      button('Visa Bancolombia, Yearly rate 29,21 %, Debt $ 1.234.568, Statement 15 · Payment 28'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Statement 15 · Payment 28')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(SPANISH_MARKS);
    expect(textOfScreen()).not.toMatch(/Corte|Pago \d|Deuda/);
  });

  it('CA-RF48-F29 mientras el total carga y si falla, avisa en inglés', async () => {
    let giveUp: (value: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (giveUp = resolve)));
    await show();

    expect(await screen.findByLabelText('Loading your card debt')).toBeOnTheScreen();
    giveUp(
      reply(500, {
        message: 'Error interno del servidor',
        code: 'INTERNAL_ERROR',
        statusCode: 500,
      }),
    );

    expect(await screen.findByText("We couldn't load your card debt.")).toBeOnTheScreen();
    expect(button('Try again')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(SPANISH_MARKS);
    expect(textOfScreen()).not.toMatch(/Error interno|INTERNAL_ERROR/);
  });

  it('CA-RF48-F29 la hoja «New card» trae los tres campos y el aviso del día, en inglés', async () => {
    await show();
    await fireEvent.press(button('+ Add card'));
    await screen.findByText('New card');

    for (const label of FIELDS) expect(theSheet().getByLabelText(label)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Nickname'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Yearly rate'), '20');
    await fireEvent.changeText(screen.getByLabelText('Statement day (optional)'), '32');
    await fireEvent.press(button('Save card'));

    expect(await screen.findByText('The day must be between 1 and 31.')).toBeOnTheScreen();
    expect(jest.mocked(createCard)).not.toHaveBeenCalled();
    expect(textOfScreen()).not.toMatch(/Cupo|Día de|El día debe/);
  });
});

describe('Detalle de la tarjeta en inglés', () => {
  async function show() {
    cardRequested()
      .mockReset()
      .mockResolvedValue({ ...WITH_DATA });
    await renderDetail();
    await screen.findByRole('button', { name: 'Edit card' });
  }

  it('CA-RF48-F29 la deuda, el cupo, el próximo pago y los días salen en inglés', async () => {
    await show();

    for (const text of [
      'Total debt',
      '$ 1.234.568',
      'Available credit (estimated)',
      '$ 1.265.432',
      'Estimated next payment',
      '$ 310.000 · October 28',
      'Statement 15 · Payment 28',
    ])
      expect(screen.getByText(text)).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.join(' ')).not.toMatch(SPANISH_MARKS);
    expect(texts.join(' ')).not.toMatch(/Deuda|Cupo|Próximo|Corte| de octubre/);
  });

  it('CA-RF48-F29 la hoja de editar trae los campos con lo guardado, en inglés', async () => {
    await show();
    await fireEvent.press(button('Edit card'));
    await screen.findByText('Save card');

    for (const label of FIELDS) expect(theSheet().getByLabelText(label)).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Credit limit (optional)'), '$ 2.500.000,00');
    expect(screen.getByLabelText('Statement day (optional)')).toHaveDisplayValue('15');
    expect(screen.getByLabelText('Payment day (optional)')).toHaveDisplayValue('28');
  });
});

describe('Lenguaje cotidiano', () => {
  it('CA-RF48-F30 ni la lista con falla del total ni el detalle completo muestran nombres técnicos', async () => {
    fetchMock.mockResolvedValue(
      reply(500, { message: 'creditLimit totalDebt', code: 'INTERNAL_ERROR', statusCode: 500 }),
    );
    await render(<Cards />);
    await screen.findByText("We couldn't load your card debt.");
    const list = textOfScreen();
    await screen.unmount();
    cardRequested()
      .mockReset()
      .mockResolvedValue({ ...WITH_DATA });
    await renderDetail();
    await screen.findByRole('button', { name: 'Edit card' });
    const detail = textOfScreen();

    for (const text of [list, detail]) {
      expect(text).not.toMatch(TECHNICAL_OF_DETAIL);
      expect(text).not.toMatch(
        /creditLimit|totalDebt|nextPayment|availableCredit|cutoffDay|paymentDay|INTERNAL_ERROR/,
      );
    }
  });
});
