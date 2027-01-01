import { createPurchase } from '@/lib/api/cards';
import { NetworkError, ApiError } from '@/lib/api/client';
import { createTransaction, getLastPaymentMethod } from '@/lib/api/transactions';
import { initialCardChoice } from '@/lib/domain/cards';
import { fireEvent, screen } from '@testing-library/react-native';
import { leaveClock, toDate, useClock, VISA_ID, wait, writeValue } from './helpers/card-purchase';
import { pending } from './helpers/cards';
import { disk, resetDevice } from './helpers/device-storage';
import { openRegister, press, RECOVERED, settle } from './helpers/draft';
import {
  amountField,
  chip,
  DESKTOP,
  fillIn,
  indicators,
  MOBILE,
  modals,
  save,
  serve,
  setWidth,
  writeAmount,
} from './helpers/register-desktop';
import { expectAmount } from './helpers/amount';

// Método de pago propuesto (criteria/15-metodo-y-orden.md, CA-RF06-128 a 140, issue #150). Hoy es el 19 de noviembre
// de 2026 (reloj simulado).
let mockType = 'EXPENSE';
const mockBack = jest.fn();
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn(async () => {}) } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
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
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
  getLastPaymentMethod: jest.fn(),
}));

const last = jest.mocked(getLastPaymentMethod);
const create = jest.mocked(createTransaction);
const buy = jest.mocked(createPurchase);

type Last = Awaited<ReturnType<typeof getLastPaymentMethod>>;
const answer = (paymentMethod: Last['paymentMethod'], cardId: string | null = null): Last => ({
  paymentMethod,
  cardId,
});
const propose = (...a: Parameters<typeof answer>) => last.mockResolvedValue(answer(...a));
/** La propuesta queda en camino hasta que la prueba la responda. */
function proposeLater() {
  const late = pending<Last>();
  last.mockReturnValue(late.promise);
  return async (value: Last) => {
    late.resolvePromise(value);
    await settle();
  };
}

const METHODS = ['Efectivo', 'Tarjeta débito', 'Transferencia', 'Tarjeta crédito'];
const VISA = /^Visa Bancolombia/;
const AMEX = /^Amex/;
const marked = () =>
  METHODS.filter((name) => screen.queryByRole('button', { name, selected: true }) !== null);
const markedCard = () =>
  [VISA, AMEX].filter((name) => screen.queryByRole('button', { name, selected: true }) !== null);
const confirmDialog = () => screen.queryByText('¿Seguro que quieres cancelar?');

async function open(width: number) {
  setWidth(width);
  const view = await openRegister();
  if (width === DESKTOP) await screen.findByRole('button', { name: /^(Alimentación|Salario)$/ });
  await settle();
  return view;
}
/** Móvil: del monto a «¿Cómo pagaste?». */
async function toMethod(category = 'Alimentación') {
  await writeValue('45000');
  await press(category);
  await screen.findByText(/^¿Cómo (pagaste|lo recibiste)\?$/);
  await settle();
}
/** Móvil: de la fecha al resumen y guardar. */
async function finish() {
  await press('Hoy');
  await press('Guardar');
  await screen.findByText('¡Listo!');
}

beforeEach(() => {
  mockType = 'EXPENSE';
  mockBack.mockClear();
  resetDevice();
  useClock();
  serve();
  last.mockReset();
  propose(null);
});
afterEach(() => leaveClock());
afterAll(() => setWidth(MOBILE));

describe('Método propuesto en móvil', () => {
  it.each([
    ['EXPENSE', 'Alimentación', 'Tarjeta débito' as const, 'DEBIT' as const],
    ['INCOME', 'Salario', 'Transferencia' as const, 'TRANSFER' as const],
  ])(
    'CA-RF06-128 en un %s el último método viene marcado en su paso y no avanza solo',
    async (type, category, label, method) => {
      mockType = type;
      propose(method);
      await open(MOBILE);
      await toMethod(category);

      expect(last).toHaveBeenCalledWith(type);
      expect(marked()).toEqual([label]);
      expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    },
  );

  it.each([
    ['el propuesto', 'Tarjeta débito'],
    ['otro', 'Efectivo'],
  ])('CA-RF06-129 tocar %s avanza a la fecha con ese método', async (_c, name) => {
    propose('DEBIT');
    await open(MOBILE);
    await toMethod();
    expect(marked()).toEqual(['Tarjeta débito']);

    await press(name);
    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    await press('Hoy');

    expect(screen.getByText(name)).toBeOnTheScreen();
  });

  it('CA-RF06-130 con tarjeta, queda marcada sin avanzar y las cuotas y el primer pago no se recuerdan', async () => {
    propose('CREDIT_CARD', VISA_ID);
    await open(MOBILE);
    await toMethod();
    expect(marked()).toEqual(['Tarjeta crédito']);

    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: VISA });

    expect(screen.getByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
    expect(markedCard()).toEqual([VISA]);

    await press(VISA);
    await wait(400);
    expect(chip('1 cuota', true)).toBeOnTheScreen();
    await toDate();
    await finish();

    expect(buy).toHaveBeenCalledWith(
      VISA_ID,
      expect.objectContaining({ installments: 1, firstPayment: initialCardChoice().firstPayment }),
      expect.any(String),
    );
  });

  it('CA-RF06-133 si la tarjeta ya no existe, marca el método, ninguna tarjeta y no avisa', async () => {
    propose('CREDIT_CARD', 'tarjeta-borrada');
    await open(MOBILE);
    await toMethod();
    expect(marked()).toEqual(['Tarjeta crédito']);

    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: VISA });

    expect(markedCard()).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF06-134 la tarjeta propuesta o elegida sigue marcada al cambiar de método y volver', async () => {
    propose('CREDIT_CARD', VISA_ID);
    await open(MOBILE);
    await toMethod();
    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: VISA });

    // Sin elegir tarjeta: otro método y de vuelta, sigue la propuesta
    await press('Atrás');
    await press('Efectivo');
    await press('Atrás');
    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: VISA });
    expect(markedCard()).toEqual([VISA]);

    // Elegida otra: manda la elegida, no la propuesta
    await press(AMEX);
    await press('Atrás');
    await press('Atrás');
    await press('Efectivo');
    await press('Atrás');
    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: AMEX });
    expect(markedCard()).toEqual([AMEX]);
  });
});

describe('Método propuesto en escritorio', () => {
  it('CA-RF06-131 viene preseleccionado y es el que se envía sin tocarlo', async () => {
    propose('TRANSFER');
    await open(DESKTOP);
    expect(marked()).toEqual(['Transferencia']);

    await writeAmount('45000');
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(save());
    await settle();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: 'TRANSFER' }),
      expect.any(String),
    );
  });

  it('CA-RF06-132 con tarjeta, método y tarjeta quedan elegidos y se guarda con 1 cuota y el mes actual', async () => {
    propose('CREDIT_CARD', VISA_ID);
    await open(DESKTOP);
    await screen.findByRole('button', { name: VISA });
    expect(marked()).toEqual(['Tarjeta crédito']);
    expect(markedCard()).toEqual([VISA]);
    expect(chip('1 cuota', true)).toBeOnTheScreen();

    await writeAmount('45000');
    await fireEvent.press(chip('Alimentación'));
    await wait(400);
    await fireEvent.press(save());
    await settle();

    expect(buy).toHaveBeenCalledWith(
      VISA_ID,
      expect.objectContaining({ installments: 1, firstPayment: initialCardChoice().firstPayment }),
      expect.any(String),
    );
  });

  it('CA-RF06-133 si la tarjeta ya no existe, elige el método, ninguna tarjeta, no avisa ni deja guardar', async () => {
    propose('CREDIT_CARD', 'tarjeta-borrada');
    await open(DESKTOP);
    await screen.findByRole('button', { name: VISA });

    expect(marked()).toEqual(['Tarjeta crédito']);
    expect(markedCard()).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
    await writeAmount('45000');
    await fireEvent.press(chip('Alimentación'));
    await wait(400);
    expect(save()).toBeDisabled();
  });
});

describe('Sin propuesta o con la propuesta en camino', () => {
  it('CA-RF06-135 en móvil se avanza sin esperar la respuesta', async () => {
    proposeLater();
    await open(MOBILE);
    await toMethod();

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(marked()).toEqual([]);
    expect(indicators()).toBe(0);
    await press('Efectivo');
    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
  });

  it('CA-RF06-135 en escritorio se guarda sin esperar la respuesta', async () => {
    proposeLater();
    await open(DESKTOP);

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(marked()).toEqual([]);
    await fillIn();
    await fireEvent.press(save());
    await settle();

    expect(create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['responde null', () => Promise.resolve(answer(null))],
    ['no hay conexión', () => Promise.reject(new NetworkError())],
    ['responde 500', () => Promise.reject(new ApiError(500, 'x'))],
  ])('CA-RF06-136 si %s no marca nada y no muestra error', async (_c, reply) => {
    last.mockImplementation(reply);
    await open(MOBILE);
    await toMethod();

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(marked()).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Respuesta tardía', () => {
  it('CA-RF06-137 si aún no elegí, aparece marcada al llegar', async () => {
    const reply = proposeLater();
    await open(MOBILE);
    await toMethod();

    await reply(answer('DEBIT'));

    expect(marked()).toEqual(['Tarjeta débito']);
  });

  it('CA-RF06-137 en móvil no pisa el método que ya toqué', async () => {
    const reply = proposeLater();
    await open(MOBILE);
    await toMethod();
    await press('Efectivo');

    await reply(answer('DEBIT'));
    await press('Atrás');

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(marked()).toEqual(['Efectivo']);
  });

  it('CA-RF06-137 en escritorio no pisa el método que ya elegí', async () => {
    const reply = proposeLater();
    await open(DESKTOP);
    await fireEvent.press(chip('Efectivo'));

    await reply(answer('CREDIT_CARD', VISA_ID));

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(marked()).toEqual(['Efectivo']);
    expect(screen.queryByText('¿Con cuál tarjeta fue?')).toBeNull();
  });

  it('CA-RF06-137 en escritorio no pisa la tarjeta que ya elegí', async () => {
    const reply = proposeLater();
    await open(DESKTOP);
    await fireEvent.press(chip('Tarjeta crédito'));
    await press(AMEX);

    await reply(answer('CREDIT_CARD', VISA_ID));

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(markedCard()).toEqual([AMEX]);
  });

  it.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])(
    'CA-RF06-137 en %s, con «Tarjeta crédito» ya elegida, la respuesta no marca su tarjeta',
    async (_c, width) => {
      const reply = proposeLater();
      await open(width);
      if (width === MOBILE) await toMethod();
      await press('Tarjeta crédito');
      await screen.findByRole('button', { name: VISA });

      await reply(answer('CREDIT_CARD', VISA_ID));

      expect(last).toHaveBeenCalledWith('EXPENSE');
      expect(markedCard()).toEqual([]);
    },
  );

  it('CA-RF06-137 la propuesta descartada no vuelve con su tarjeta al pasar a «Tarjeta crédito»', async () => {
    const reply = proposeLater();
    await open(DESKTOP);
    await fireEvent.press(chip('Efectivo'));
    await reply(answer('CREDIT_CARD', VISA_ID));

    await fireEvent.press(chip('Tarjeta crédito'));
    await screen.findByRole('button', { name: VISA });

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(markedCard()).toEqual([]);
  });
});

describe('La propuesta y el borrador', () => {
  it('CA-RF06-138 en escritorio, sin escribir nada: no hay borrador, cancelar no pregunta y al volver no avisa', async () => {
    propose('CREDIT_CARD', VISA_ID);
    const view = await open(DESKTOP);
    await screen.findByRole('button', { name: VISA });
    await wait(400);
    expect(markedCard()).toEqual([VISA]);

    expect(disk.size).toBe(0);
    await press('Cancelar');
    expect(confirmDialog()).toBeNull();
    expect(mockBack).toHaveBeenCalledTimes(1);

    await view.close();
    await open(DESKTOP);
    expect(screen.queryByText(RECOVERED)).toBeNull();
  });

  it('CA-RF06-138 en móvil, sin escribir nada: no hay borrador y cerrar no pregunta', async () => {
    propose('DEBIT');
    await open(MOBILE);

    expect(last).toHaveBeenCalledWith('EXPENSE');
    expect(amountField().props.value).toBe('');
    expect(disk.size).toBe(0);
    await press('Cerrar');
    expect(confirmDialog()).toBeNull();
    expect(modals()).toBe(0);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-139 el método del borrador manda sobre la propuesta', async () => {
    propose('DEBIT');
    const view = await open(DESKTOP);
    expect(marked()).toEqual(['Tarjeta débito']);
    await writeAmount('45000');
    await fireEvent.press(chip('Efectivo'));
    await settle();
    await view.close();

    propose('TRANSFER');
    await open(DESKTOP);

    expect(marked()).toEqual(['Efectivo']);
  });

  it('CA-RF06-139 la tarjeta del borrador manda sobre la propuesta', async () => {
    propose('CREDIT_CARD', VISA_ID);
    const view = await open(DESKTOP);
    await screen.findByRole('button', { name: VISA });
    expect(markedCard()).toEqual([VISA]);
    await press(AMEX);
    await view.close();

    await open(DESKTOP);
    await screen.findByRole('button', { name: AMEX });

    expect(markedCard()).toEqual([AMEX]);
  });

  it('CA-RF06-139 en escritorio, un borrador sin método muestra la propuesta', async () => {
    const view = await open(DESKTOP);
    await writeAmount('45000');
    await settle();
    await view.close();

    propose('TRANSFER');
    await open(DESKTOP);

    expectAmount(amountField(), '$ 45.000,00');
    expect(marked()).toEqual(['Transferencia']);
  });

  it('CA-RF06-139 en móvil, un borrador sin método muestra la propuesta en su paso', async () => {
    const view = await open(MOBILE);
    await toMethod();
    await view.close();

    propose('TRANSFER');
    await open(MOBILE);
    await screen.findByText('¿Cómo pagaste?');

    expect(marked()).toEqual(['Transferencia']);
  });
});

describe('Registrar otro', () => {
  it('CA-RF06-140 en móvil vuelve a pedir la propuesta y marca la nueva', async () => {
    propose('DEBIT');
    await open(MOBILE);
    await toMethod();
    await press('Tarjeta débito');
    await finish();

    propose('TRANSFER');
    await press('Registrar otro');
    await toMethod();

    expect(marked()).toEqual(['Transferencia']);
  });

  it('CA-RF06-140 en escritorio vuelve a pedir la propuesta y preselecciona la nueva', async () => {
    propose('DEBIT');
    await open(DESKTOP);
    await writeAmount('45000');
    await fireEvent.press(chip('Alimentación'));
    await press('Guardar');
    await screen.findByText('¡Listo!');

    propose('CASH');
    await press('Registrar otro');
    await screen.findByRole('button', { name: 'Alimentación' });
    await settle();

    expect(marked()).toEqual(['Efectivo']);
  });
});
