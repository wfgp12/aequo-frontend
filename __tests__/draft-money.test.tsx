import { createPurchase } from '@/lib/api/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { leaveClock, useClock, wait } from './helpers/card-purchase';
import { device, diskText, releaseWrites, resetDevice, disk } from './helpers/device-storage';
import { openRegister, press, RECOVERED, settle, toMobileSummary, WARNING } from './helpers/draft';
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
  writeAmount,
} from './helpers/register-desktop';
import { UUID } from './helpers/cards';
import { expectAmount } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// El borrador y el dinero: no duplicar y cuándo se borra (criteria/14-borrador-registro.md, CA-RF06-88, 90, 92 y 97
// a 105, issue #145). Formulario de escritorio; hoy es el 19 de noviembre de 2026 (reloj simulado).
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
const keys = () => create.mock.calls.map((call) => call[1]);

const NETWORK = () => new NetworkError();
const UNCONFIRMED: [string, () => Error][] = [
  ['sin conexión', NETWORK],
  ['un 500', () => new ApiError(500, 'x')],
  ['un 409 en proceso', () => new ApiError(409, 'x', 'IDEMPOTENCY_IN_PROGRESS')],
  ['la clave ya usada', () => new ApiError(422, 'x', 'IDEMPOTENCY_KEY_REUSED')],
];
const REJECTED: [string, () => Error][] = [
  ['400', () => new ApiError(400, 'x', 'VALIDATION_ERROR')],
  ['401', () => new ApiError(401, 'x')],
  ['404', () => new ApiError(404, 'x', 'CATEGORY_NOT_FOUND')],
  ['422 de validación', () => new ApiError(422, 'x', 'VALIDATION_ERROR')],
];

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
  return open();
}
async function openFilled() {
  const view = await open();
  await fillIn();
  await settle();
  return view;
}
async function fillCard() {
  await writeAmount('1254700');
  await fireEvent.press(chip('Alimentación'));
  await chooseVisa();
  await settle();
}
const expectEmpty = () => {
  expect(amountField().props.value).toBe('');
  expect(screen.queryByText(RECOVERED)).toBeNull();
};

beforeEach(() => {
  resetDevice();
  setWidth(DESKTOP);
  useClock();
  serve();
});
afterEach(() => leaveClock());

describe('La clave de idempotencia del borrador', () => {
  it('CA-RF06-97 la clave se guarda antes de enviar y sigue tras recargar con la petición en camino', async () => {
    let writtenBeforeSending = false;
    create.mockImplementation((_data, key) => {
      writtenBeforeSending = diskText().includes(key);
      return new Promise(() => undefined);
    });
    const view = await openFilled();
    await tapSave();
    expect(writtenBeforeSending).toBe(true);

    await reload(view);
    await tapSave();

    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
  });

  it('CA-RF06-98 al reintentar 22 horas después, sin cambios, van la misma clave y los mismos datos', async () => {
    const view = await openFilled();
    await fail(NETWORK());
    later(22);

    await reload(view);
    await tapSave();

    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
  });

  it('CA-RF06-98 en la compra con tarjeta también', async () => {
    buy.mockRejectedValueOnce(NETWORK());
    const view = await open();
    await fillCard();
    await tapSave();
    later(22);

    await reload(view);
    await wait(400);
    await tapSave();

    expect(buy.mock.calls[1]).toEqual(buy.mock.calls[0]);
  });

  it('CA-RF06-99 tras un rechazo claro, si cambia un dato la clave es otra', async () => {
    const view = await openFilled();
    await fail(REJECTED[0][1]());

    await reload(view);
    await fireEvent.changeText(noteField(), 'cambio');
    await tapSave();

    expect(keys()[1]).toMatch(UUID);
    expect(keys()[1]).not.toBe(keys()[0]);
  });

  it('CA-RF06-100 con la clave ya usada, el siguiente envío tras recargar lleva otra', async () => {
    const view = await openFilled();
    await fail(new ApiError(422, 'x', 'IDEMPOTENCY_KEY_REUSED'));

    await reload(view);
    await tapSave();

    expect(keys()[1]).toMatch(UUID);
    expect(keys()[1]).not.toBe(keys()[0]);
  });

  it('CA-RF06-101 si el teléfono no deja escribir, se envía una sola vez con su clave', async () => {
    device.failWrites = true;
    await openFilled();

    await tapSave();

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
    expect(keys()[0]).toMatch(UUID);
  });
});

describe('El aviso de envío sin confirmar', () => {
  it.each(UNCONFIRMED)(
    'CA-RF06-102 tras %s y recargar, avisa antes de guardar',
    async (_c, error) => {
      const view = await openFilled();
      expect(screen.queryByText(WARNING)).toBeNull();
      await fail(error());

      await reload(view);

      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      expect(screen.getByText(/Revisa Movimientos antes de guardar/)).toBeOnTheScreen();
      expect(create).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF06-102 en la compra con tarjeta manda a revisar el detalle de la tarjeta', async () => {
    buy.mockRejectedValueOnce(NETWORK());
    const view = await open();
    await fillCard();
    await tapSave();

    await reload(view);

    expect(screen.getByText(/Revisa el detalle de la tarjeta antes de guardar/)).toBeOnTheScreen();
  });

  it.each(REJECTED)('CA-RF06-103 un rechazo claro (%s) no avisa', async (_c, error) => {
    const view = await openFilled();
    await fail(error());

    await reload(view);

    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it.each(REJECTED)('CA-RF06-104 un %s posterior no quita el aviso', async (_c, error) => {
    const view = await openFilled();
    await fail(NETWORK());
    await fail(error());

    await reload(view);

    expect(screen.getByText(WARNING)).toBeOnTheScreen();
  });

  it('CA-RF06-104 cambiar un dato tampoco quita el aviso', async () => {
    let view = await openFilled();
    await fail(NETWORK());
    view = await reload(view);
    await writeAmount('99000');
    await settle();

    await reload(view);

    expect(screen.getByText(WARNING)).toBeOnTheScreen();
  });

  it('CA-RF06-105 las 23 horas cuentan desde el primer envío: los reintentos no reinician la cuenta', async () => {
    let view = await openFilled();
    await fail(NETWORK());
    later(22);
    view = await reload(view);
    await fail(NETWORK());
    expect(keys()[1]).toBe(keys()[0]);
    later(1);

    await reload(view);
    expect(screen.getByText(WARNING)).toBeOnTheScreen();
    await tapSave();

    expect(keys()[2]).toMatch(UUID);
    expect(keys()[2]).not.toBe(keys()[0]);
  });

  it('CA-RF06-105 con el formulario todavía abierto a las 23 horas no reutiliza la clave y avisa antes de enviar', async () => {
    await openFilled();
    await fail(NETWORK());
    later(23);
    const visible = screen.queryByText(WARNING) !== null;

    await tapSave();
    if (!visible) {
      expect(create).toHaveBeenCalledTimes(1);
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await tapSave();
    }

    expect(create).toHaveBeenCalledTimes(2);
    expect(keys()[1]).not.toBe(keys()[0]);
  });
});

describe('Recarga con el envío todavía en camino', () => {
  async function sentAndReloaded() {
    create.mockReturnValueOnce(new Promise(() => undefined));
    const view = await openFilled();
    await tapSave();
    return reload(view);
  }

  it('CA-RF06-102 al recuperar se ve el aviso', async () => {
    await sentAndReloaded();

    expect(screen.getByText(WARNING)).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-105 23 horas después se envía con una clave nueva', async () => {
    const view = await sentAndReloaded();
    later(23);

    await reload(view);
    expect(screen.getByText(WARNING)).toBeOnTheScreen();
    await tapSave();

    expect(keys()[1]).toMatch(UUID);
    expect(keys()[1]).not.toBe(keys()[0]);
  });
});

describe('El aviso en móvil', () => {
  beforeEach(() => setWidth(MOBILE));

  async function failedOnSummary() {
    create.mockRejectedValueOnce(NETWORK());
    const view = await openRegister();
    await toMobileSummary();
    await press('Guardar');
    await dismissWindow();
    return view;
  }

  it('CA-RF06-102 el resumen recuperado muestra el aviso', async () => {
    const view = await failedOnSummary();

    await view.close();
    await openRegister();

    expect(await screen.findByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByText(WARNING)).toBeOnTheScreen();
  });

  it('CA-RF06-105 con el formulario abierto a las 23 horas, el primer «Guardar» avisa sin enviar', async () => {
    await failedOnSummary();
    later(23);
    const visible = screen.queryByText(WARNING) !== null;

    await press('Guardar');
    if (!visible) {
      expect(create).toHaveBeenCalledTimes(1);
      expect(screen.getByText(WARNING)).toBeOnTheScreen();
      await press('Guardar');
    }

    expect(create).toHaveBeenCalledTimes(2);
    expect(keys()[1]).not.toBe(keys()[0]);
  });
});

describe('Cuándo se borra el borrador', () => {
  it('CA-RF06-88 al guardar un movimiento recuperado con éxito queda vacío', async () => {
    let view = await openFilled();
    view = await reload(view);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();

    await tapSave();
    await screen.findByText('¡Listo!');

    await reload(view);
    expectEmpty();
  });

  it('CA-RF06-88 al guardar una compra con tarjeta también', async () => {
    let view = await open();
    await fillCard();
    view = await reload(view);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    await wait(400);

    await press('Guardar');
    await screen.findByText('¡Listo!');

    await reload(view);
    expectEmpty();
  });

  it('CA-RF06-90 una escritura pendiente no revive el borrador ya guardado', async () => {
    const view = await openFilled();
    expect(disk.size).toBeGreaterThan(0);
    device.holdWrites = true;
    await fireEvent.changeText(noteField(), 'almuerzo');

    await fireEvent.press(save());
    await settle();
    await releaseWrites();
    await screen.findByText('¡Listo!');
    await settle();

    await reload(view);
    expectEmpty();
  });

  it.each([
    ['sin conexión', NETWORK],
    ['un 400', REJECTED[0][1]],
  ])('CA-RF06-92 si guardar falla (%s), tras recargar el borrador sigue', async (_c, error) => {
    const view = await openFilled();
    await fail(error());

    await reload(view);

    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    expectAmount(amountField(), '$ 45.000,00');
  });
});

describe('Huecos de la revisión del código', () => {
  /** Borrador de ayer con «Hoy» tocado, recuperado hoy (20 de noviembre). */
  async function yesterdayDraft() {
    const view = await openFilled();
    await fireEvent.press(chip('Hoy'));
    await settle();
    later(24);
    return reload(view);
  }

  it('CA-RF06-88 un borrador de ayer con «Hoy» se borra al guardarlo hoy', async () => {
    const view = await yesterdayDraft();
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();

    await tapSave();
    await screen.findByText('¡Listo!');
    expect(create.mock.calls[0][0].date).toBe('2026-11-20');

    await reload(view);
    expectEmpty();
  });

  it('CA-RF06-107 sin confirmar, el borrador de ayer con «Hoy» conserva la fecha enviada y la clave', async () => {
    const view = await yesterdayDraft();
    await fail(NETWORK());
    later(22);

    await reload(view);
    await tapSave();

    expect(create.mock.calls[0][0].date).toBe('2026-11-20');
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
  });

  it('CA-RF06-91 si el éxito del primer envío llega con el formulario ya reabierto, «Guardar» no crea otro', async () => {
    let succeed!: () => void;
    create.mockReturnValueOnce(new Promise((resolve) => (succeed = () => resolve({} as never))));
    const view = await openFilled();
    await tapSave();
    await reload(view);
    expectAmount(amountField(), '$ 45.000,00');

    await act(async () => succeed());
    await settle();
    const again = screen.queryByRole('button', { name: 'Guardar' });
    if (again) await fireEvent.press(again);
    await settle();

    expect(new Set(keys()).size).toBe(1);
  });

  it('CA-RF06-105 con la clave caducada, dos toques seguidos en «Guardar» avisan y no envían', async () => {
    await openFilled();
    await fail(NETWORK());
    later(23);
    // Con el aviso ya a la vista, «Guardar» sí envía (D1): entonces el doble toque envía una sola vez
    const visible = screen.queryByText(WARNING) !== null;
    const button = save();

    await act(async () => {
      await Promise.all([fireEvent.press(button), fireEvent.press(button)]);
    });
    await settle();

    expect(create).toHaveBeenCalledTimes(visible ? 2 : 1);
    expect(screen.queryByText(visible ? '¡Listo!' : WARNING)).toBeOnTheScreen();
  });
});
