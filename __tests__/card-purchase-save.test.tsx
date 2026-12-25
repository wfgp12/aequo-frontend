import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  listCards,
  getInstallmentPreview,
  createPurchase,
  type CreditPurchase,
} from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  FOOD,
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
  purchaseToSummary as toSummary,
  reachOnSummary,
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
  CODES_AND_JARGON,
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import { button, pending, NETWORK, UUID } from './helpers/cards';

// Guardar una compra con tarjeta desde el resumen (criteria/05-compra-con-tarjeta.md, CA-RF26-F16 a F25 y la parte de
// los avisos de F26). El backend se simula en el borde de los adaptadores; hoy es el 19 de noviembre de 2026.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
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
const installmentPreview = jest.mocked(getInstallmentPreview);
const buy = jest.mocked(createPurchase);
const transaction = jest.mocked(createTransaction);
const categories = jest.mocked(listCategories);

const TRANSPORT = { ...FOOD, id: 'cat-2', name: 'Transporte' };

const BODY_OF_THE_PURCHASE = {
  description: 'Alimentación',
  categoryId: 'cat-1',
  value: 1254700,
  installments: 12,
  firstPayment: '2026-12',
  date: '2026-11-19',
};

const body = (n = 0) => buy.mock.calls[n][1];
const key = (n = 0) => buy.mock.calls[n][2];
const save = () => screen.getByText('Guardar');
const hasSave = () => screen.queryByText('Guardar') !== null;

beforeEach(() => {
  useClock();
  mockBack.mockClear();
  categories.mockReset().mockResolvedValue([FOOD, TRANSPORT]);
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  buy.mockReset().mockResolvedValue(purchaseOf());
  transaction.mockReset();
});

afterEach(() => {
  leaveClock();
});

describe('Guardar la compra: lo que se envía', () => {
  it('CA-RF26-F16 "Guardar" envía la compra con la tarjeta, las cuotas y el primer pago, una sola vez, con una clave UUID y sin crear un movimiento', async () => {
    await reachOnSummary();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(buy).toHaveBeenCalledWith(VISA_ID, BODY_OF_THE_PURCHASE, expect.stringMatching(UUID));
    expect(Object.keys(body()).sort()).toEqual([
      'categoryId',
      'date',
      'description',
      'firstPayment',
      'installments',
      'value',
    ]);
    expect(typeof body().value).toBe('number');
    expect(typeof body().installments).toBe('number');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('CA-RF26-F16 con "Ayer" la fecha que se envía es la de ayer en YYYY-MM-DD', async () => {
    await reachOnSummary({ yesterday: true });

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(body().date).toBe('2026-11-18');
    expect(body()).toEqual({ ...BODY_OF_THE_PURCHASE, date: '2026-11-18' });
  });

  it('CA-RF26-F16 envía lo elegido: la otra tarjeta, el valor, la categoría y el mes', async () => {
    await reachOnSummary({ card: OPTION.amex, value: '80000', installments: 6, months: 2 });

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(buy).toHaveBeenCalledWith(
      AMEX_ID,
      { ...BODY_OF_THE_PURCHASE, value: 80000, installments: 6, firstPayment: '2027-01' },
      expect.stringMatching(UUID),
    );
  });

  it.each([
    ['vacía', undefined, 'Alimentación'],
    ['solo con espacios', '    ', 'Alimentación'],
    ['con espacios en los extremos', '  Nevera nueva  ', 'Nevera nueva'],
    ['de 200 caracteres', 'x'.repeat(200), 'x'.repeat(200)],
  ])(
    'CA-RF26-F17 con la nota %s la descripción que se envía es "%s"',
    async (_case, note, expected) => {
      await reachOnSummary();
      if (note !== undefined) await fireEvent.changeText(screen.getByLabelText('Nota'), note);

      await fireEvent.press(save());

      await screen.findByText('¡Listo!');
      expect(body().description).toBe(expected);
    },
  );
});

describe('Guardar la compra: el resultado', () => {
  it('CA-RF26-F18 ve "¡Listo!" con la compra, el nombre de la categoría y la tarjeta y la cuota de la respuesta del guardado, y "Listo" cierra el registro', async () => {
    // La vista previa dijo 119.000 y el guardado respondió 119.802: manda la respuesta del guardado
    await reachOnSummary({ response: installmentOf(119000.2, '2027-11') });
    const queries = installmentPreview.mock.calls.length;

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(flat()).toContain(
      'Registramos tu compra de $ 1.254.700 en Alimentación con Visa Bancolombia, a 12 cuotas de $ 119.802.',
    );
    expect(flat()).not.toContain('119.000');
    expect(installmentPreview).toHaveBeenCalledTimes(queries);
    expect(transaction).not.toHaveBeenCalled();

    await fireEvent.press(button('Listo'));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('CA-RF26-F18 con una cuota lo dice en singular', async () => {
    buy.mockResolvedValue(
      purchaseOf({
        cardId: AMEX_ID,
        value: 80000,
        installments: 1,
        installment: 80000,
        firstPayment: '2026-11',
        lastPaymentMonth: '2026-11',
      }),
    );
    await reachOnSummary({
      card: OPTION.amex,
      value: '80000',
      installments: 1,
      months: 0,
      response: installmentOf(80000, '2026-11', { interestFreeSingleInstallment: true }),
    });

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(flat()).toContain(
      'Registramos tu compra de $ 80.000 en Alimentación con Amex, en 1 cuota de $ 80.000.',
    );
    expect(flat()).not.toContain('1 cuotas');
  });

  it('CA-RF26-F19 mientras guarda "Guardar" muestra un indicador, "Guardar" y "Atrás" no se pueden tocar y el doble toque envía una sola solicitud', async () => {
    const response = pending<CreditPurchase>();
    buy.mockReturnValue(response.promise);
    await reachOnSummary();
    const buttonSave = button('Guardar');

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(buy).toHaveBeenCalledTimes(1);
    expect(hasSave()).toBe(false);
    expect(buttonSave).toBeDisabled();
    expect(button('Atrás')).toBeDisabled();
    await fireEvent.press(button('Atrás'));
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();

    await act(async () => response.resolvePromise(purchaseOf()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
  });

  it('CA-RF26-F20 sin conexión avisa, conserva todo, deja "Guardar" disponible y al reintentar usa la misma clave y el mismo cuerpo', async () => {
    buy.mockRejectedValueOnce(new NetworkError());
    await reachOnSummary();

    await fireEvent.press(save());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK);
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(flat()).toContain('Cuotas 12 cuotas');
    expect(flat()).toContain('Valor $ 1.254.700');
    expect(hasSave()).toBe(true);
    expect(button('Atrás')).toBeEnabled();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(2);
    expect(key(1)).toMatch(UUID);
    expect(key(1)).toBe(key(0));
    expect(body(1)).toEqual(body(0));
  });

  it('CA-RF26-F20 el aviso de red desaparece al lograr guardar', async () => {
    buy.mockRejectedValueOnce(new NetworkError());
    await reachOnSummary();
    await fireEvent.press(save());
    await screen.findByText(NETWORK);

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(screen.queryByText(NETWORK)).toBeNull();
  });

  it.each([
    ['400', new ApiError(400, 'valor debe ser mayor que 0, cuotas debe ser un entero')],
    ['422', new ApiError(422, 'La clave de idempotencia ya se usó con otro cuerpo')],
    ['500', new ApiError(500, 'Internal server error')],
  ])(
    'CA-RF26-F21 con un %s muestra el mensaje general, sin términos técnicos ni el mensaje del backend, con el resumen intacto y la misma clave al reintentar',
    async (_code, failure) => {
      buy.mockRejectedValueOnce(failure);
      await reachOnSummary();

      await fireEvent.press(save());

      expect(await screen.findByText(TEXT.errorPurchase)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorPurchase);
      expect(flat()).not.toMatch(TECHNICAL);
      expect(flat()).not.toContain(failure.message);
      expect(flat()).toContain('Cuotas 12 cuotas');
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();

      await fireEvent.press(save());

      await screen.findByText('¡Listo!');
      expect(buy).toHaveBeenCalledTimes(2);
      expect(key(1)).toBe(key(0));
      expect(body(1)).toEqual(body(0));
    },
  );

  it('CA-RF26-F22 si todavía se está procesando (409) lo explica, "Guardar" vuelve a estar disponible y al tocarlo usa la misma clave', async () => {
    buy.mockRejectedValueOnce(
      new ApiError(409, 'La solicitud con esa clave todavía se está procesando'),
    );
    await reachOnSummary();

    await fireEvent.press(save());

    expect(await screen.findByText(TEXT.processingPurchase)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorPurchase)).toBeNull();
    expect(flat()).not.toMatch(TECHNICAL);
    expect(hasSave()).toBe(true);

    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(key(1)).toBe(key(0));
  });

  // Reemplaza a CA-RF26-F23 (paquete 8.3.9, decisión D2): el texto de `message` ya no decide nada
  it.each(['Tarjeta no encontrada', 'Categoría no encontrada', 'Not Found'])(
    'CA-RNF04-13 con un 404 sin code y el mensaje "%s" ve el aviso que cubre los dos casos y el resumen sigue con lo elegido',
    async (messageOfBackend) => {
      buy.mockRejectedValueOnce(new ApiError(404, messageOfBackend));
      await reachOnSummary();

      await fireEvent.press(save());

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'La tarjeta o la categoría que elegiste ya no existe. Vuelve atrás y elige otra.',
      );
      expect(flat()).not.toContain(messageOfBackend);
      expect(flat()).toContain('Tarjeta Visa Bancolombia');
      expect(flat()).toContain('Categoría Alimentación');
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    },
  );

  it('CA-RF26-F25 ante un 401 el resumen no muestra un aviso de error propio', async () => {
    buy.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await reachOnSummary();

    await fireEvent.press(save());
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorPurchase)).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });
});

describe('Guardar la compra: la clave de idempotencia', () => {
  /** Hace fallar el primer guardado y deja el resumen listo para tocar "Guardar" otra vez. */
  async function withAFirstFailure(options: Parameters<typeof reachOnSummary>[0] = {}) {
    // Un rechazo claro: sin confirmar (500, sin red) la clave se conserva (criteria/14, CA-RF06-111)
    buy.mockRejectedValueOnce(new ApiError(400, 'x', 'VALIDATION_ERROR'));
    await reachOnSummary(options);
    await fireEvent.press(save());
    await screen.findByText(TEXT.errorPurchase);
  }

  async function returnItem(steps: number) {
    for (let i = 0; i < steps; i++) await fireEvent.press(back());
  }

  async function saveOfNew() {
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(buy).toHaveBeenCalledTimes(2);
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
  }

  it('CA-RF26-F24 si cambia la nota tras un rechazo claro, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await fireEvent.changeText(screen.getByLabelText('Nota'), 'Nevera nueva');
    await saveOfNew();

    expect(body(1)).toEqual({ ...body(0), description: 'Nevera nueva' });
  });

  it('CA-RF26-F24 si cambia la fecha tras un rechazo claro, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await returnItem(1);
    await fireEvent.press(await screen.findByRole('button', { name: 'Ayer' }));
    await screen.findByText('¿Quieres agregar una nota?');
    await saveOfNew();

    expect(body(1)).toEqual({ ...body(0), date: '2026-11-18' });
  });

  it('CA-RF26-F24 si cambia las cuotas tras un rechazo claro, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await returnItem(2);
    await screen.findByText('¿Cuántas cuotas?');
    await selectInstallments(6);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(1).installments).toBe(6);
    expect(body(1).firstPayment).toBe(body(0).firstPayment);
  });

  it('CA-RF26-F24 si cambia el mes del primer pago tras un rechazo claro, la nueva llamada lleva otra clave y el cuerpo nuevo', async () => {
    await withAFirstFailure();

    await returnItem(2);
    await screen.findByText('¿Cuántas cuotas?');
    await monthNext();
    await wait(400);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).firstPayment).toBe('2026-12');
    expect(body(1).firstPayment).toBe('2027-01');
  });

  it('CA-RF26-F24 si cambia la tarjeta tras un rechazo claro, la nueva llamada lleva otra clave y la tarjeta nueva', async () => {
    await withAFirstFailure();

    await returnItem(3);
    await screen.findByText('¿Con cuál tarjeta fue?');
    await selectCard(OPTION.amex);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(buy.mock.calls[0][0]).toBe(VISA_ID);
    expect(buy.mock.calls[1][0]).toBe(AMEX_ID);
  });

  it('CA-RF26-F24 si cambia el valor tras un rechazo claro, la nueva llamada lleva otra clave y el valor nuevo', async () => {
    await withAFirstFailure();

    for (const step of [
      '¿Cuándo fue?',
      '¿Cuántas cuotas?',
      '¿Con cuál tarjeta fue?',
      '¿Cómo pagaste?',
    ]) {
      await fireEvent.press(back());
      await screen.findByText(step);
    }
    await fireEvent.press(back());
    await screen.findByText('2 de 5');
    await fireEvent.press(back());
    await screen.findByText('1 de 5');
    await writeValue('2000000');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));
    await screen.findByRole('button', { name: OPTION.visa });
    await selectCard(OPTION.visa);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).value).toBe(1254700);
    expect(body(1).value).toBe(2000000);
  });

  it('CA-RF26-F24 si cambia la categoría tras un rechazo claro, la nueva llamada lleva otra clave y la categoría nueva', async () => {
    await withAFirstFailure();

    for (const step of [
      '¿Cuándo fue?',
      '¿Cuántas cuotas?',
      '¿Con cuál tarjeta fue?',
      '¿Cómo pagaste?',
    ]) {
      await fireEvent.press(back());
      await screen.findByText(step);
    }
    await fireEvent.press(back());
    await fireEvent.press(await screen.findByLabelText('Transporte'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));
    await screen.findByRole('button', { name: OPTION.visa });
    await selectCard(OPTION.visa);
    await toDate();
    await toSummary();
    await saveOfNew();

    expect(body(0).categoryId).toBe('cat-1');
    expect(body(1).categoryId).toBe('cat-2');
    expect(body(1).description).toBe('Transporte');
  });

  it('CA-RF26-F24 una compra nueva con los mismos datos, después de guardar y volver a entrar, lleva otra clave', async () => {
    const first = await reachOnSummary();
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    await first.unmount();

    await reachOnSummary();
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');

    expect(buy).toHaveBeenCalledTimes(2);
    expect(body(1)).toEqual(body(0));
    expect(key(0)).toMatch(UUID);
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
  });
});

// criteria/08-codigos-de-error.md
describe('Guardar la compra: códigos de error', () => {
  /** Falla el primer guardado con `fallo`, espera el aviso y lo devuelve. */
  async function fail(failure: Error) {
    buy.mockRejectedValueOnce(failure);
    await reachOnSummary();
    await fireEvent.press(save());
    return screen.findByRole('alert');
  }

  async function retry() {
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(buy).toHaveBeenCalledTimes(2);
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar y reintenta con la misma clave', async () => {
    const alert = await fail(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(TEXT.processingPurchase);
    await retry();
    expect(key(1)).toBe(key(0));
  });

  it('CA-RNF04-08 si la clave ya se usó avisa que puede estar guardado y el siguiente intento lleva otra clave', async () => {
    const alert = await fail(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

    expect(alert).toHaveTextContent(/Puede que ya se haya guardado/);
    expect(screen.queryByText(TEXT.errorPurchase)).toBeNull();
    expect(flat()).not.toMatch(CODES_AND_JARGON);
    await retry();
    expect(key(1)).toMatch(UUID);
    expect(key(1)).not.toBe(key(0));
    expect(body(1)).toEqual(body(0));
  });

  it.each([
    ['CARD_NOT_FOUND', 'Categoría no encontrada', TEXT.cardAlreadyDoesNotExist],
    ['CARD_NOT_FOUND', 'otro texto', TEXT.cardAlreadyDoesNotExist],
    ['CATEGORY_NOT_FOUND', 'Tarjeta no encontrada', TEXT.categoryAlreadyDoesNotExist],
    ['CATEGORY_NOT_FOUND', 'otro texto', TEXT.categoryAlreadyDoesNotExist],
  ])(
    'CA-RNF04-12 y CA-RNF04-03 con %s (mensaje "%s") dice qué ya no existe según el code, con el resumen intacto',
    async (code, message, expected) => {
      const alert = await fail(withCode(404, code, message));

      expect(alert).toHaveTextContent(expected);
      expect(flat()).not.toContain(message);
      expect(flat()).not.toMatch(CODES_AND_JARGON);
      expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    },
  );

  it('CA-RNF04-15 una dirección que no existe muestra el texto general, no que algo ya no existe', async () => {
    const alert = await fail(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorPurchase);
    expect(flat()).not.toContain('ya no existe');
    await retry();
    expect(key(1)).toBe(key(0));
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor, y reintenta con la misma clave',
    async (_id, _code, failure) => {
      const alert = await fail(failure);

      expect(alert).toHaveTextContent(TEXT.errorPurchase);
      expect(flat()).not.toContain(failure.message);
      expect(flat()).not.toMatch(CODES_AND_JARGON);
      await retry();
      expect(key(1)).toBe(key(0));
    },
  );

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y debajo el action, y deja reintentar', async () => {
    const alert = await fail(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    await retry();
  });
});
