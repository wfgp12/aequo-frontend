import { ApiError, NetworkError } from '@/lib/api/client';
import { listCards, createCashAdvance, createPurchase, type CreditPurchase } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { cashAdvanceToTheSummary } from './helpers/cash-advance';
import {
  AMEX_ID,
  AMEX_T,
  back,
  purchaseOf,
  installmentOf,
  leaveClock,
  selectInstallments,
  selectCard,
  writeValue,
  wait,
  toDate,
  toSummary,
  monthNext,
  OPTION,
  flat,
  TECHNICAL,
  TEXT,
  useClock,
  VISA_ID,
  VISA_T,
} from './helpers/card-purchase';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
  ERROR_ALERT,
  expectNoDoubtAfter,
} from './helpers/errors';
import { button, pending, NETWORK, UUID } from './helpers/cards';

// Guardar el avance en efectivo desde el resumen (criteria/05-compra-con-tarjeta.md, CA-RF28-F08 a F13). El backend
// se simula en el borde de los adaptadores; hoy es el 19 de noviembre de 2026.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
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
const advance = jest.mocked(createCashAdvance);
const buy = jest.mocked(createPurchase);
const transaction = jest.mocked(createTransaction);

const cashAdvanceOf = (partial: Partial<CreditPurchase> = {}) =>
  purchaseOf({
    type: 'CASH_ADVANCE',
    categoryId: null as never,
    description: 'Avance en efectivo',
    value: 500000,
    installments: 6,
    firstPayment: '2026-12',
    lastPaymentMonth: '2027-05',
    installment: 89741.0851,
    ...partial,
  });

const BODY_OF_CASH_ADVANCE = {
  value: 500000,
  installments: 6,
  firstPayment: '2026-12',
  date: '2026-11-19',
};

const body = (n = 0) => advance.mock.calls[n][1];
const key = (n = 0) => advance.mock.calls[n][2];
const save = () => screen.getByText('Guardar');
const hasSave = () => screen.queryByText('Guardar') !== null;

beforeEach(() => {
  useClock();
  mockBack.mockClear();
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  advance.mockReset().mockResolvedValue(cashAdvanceOf());
  buy.mockReset();
  transaction.mockReset();
});

afterEach(() => {
  leaveClock();
});

describe('Guardar el avance: lo que se envía', () => {
  it('CA-RF28-F08 "Guardar" envía el avance con la tarjeta, las cuotas y el primer pago, una sola vez, con una clave UUID, sin categoría y sin crear una compra ni un movimiento', async () => {
    await cashAdvanceToTheSummary();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(advance).toHaveBeenCalledTimes(1);
    expect(advance).toHaveBeenCalledWith(
      VISA_ID,
      BODY_OF_CASH_ADVANCE,
      expect.stringMatching(UUID),
    );
    expect(Object.keys(body()).sort()).toEqual(['date', 'firstPayment', 'installments', 'value']);
    expect(typeof body().value).toBe('number');
    expect(typeof body().installments).toBe('number');
    expect(buy).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('CA-RF28-F08 envía lo elegido: la otra tarjeta, el valor, las cuotas, el mes y la fecha de ayer', async () => {
    await cashAdvanceToTheSummary({
      card: OPTION.amex,
      value: '120000',
      installments: 12,
      months: 2,
      yesterday: true,
    });

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(advance).toHaveBeenCalledWith(
      AMEX_ID,
      { value: 120000, installments: 12, firstPayment: '2027-01', date: '2026-11-18' },
      expect.stringMatching(UUID),
    );
  });

  it.each([
    ['vacía', undefined],
    ['solo con espacios', '    '],
  ])('CA-RF28-F09 con la nota %s el cuerpo no lleva "descripcion"', async (_case, note) => {
    await cashAdvanceToTheSummary();
    if (note !== undefined) await fireEvent.changeText(screen.getByLabelText('Nota'), note);

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(body()).not.toHaveProperty('description');
    expect(body()).toEqual(BODY_OF_CASH_ADVANCE);
  });

  it.each([
    ['con espacios en los extremos', '  Arreglo del carro  ', 'Arreglo del carro'],
    ['de 200 caracteres', 'x'.repeat(200), 'x'.repeat(200)],
  ])('CA-RF28-F09 con la nota %s envía la descripción "%s"', async (_case, note, expected) => {
    await cashAdvanceToTheSummary();
    await fireEvent.changeText(screen.getByLabelText('Nota'), note);

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(body()).toEqual({ ...BODY_OF_CASH_ADVANCE, description: expected });
  });
});

describe('Guardar el avance: el resultado', () => {
  it('CA-RF28-F10 ve "¡Listo!" con el avance, la cuota de la respuesta del guardado y la aclaración del dinero recibido, y "Listo" cierra la pantalla', async () => {
    // La vista previa dijo 89.000 y el guardado respondió 89.741: manda la respuesta del guardado
    await cashAdvanceToTheSummary({ response: installmentOf(89000.2, '2027-05') });

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(flat()).toContain(
      'Registramos tu avance de $ 500.000 con Visa Bancolombia, a 6 cuotas de $ 89.741. Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
    );
    expect(flat()).not.toContain('89.000');

    await fireEvent.press(button('Listo'));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('CA-RF28-F11 mientras guarda "Guardar" muestra un indicador, "Guardar" y "Atrás" no se pueden tocar y el doble toque envía una sola solicitud', async () => {
    const response = pending<CreditPurchase>();
    advance.mockReturnValue(response.promise);
    await cashAdvanceToTheSummary();
    const buttonSave = button('Guardar');

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(advance).toHaveBeenCalledTimes(1);
    expect(hasSave()).toBe(false);
    expect(buttonSave).toBeDisabled();
    expect(button('Atrás')).toBeDisabled();

    await act(async () => response.resolvePromise(cashAdvanceOf()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(advance).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no hay conexión', new NetworkError(), NETWORK],
    ['responde 400', new ApiError(400, 'valor debe ser mayor que 0'), TEXT.errorCashAdvance],
    [
      'responde 422',
      new ApiError(422, 'La clave ya se usó con otro cuerpo'),
      TEXT.errorCashAdvance,
    ],
    ['responde 500', new ApiError(500, 'Internal server error'), TEXT.errorCashAdvance],
    ['responde 409', new ApiError(409, 'Todavía se está procesando'), TEXT.processingCashAdvance],
    [
      'responde 404 "Tarjeta no encontrada"',
      new ApiError(404, 'Tarjeta no encontrada'),
      TEXT.cardAlreadyDoesNotExist,
    ],
  ])(
    'CA-RF28-F12 cuando %s ve el mensaje, el resumen queda intacto y al volver a tocar "Guardar" usa la misma clave y el mismo cuerpo',
    async (_case, failure, message) => {
      advance.mockRejectedValueOnce(failure);
      await cashAdvanceToTheSummary();

      await fireEvent.press(save());

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('alert', { name: message })).toBeOnTheScreen();
      expectNoDoubtAfter(failure);
      expect(flat()).not.toMatch(TECHNICAL);
      expect(flat()).not.toContain(failure.message);
      expect(flat()).toContain('Valor $ 500.000');
      expect(flat()).toContain('Cuotas 6 cuotas');
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
      expect(hasSave()).toBe(true);

      await fireEvent.press(save());

      await screen.findByText('¡Listo!');
      expect(advance).toHaveBeenCalledTimes(2);
      expect(key(1)).toMatch(UUID);
      expect(key(1)).toBe(key(0));
      expect(body(1)).toEqual(body(0));
    },
  );

  it('CA-RF28-F12 ante un 401 el resumen no muestra un aviso de error propio', async () => {
    advance.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await cashAdvanceToTheSummary();

    await fireEvent.press(save());
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorCashAdvance)).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });
});

describe('Guardar el avance: la clave de idempotencia', () => {
  async function withAFirstFailure(options: Parameters<typeof cashAdvanceToTheSummary>[0] = {}) {
    // Un rechazo claro: tras un envío sin confirmar la clave ya no cambia (criteria/16, CA-RF06-148)
    advance.mockRejectedValueOnce(new ApiError(400, 'x'));
    await cashAdvanceToTheSummary(options);
    await fireEvent.press(save());
    await screen.findByText(TEXT.errorCashAdvance);
  }

  async function saveOfNew() {
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(advance).toHaveBeenCalledTimes(2);
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
  }

  it('CA-RF28-F13 si cambia la nota tras el fallo, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await fireEvent.changeText(screen.getByLabelText('Nota'), 'Arreglo del carro');
    await saveOfNew();

    expect(body(1)).toEqual({ ...body(0), description: 'Arreglo del carro' });
  });

  it('CA-RF28-F13 si cambia la fecha tras el fallo, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await fireEvent.press(back());
    await fireEvent.press(await screen.findByRole('button', { name: 'Ayer' }));
    await toSummary();
    await saveOfNew();

    expect(body(1)).toEqual({ ...body(0), date: '2026-11-18' });
  });

  it('CA-RF28-F13 si cambia las cuotas tras el fallo, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await fireEvent.press(back());
    await screen.findByText('¿Cuándo fue?');
    await fireEvent.press(back());
    await screen.findByText('¿Cuántas cuotas?');
    await selectInstallments(12);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).installments).toBe(6);
    expect(body(1).installments).toBe(12);
  });

  it('CA-RF28-F13 si cambia el mes tras el fallo, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await fireEvent.press(back());
    await screen.findByText('¿Cuándo fue?');
    await fireEvent.press(back());
    await screen.findByText('¿Cuántas cuotas?');
    await monthNext();
    await wait(400);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).firstPayment).toBe('2026-12');
    expect(body(1).firstPayment).toBe('2027-01');
  });

  it('CA-RF28-F13 si cambia la tarjeta tras el fallo, la nueva llamada lleva otra clave y la tarjeta nueva', async () => {
    await withAFirstFailure();

    for (const step of [
      '¿Cuándo fue?',
      '¿Cuántas cuotas?',
      '¿Con cuál tarjeta necesitas el avance?',
    ]) {
      await fireEvent.press(back());
      await screen.findByText(step);
    }
    await selectCard(OPTION.amex);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(advance.mock.calls[0][0]).toBe(VISA_ID);
    expect(advance.mock.calls[1][0]).toBe(AMEX_ID);
  });

  it('CA-RF28-F13 si cambia el valor tras el fallo, la nueva llamada lleva otra clave y el valor nuevo', async () => {
    await withAFirstFailure();

    for (const step of [
      '¿Cuándo fue?',
      '¿Cuántas cuotas?',
      '¿Con cuál tarjeta necesitas el avance?',
      '¿Cuánto dinero necesitas?',
    ]) {
      await fireEvent.press(back());
      await screen.findByText(step);
    }
    await writeValue('750000');
    await screen.findByRole('button', { name: OPTION.visa });
    await selectCard(OPTION.visa);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).value).toBe(500000);
    expect(body(1).value).toBe(750000);
  });

  it('CA-RF28-F13 otro avance idéntico registrado más tarde lleva otra clave', async () => {
    const first = await cashAdvanceToTheSummary();
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    await first.unmount();

    await cashAdvanceToTheSummary();
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');

    expect(advance).toHaveBeenCalledTimes(2);
    expect(body(1)).toEqual(body(0));
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
  });
});

// criteria/08-codigos-de-error.md
describe('Guardar el avance: códigos de error', () => {
  async function fail(failure: Error) {
    advance.mockRejectedValueOnce(failure);
    await cashAdvanceToTheSummary();
    await fireEvent.press(save());
    const alert = await screen.findByRole('alert', ERROR_ALERT);
    expectNoDoubtAfter(failure);
    return alert;
  }

  async function retry() {
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(advance).toHaveBeenCalledTimes(2);
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar y reintenta con la misma clave', async () => {
    const alert = await fail(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(TEXT.processingCashAdvance);
    await retry();
    expect(key(1)).toBe(key(0));
  });

  it('CA-RNF04-08 si la clave ya se usó avisa que puede estar guardado y el siguiente intento lleva otra clave', async () => {
    advance.mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await cashAdvanceToTheSummary();
    await fireEvent.press(save());

    expect(
      await screen.findByRole('alert', {
        name: 'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorCashAdvance)).toBeNull();
    await retry();
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
  });

  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA dice que la tarjeta ya no existe, sin depender del message', async () => {
    const alert = await fail(withCode(404, 'CARD_NOT_FOUND', 'otro texto'));

    expect(alert).toHaveTextContent(TEXT.cardAlreadyDoesNotExist);
    expect(flat()).not.toContain('otro texto');
  });

  it.each(['Not Found', 'Categoría no encontrada'])(
    'CA-RNF04-13 con un 404 sin code (mensaje "%s") dice que la tarjeta ya no existe',
    async (message) => {
      const alert = await fail(new ApiError(404, message));

      expect(alert).toHaveTextContent(TEXT.cardAlreadyDoesNotExist);
      expect(flat()).not.toContain(message);
    },
  );

  it('CA-RNF04-15 una dirección que no existe muestra el texto general', async () => {
    const alert = await fail(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorCashAdvance);
    expect(flat()).not.toContain('ya no existe');
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor',
    async (_id, _code, failure) => {
      const alert = await fail(failure);

      expect(alert).toHaveTextContent(TEXT.errorCashAdvance);
      expect(flat()).not.toContain(failure.message);
    },
  );

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y debajo el action', async () => {
    const alert = await fail(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    await retry();
  });
});
