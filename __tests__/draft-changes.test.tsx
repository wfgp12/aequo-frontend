import { createPurchase } from '@/lib/api/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { leaveClock, useClock, wait } from './helpers/card-purchase';
import { resetDevice } from './helpers/device-storage';
import { openRegister, press, settle, toMobileSummary, WARNING } from './helpers/draft';
import {
  amountField,
  chip,
  chooseVisa,
  DESKTOP,
  fillIn,
  MOBILE,
  noteField,
  save,
  serve,
  setWidth,
  tapTwice,
  writeAmount,
} from './helpers/register-desktop';
import { expectAmount } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// Cambiar datos tras un envío sin confirmar (criteria/14-borrador-registro.md, CA-RF06-104 y 111 a 117, 125 y 126,
// issue #147). Formulario de escritorio salvo donde dice móvil; hoy es el 19 de noviembre de 2026 (reloj simulado).
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn(async () => {}) } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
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
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const create = jest.mocked(createTransaction);
const buy = jest.mocked(createPurchase);
const HOUR = 3600_000;
const later = (hours: number) => jest.setSystemTime(Date.now() + hours * HOUR);

const NETWORK = () => new NetworkError();
const REUSED = () => new ApiError(422, 'x', 'IDEMPOTENCY_KEY_REUSED');
const BAD_REQUEST = () => new ApiError(400, 'x', 'VALIDATION_ERROR');
const CLEAR: [string, () => Error][] = [
  ['400', BAD_REQUEST],
  ['401', () => new ApiError(401, 'x')],
  ['404', () => new ApiError(404, 'x')],
  ['422 de validación', () => new ApiError(422, 'x', 'VALIDATION_ERROR')],
];

const ACTIVITY = /Revisa Movimientos antes de guardar/;
const CARD_DETAIL = /Revisa el detalle de la tarjeta antes de guardar/;
const GENERIC = /No pudimos guardar/;
const notices = () => screen.queryAllByText(WARNING).length;

/** Todo lo enviado, movimientos y compras, en el orden en que salió. */
const sent = () =>
  [
    ...create.mock.calls.map(([data, key], i) => ({
      order: create.mock.invocationCallOrder[i],
      key,
      data: data as object,
      card: null as string | null,
    })),
    ...buy.mock.calls.map(([card, data, key], i) => ({
      order: buy.mock.invocationCallOrder[i],
      key,
      data: data as object,
      card: card as string | null,
    })),
  ].sort((a, b) => a.order - b.order);
const keys = () => sent().map((s) => s.key);

async function tapSave() {
  await fireEvent.press(save());
  await settle();
  await dismissWindow();
}
async function fail(error: Error) {
  create.mockRejectedValueOnce(error);
  await tapSave();
}
async function open() {
  const view = await openRegister();
  await screen.findByRole('button', { name: 'Alimentación' });
  return view;
}
async function reload(view: { close: () => Promise<void> }) {
  await view.close();
  const next = await open();
  await wait(400);
  await settle();
  return next;
}
async function openFilled() {
  const view = await open();
  await fillIn();
  await settle();
  return view;
}
async function openWithCard() {
  const view = await open();
  await writeAmount('1254700');
  await fireEvent.press(chip('Alimentación'));
  await chooseVisa();
  await settle();
  return view;
}
async function change(action: () => unknown) {
  await action();
  await wait(400);
  await settle();
}
const newAmount = () => change(() => writeAmount('99000'));
/** El primer envío queda en camino y se puede responder después. */
function pendingFirst() {
  let answer!: { ok: () => void; fail: (e: Error) => void };
  create.mockReturnValueOnce(
    new Promise((resolve, reject) => {
      answer = { ok: () => resolve({} as never), fail: reject };
    }),
  );
  return async (error?: Error) => {
    await act(async () => (error ? answer.fail(error) : answer.ok()));
    await settle();
  };
}

beforeEach(() => {
  resetDevice();
  setWidth(DESKTOP);
  useClock();
  serve();
});
afterEach(() => leaveClock());

const FROM_TRANSACTION: [string, () => unknown][] = [
  ['el monto', () => writeAmount('99000')],
  ['la categoría', () => fireEvent.press(chip('Mascotas'))],
  ['el método', () => fireEvent.press(chip('Efectivo'))],
  ['la fecha', () => fireEvent.press(chip('Ayer'))],
  ['la nota', () => fireEvent.changeText(noteField(), 'otra')],
  ['a compra con tarjeta', () => chooseVisa()],
];
const FROM_PURCHASE: [string, () => unknown][] = [
  ['la tarjeta', () => fireEvent.press(chip(/^Amex/))],
  ['las cuotas', () => fireEvent.press(chip('6 cuotas'))],
  ['el primer pago', () => fireEvent.press(chip('Mes siguiente'))],
  ['a movimiento en efectivo', () => fireEvent.press(chip('Efectivo'))],
];

describe('Cambiar un dato tras un envío sin confirmar', () => {
  it.each(FROM_TRANSACTION)(
    'CA-RF06-111 si cambia %s, los datos nuevos van con la misma clave',
    async (_what, action) => {
      await openFilled();
      await fail(NETWORK());
      await change(action);

      await tapSave();

      expect(sent()).toHaveLength(2);
      expect(sent()[1].data).not.toEqual(sent()[0].data);
      expect(keys()[1]).toBe(keys()[0]);
    },
  );

  it.each(FROM_PURCHASE)(
    'CA-RF06-111 en una compra, si cambia %s va la misma clave',
    async (_what, action) => {
      buy.mockRejectedValueOnce(NETWORK());
      await openWithCard();
      await tapSave();
      await change(action);

      await tapSave();

      expect(sent()).toHaveLength(2);
      expect([sent()[1].card, sent()[1].data]).not.toEqual([sent()[0].card, sent()[0].data]);
      expect(keys()[1]).toBe(keys()[0]);
    },
  );

  it.each([
    ['un 500', () => new ApiError(500, 'x')],
    ['un 409 en proceso', () => new ApiError(409, 'x', 'IDEMPOTENCY_IN_PROGRESS')],
    ['sin conexión', NETWORK],
  ])('CA-RF06-111 tras %s y recargar, con otro monto va la misma clave', async (_c, error) => {
    const view = await openFilled();
    await fail(error());
    await reload(view);
    await newAmount();

    await tapSave();

    expect(create.mock.calls[1][0].amount).toBe(99000);
    expect(keys()[1]).toBe(keys()[0]);
  });

  it('CA-RF06-111 recargada con el envío en camino, con otro monto va la misma clave', async () => {
    pendingFirst();
    const view = await openFilled();
    await tapSave();
    await reload(view);
    await newAmount();

    await tapSave();

    expect(keys()[1]).toBe(keys()[0]);
  });

  it('CA-RF06-111 en móvil, con otra nota desde el resumen va la misma clave', async () => {
    setWidth(MOBILE);
    create.mockRejectedValueOnce(NETWORK());
    await openRegister();
    await toMobileSummary();
    await press('Guardar');
    await fireEvent.changeText(noteField(), 'otra');

    await press('Guardar');

    expect(create.mock.calls[1][0].description).toBe('otra');
    expect(keys()[1]).toBe(keys()[0]);
  });

  it('CA-RF06-111 las 23 horas cuentan desde el primer envío con esa clave, aunque cambien los datos', async () => {
    const view = await openFilled();
    await fail(NETWORK());
    later(22);
    await reload(view);
    await newAmount();
    await fail(NETWORK());
    expect(keys()[1]).toBe(keys()[0]);
    later(1);

    await reload(view);
    await tapSave();

    expect(keys()[2]).not.toBe(keys()[0]);
  });

  it('CA-RF06-112 si el primero no se había guardado, se guarda lo nuevo sin aviso y el borrador se borra', async () => {
    const view = await openFilled();
    await fail(NETWORK());
    await newAmount();

    await tapSave();

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(notices()).toBe(0);
    expect(create.mock.calls[1][0].amount).toBe(99000);
    expect(keys()[1]).toBe(keys()[0]);
    await reload(view);
    expect(amountField().props.value).toBe('');
  });
});

describe('La clave ocupada (422)', () => {
  it('CA-RF06-113 con datos cambiados avisa que puede estar guardado, sin error genérico, y lo conserva', async () => {
    const view = await openFilled();
    await fail(NETWORK());
    await newAmount();

    await fail(REUSED());

    expect(screen.getAllByText(ACTIVITY).length).toBeGreaterThan(0);
    expect(screen.queryByText(GENERIC)).toBeNull();
    expect(create).toHaveBeenCalledTimes(2);
    await reload(view);
    expect(screen.getByText(ACTIVITY)).toBeOnTheScreen();
    expectAmount(amountField(), '$ 99.000,00');
  });

  it('CA-RF06-113 en el primer envío, sin haber cambiado nada, también avisa', async () => {
    await openFilled();

    await fail(REUSED());

    expect(screen.getAllByText(ACTIVITY).length).toBeGreaterThan(0);
    expect(screen.queryByText(GENERIC)).toBeNull();
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });

  it('CA-RF06-113 en móvil, en el resumen, avisa', async () => {
    setWidth(MOBILE);
    create.mockRejectedValueOnce(REUSED());
    await openRegister();
    await toMobileSummary();

    await press('Guardar');

    expect(screen.getAllByText(ACTIVITY).length).toBeGreaterThan(0);
    expect(screen.queryByText(GENERIC)).toBeNull();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
  });

  it('CA-RF06-113 si el primer envío fue una compra, manda a revisar la tarjeta aunque ahora sea en efectivo', async () => {
    buy.mockRejectedValueOnce(NETWORK());
    await openWithCard();
    await tapSave();
    await change(() => fireEvent.press(chip('Efectivo')));

    await fail(REUSED());

    expect(screen.getAllByText(CARD_DETAIL).length).toBeGreaterThan(0);
    expect(screen.queryByText(ACTIVITY)).toBeNull();
  });

  it('CA-RF06-113 si el primer envío fue un movimiento, manda a Movimientos aunque ahora sea una compra', async () => {
    await openFilled();
    await fail(NETWORK());
    await change(() => chooseVisa());
    buy.mockRejectedValueOnce(REUSED());

    await tapSave();

    expect(screen.getAllByText(ACTIVITY).length).toBeGreaterThan(0);
    expect(screen.queryByText(CARD_DETAIL)).toBeNull();
  });

  it('CA-RF06-114 el siguiente «Guardar» envía una sola vez lo de pantalla, con clave nueva', async () => {
    await openFilled();
    await fail(NETWORK());
    await newAmount();
    await fail(REUSED());

    await tapTwice(save());
    await settle();

    expect(create).toHaveBeenCalledTimes(3);
    expect(keys()[1]).toBe(keys()[0]);
    expect(keys()[2]).not.toBe(keys()[0]);
    expect(create.mock.calls[2][0].amount).toBe(99000);
  });

  it.each([
    ['sin cambiar nada', false, false],
    ['cambiando un dato', false, true],
    ['tras recargar, sin cambiar nada', true, false],
    ['tras recargar y cambiando un dato', true, true],
  ])(
    'CA-RF06-111 y 114 tras un 422, si el envío con clave nueva queda sin conexión, reintentar %s usa esa misma clave',
    async (_c, reloads, changes) => {
      const view = await openFilled();
      await fail(REUSED());
      await fail(NETWORK());
      expect(keys()[1]).not.toBe(keys()[0]);
      if (reloads) await reload(view);
      if (changes) await newAmount();

      await tapSave();

      expect(keys()).toHaveLength(3);
      expect(keys()[2]).toBe(keys()[1]);
    },
  );

  it('CA-RF06-114 haber visto el aviso al recuperar no cuenta: el primer «Guardar» va con la clave conservada', async () => {
    const view = await openFilled();
    await fail(NETWORK());
    await reload(view);
    expect(notices()).toBe(1);
    await newAmount();

    await tapSave();

    expect(keys()[1]).toBe(keys()[0]);
  });

  it.each([
    ['escritorio', DESKTOP],
    ['móvil', MOBILE],
  ])(
    'CA-RF06-126 en %s, con el aviso ya a la vista, el 422 lo repite junto a «Guardar»',
    async (_c, width) => {
      setWidth(width);
      create.mockRejectedValueOnce(NETWORK());
      const view = await openRegister();
      if (width === DESKTOP) {
        await screen.findByRole('button', { name: 'Alimentación' });
        await fillIn();
      } else await toMobileSummary();
      await press('Guardar');
      await view.close();
      await openRegister();
      await screen.findByRole('button', { name: 'Guardar' });
      expect(notices()).toBe(1);
      create.mockRejectedValueOnce(REUSED());

      await press('Guardar');

      expect(create).toHaveBeenCalledTimes(2);
      expect(notices()).toBe(2);
      expect(screen.queryByText(GENERIC)).toBeNull();
    },
  );
});

describe('Rechazos claros', () => {
  it.each([CLEAR[0], CLEAR[3]])(
    'CA-RF06-115 tras un %s sin envíos sin confirmar, cambiar el método da clave nueva y no avisa',
    async (_c, error) => {
      await openFilled();
      await fail(error());
      await change(() => chooseVisa());

      await tapSave();

      expect(keys()[1]).not.toBe(keys()[0]);
      expect(notices()).toBe(0);
    },
  );

  it.each(CLEAR)(
    'CA-RF06-116 un %s después de uno sin confirmar no suelta la clave ni el aviso',
    async (_c, error) => {
      const view = await openFilled();
      await fail(NETWORK());
      await fail(error());
      await change(() => fireEvent.changeText(noteField(), 'otra'));
      await fail(NETWORK());

      expect(keys()[2]).toBe(keys()[0]);
      await reload(view);
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
    },
  );

  it('CA-RF06-104 tras un 422, un rechazo claro del envío con clave nueva no quita el aviso al recargar', async () => {
    const view = await openFilled();
    await fail(REUSED());
    await fail(BAD_REQUEST());
    expect(keys()[1]).not.toBe(keys()[0]);

    await reload(view);

    expect(screen.getByText(WARNING)).toBeOnTheScreen();
  });
});

describe('El primer envío contesta tarde', () => {
  async function leftAndReturned() {
    const answer = pendingFirst();
    const view = await openFilled();
    await tapSave();
    const back = await reload(view);
    return { answer, view: back };
  }

  it.each([
    ['antes de cambiar el dato', true],
    ['después de cambiar el dato', false],
  ])(
    'CA-RF06-117 si el éxito llega %s, «Guardar» va con la misma clave',
    async (_c, answersFirst) => {
      const { answer } = await leftAndReturned();
      if (answersFirst) await answer();
      await newAmount();
      if (!answersFirst) await answer();

      await fail(REUSED());

      expect(keys()).toHaveLength(2);
      expect(keys()[1]).toBe(keys()[0]);
    },
  );

  it.each([
    ['antes de cambiar el dato', true],
    ['después de cambiar el dato', false],
  ])(
    'CA-RF06-117 si el éxito llega %s y salgo sin guardar, al volver veo el aviso',
    async (_c, answersFirst) => {
      const { answer, view } = await leftAndReturned();
      if (answersFirst) await answer();
      await newAmount();
      if (!answersFirst) await answer();

      await reload(view);

      expectAmount(amountField(), '$ 99.000,00');
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      expect(create).toHaveBeenCalledTimes(1);
    },
  );

  const LATE: [string, Error | undefined][] = [
    ['un éxito', undefined],
    ['un rechazo claro', BAD_REQUEST()],
    ['un fallo', NETWORK()],
  ];

  it.each(LATE.slice(0, 2))(
    'CA-RF06-125 %s del primero con el segundo todavía en camino no quita la duda',
    async (_c, late) => {
      const { answer, view } = await leftAndReturned();
      await newAmount();
      create.mockReturnValueOnce(new Promise(() => undefined));
      await tapSave();
      expect(keys()[1]).toBe(keys()[0]);

      await answer(late);
      await reload(view);

      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await change(() => writeAmount('77000'));
      await tapSave();
      expect(keys()[2]).toBe(keys()[0]);
    },
  );

  it.each(LATE)(
    'CA-RF06-125 %s tardío del primero no quita el «ya avisado» del segundo (422)',
    async (_c, late) => {
      const { answer, view } = await leftAndReturned();
      await newAmount();
      await fail(REUSED());
      expect(keys()[1]).toBe(keys()[0]);

      await answer(late);
      await reload(view);

      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await tapSave();
      expect(keys()[2]).not.toBe(keys()[0]);
    },
  );

  it.each(LATE)(
    'CA-RF06-125 %s tardío del primero no quita la duda del segundo sin confirmar',
    async (_c, late) => {
      const { answer, view } = await leftAndReturned();
      await newAmount();
      await fail(NETWORK());
      expect(keys()[1]).toBe(keys()[0]);

      await answer(late);
      await reload(view);

      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await tapSave();
      expect(keys()[2]).toBe(keys()[0]);
    },
  );
});
