import NewTransaction from '@/app/new-transaction';
import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  createCard,
  listCards,
  getInstallmentPreview,
  createPurchase,
  type Card,
} from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  FOOD,
  AMEX_T,
  leaveClock,
  writeValue,
  toMethod,
  OPTION,
  TECHNICAL,
  TEXT,
  useClock,
  VISA_T,
  empty,
} from './helpers/card-purchase';
import { createServerOfCards } from './helpers/cards-data';
import { button, pending, NETWORK, textOfScreen, UUID, backFromSheet } from './helpers/cards';
import { expectAmount } from './helpers/amount';

// Registro de un egreso con tarjeta, primera parte: elegir la tarjeta
// (criteria/05-compra-con-tarjeta.md, CA-RF26-F01, F03 a F10 y F26). El backend se simula en el borde de los
// adaptadores; la fecha está fija en el 19 de noviembre de 2026.
const mockBack = jest.fn();
let mockType = 'EXPENSE';

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: mockType }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
  createCashAdvance: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const listMock = jest.mocked(listCards);
const createMock = jest.mocked(createCard);
const installmentPreview = jest.mocked(getInstallmentPreview);
const buy = jest.mocked(createPurchase);
const transaction = jest.mocked(createTransaction);
const categories = jest.mocked(listCategories);

const add = () => button('+ Agregar tarjeta');
const hasAdd = () => screen.queryByRole('button', { name: '+ Agregar tarjeta' }) !== null;

async function toTheMethodYCard() {
  await render(<NewTransaction />);
  await toMethod();
  await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));
}

async function showCards(cards: Card[] = [AMEX_T, VISA_T]) {
  const server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(server.createMock);
  await toTheMethodYCard();
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
  return server;
}

beforeEach(() => {
  useClock();
  mockType = 'EXPENSE';
  mockBack.mockClear();
  categories.mockReset().mockResolvedValue([FOOD]);
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  createMock.mockReset();
  installmentPreview.mockReset().mockResolvedValue({
    installment: 1254700,
    lastPaymentMonth: '2026-11',
    appliedEffectiveAnnualRate: 0.2921,
    interestFreeSingleInstallment: false,
  });
  buy.mockReset();
  transaction.mockReset().mockResolvedValue({} as never);
});

afterEach(() => {
  leaveClock();
});

describe('Registro con tarjeta: entrada y orden de los pasos', () => {
  it('CA-RF26-F01 al tocar "Tarjeta crédito" ve "¿Con cuál tarjeta fue?", sin aviso, sin la fecha y sin crear ningún movimiento', async () => {
    await toTheMethodYCard();

    expect(await screen.findByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(screen.queryByText(/se podrán registrar muy pronto/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('¿Cuándo fue?')).toBeNull();
    expect(screen.queryByText('¿Cómo pagaste?')).toBeNull();
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
    ['Transferencia', 'TRANSFER'],
  ])(
    'CA-RF26-F03 con "%s" no se pide tarjeta ni cuotas y al guardar se crea un movimiento, no una compra',
    async (label, method) => {
      await render(<NewTransaction />);
      await toMethod('45000');

      await fireEvent.press(screen.getByLabelText(label));

      expect(await screen.findByText('¿Cuándo fue?')).toBeOnTheScreen();
      expect(screen.getByText('4 de 5')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
      await fireEvent.press(await screen.findByText('Guardar'));
      expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();

      expect(transaction).toHaveBeenCalledTimes(1);
      expect(transaction).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'EXPENSE', amount: 45000, paymentMethod: method }),
        expect.stringMatching(UUID),
      );
      expect(listMock).not.toHaveBeenCalled();
      expect(installmentPreview).not.toHaveBeenCalled();
      expect(buy).not.toHaveBeenCalled();
    },
  );

  it('CA-RF26-F03 en un ingreso no existe "Tarjeta crédito"', async () => {
    mockType = 'INCOME';
    await render(<NewTransaction />);
    await writeValue('1254700');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));

    expect(await screen.findByText('¿Cómo lo recibiste?')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Tarjeta crédito')).toBeNull();
    expect(screen.getByLabelText('Efectivo')).toBeOnTheScreen();
  });
});

describe('Elegir la tarjeta: carga y fallos', () => {
  it('CA-RF26-F04 al llegar pide las tarjetas una sola vez y, mientras no responde, solo se ve el indicador y "Atrás"', async () => {
    const load = pending<Card[]>();
    listMock.mockReturnValue(load.promise);

    await toTheMethodYCard();
    await empty();

    expect(listMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Tarjeta de crédito')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loadingCards)).toBeOnTheScreen();
    expect(hasAdd()).toBe(false);
    expect(screen.queryByRole('button', { name: OPTION.amex })).toBeNull();
    expect(screen.queryByText(TEXT.withoutCards)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Atrás')).toBeOnTheScreen();

    await act(async () => load.resolvePromise([AMEX_T]));

    expect(await screen.findByRole('button', { name: OPTION.amex })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loadingCards)).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['un error del servidor (500)', new ApiError(500, 'x'), TEXT.errorCards],
    ['no hay conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF26-F05 cuando %s avisa, no muestra la lista y "Reintentar" vuelve a consultar',
    async (_case, failure, message) => {
      const second = pending<Card[]>();
      listMock.mockRejectedValueOnce(failure).mockReturnValueOnce(second.promise);

      await toTheMethodYCard();

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(message);
      expect(hasAdd()).toBe(false);
      expect(screen.queryByRole('button', { name: OPTION.amex })).toBeNull();

      await fireEvent.press(button('Reintentar'));

      expect(screen.getByLabelText(TEXT.loadingCards)).toBeOnTheScreen();
      expect(screen.queryByText(message)).toBeNull();
      expect(listMock).toHaveBeenCalledTimes(2);

      await act(async () => second.resolvePromise([AMEX_T, VISA_T]));

      expect(await screen.findByRole('button', { name: OPTION.visa })).toBeOnTheScreen();
    },
  );

  it('CA-RF26-F05 ante un 401 el paso no muestra un aviso de error propio', async () => {
    listMock.mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));

    await toTheMethodYCard();
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    await empty();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorCards)).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  it('CA-RF26-F06 sin tarjetas invita a agregar la primera y no muestra filas ni errores', async () => {
    await showCards([]);

    expect(screen.getByText(TEXT.withoutCards)).toBeOnTheScreen();
    expect(add()).toBeOnTheScreen();
    expect(screen.queryByText(/^Tasa /)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Elegir la tarjeta: la lista', () => {
  it('CA-RF26-F07 muestra una opción por tarjeta con su nombre y su tasa, en el orden recibido, y al final "+ Agregar tarjeta" y "Atrás"', async () => {
    await showCards();

    expect(screen.getByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 24,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    const text = textOfScreen();
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf('Visa Bancolombia'));
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('+ Agregar tarjeta'));
    expect(button('Atrás')).toBeOnTheScreen();
    expect(text).not.toMatch(/disponible|cupo|corte|pago|\$/i);
  });

  it('CA-RF26-F07 no reordena las tarjetas que llegan', async () => {
    listMock.mockResolvedValue([{ ...VISA_T }, { ...AMEX_T }]);
    await toTheMethodYCard();
    await screen.findByText('Amex');

    const text = textOfScreen();
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('Amex'));
  });

  it('CA-RF26-F08 tocar una tarjeta avanza a las cuotas con esa tarjeta, sin enviar nada', async () => {
    await showCards();

    await fireEvent.press(button(OPTION.visa));

    expect(await screen.findByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia · Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(createMock).not.toHaveBeenCalled();
    expect(buy).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('CA-RF26-F10 "Atrás" vuelve al método de pago sin enviar nada y conserva el valor', async () => {
    await showCards();

    await fireEvent.press(button('Atrás'));

    expect(await screen.findByText('¿Cómo pagaste?')).toBeOnTheScreen();
    expect(buy).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(installmentPreview).not.toHaveBeenCalled();

    await fireEvent.press(button('Atrás'));
    await screen.findByText('2 de 5');
    await fireEvent.press(button('Atrás'));

    expect(await screen.findByText('1 de 5')).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 1.254.700,00');
  });

  it('CA-RF26-F10 desde las cuotas "Atrás" vuelve a la lista de tarjetas', async () => {
    await showCards();
    await fireEvent.press(button(OPTION.visa));
    await screen.findByText('¿Cuántas cuotas?');

    await fireEvent.press(button('Atrás'));

    expect(await screen.findByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(buy).not.toHaveBeenCalled();
  });
});

describe('Elegir la tarjeta: agregar una tarjeta sin salir del registro', () => {
  it('CA-RF26-F09 "+ Agregar tarjeta" abre la hoja "Nueva tarjeta" con sus campos', async () => {
    await showCards();

    await fireEvent.press(add());

    expect(await screen.findByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Alias')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tasa de interés E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Compras a 1 cuota sin intereses')).toBeOnTheScreen();
  });

  it('CA-RF26-F09 al crearla la hoja se cierra, la lista se pide otra vez y la tarjeta nueva es una opción más, sin avanzar y con el valor intacto', async () => {
    await showCards();
    await fireEvent.press(add());
    await screen.findByText('Nueva tarjeta');

    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');
    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock).toHaveBeenCalledWith(
      { name: 'Nu', effectiveAnnualRate: 0.2, interestFreeSingleInstallment: false },
      expect.stringMatching(UUID),
    );
    expect(await screen.findByRole('button', { name: 'Nu, Tasa 20 % E.A.' })).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cuántas cuotas?')).toBeNull();
    expect(installmentPreview).not.toHaveBeenCalled();

    await fireEvent.press(button('Nu, Tasa 20 % E.A.'));
    await screen.findByText('¿Cuántas cuotas?');

    expect(installmentPreview).toHaveBeenCalledWith(
      'nueva-3',
      expect.objectContaining({ value: 1254700 }),
    );
  });

  it('CA-RF26-F09 con "Volver" la hoja se cierra sin crear nada y el paso queda igual', async () => {
    await showCards();
    await fireEvent.press(add());
    await screen.findByText('Nueva tarjeta');

    await fireEvent.press(backFromSheet('Nueva tarjeta'));

    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    expect(createMock).not.toHaveBeenCalled();
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: OPTION.visa })).toBeOnTheScreen();
  });

  it('CA-RF26-F09 sin tarjetas también se puede agregar la primera sin salir del registro', async () => {
    await showCards([]);

    await fireEvent.press(add());
    await screen.findByText('Nueva tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');
    await fireEvent.press(button('Guardar tarjeta'));

    expect(await screen.findByRole('button', { name: 'Nu, Tasa 20 % E.A.' })).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.withoutCards)).toBeNull();
    expect(screen.queryByText('¿Cuántas cuotas?')).toBeNull();
  });
});

describe('Elegir la tarjeta: lenguaje y accesibilidad', () => {
  it('CA-RF26-F26 cada tarjeta se anuncia como un botón con su nombre y su tasa juntos y el paso no usa términos técnicos', async () => {
    await showCards();

    expect(screen.getByRole('button', { name: OPTION.amex })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: OPTION.visa })).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(TECHNICAL);
  });

  it.each([
    ['el aviso de error', new ApiError(500, 'x'), TEXT.errorCards],
    ['el aviso sin conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF26-F26 %s se anuncia como alerta y no usa términos técnicos',
    async (_c, failure, message) => {
      listMock.mockRejectedValue(failure);
      await toTheMethodYCard();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(textOfScreen()).not.toMatch(TECHNICAL);
    },
  );

  it('CA-RF26-F26 el estado vacío y el de carga no usan términos técnicos', async () => {
    await showCards([]);

    expect(textOfScreen()).not.toMatch(TECHNICAL);
  });
});
