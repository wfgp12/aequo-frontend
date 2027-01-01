import { ApiError, NetworkError } from '@/lib/api/client';
import type { RegisteredLoan } from '@/lib/api/debts';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { expectNoDoubtAfter, withCode } from './helpers/errors';
import {
  aTheDate,
  aTheNote,
  back,
  BANCOLOMBIA,
  fieldValue,
  keySent,
  dataSent,
  leaveToday,
  selectLender,
  setToday,
  save,
  toInterest,
  toLender,
  toSummary,
  listMock,
  newLender,
  DAD,
  flat,
  registered,
  registerMock,
  next,
  TEXT,
  timesThatReturned,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, pending, NETWORK, UUID } from './helpers/cards';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Guardar un préstamo (criteria/06-prestamos.md, CA-RF34-F16 a F18, F20 y F21 y CA-RF35-F04). El backend se
// simula en el borde del adaptador; hoy es el 28 de noviembre de 2026.
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
}));

const BASE = {
  creditor: 'Juan',
  amount: 500000,
  date: '2026-11-28',
  paymentMethod: 'CASH',
  interestType: 'NO_INTEREST',
};
const note = () => screen.getByLabelText('Nota');

async function saved() {
  await save();
  await screen.findByText('¡Listo!');
}

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue([BANCOLOMBIA, DAD]);
  registerMock().mockReset().mockResolvedValue(registered());
});
afterEach(() => leaveToday());

describe('Guardar el préstamo: lo que se envía', () => {
  it('CA-RF34-F16 envía lo elegido una sola vez, con una clave UUID y sin otros campos', async () => {
    await toSummary();

    await saved();

    expect(registerMock()).toHaveBeenCalledTimes(1);
    expect(dataSent()).toStrictEqual(BASE);
    expect(keySent()).toMatch(UUID);
  });

  it('CA-RF34-F16 envía el valor escrito, la fecha de ayer y la nota recortada', async () => {
    await toInterest('Marta', '1250000');
    await aTheDate();
    await fireEvent.press(button('Ayer'));
    await aTheNote();
    await fireEvent.changeText(note(), '  Para el arriendo  ');

    await saved();

    expect(dataSent()).toStrictEqual({
      creditor: 'Marta',
      amount: 1250000,
      date: '2026-11-27',
      paymentMethod: 'CASH',
      interestType: 'NO_INTEREST',
      description: 'Para el arriendo',
    });
  });

  it('CA-RF34-F16 una nota de solo espacios no se envía', async () => {
    await toSummary();
    await fireEvent.changeText(note(), '    ');

    await saved();

    expect(dataSent()).toStrictEqual(BASE);
  });

  it('CA-RF34-F17 mientras guarda muestra un indicador y el doble toque no repite', async () => {
    const response = pending<RegisteredLoan>();
    registerMock().mockReturnValue(response.promise);
    await toSummary();
    const buttonSave = button('Guardar');

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(registerMock()).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Guardar')).toBeNull();
    expect(buttonSave).toBeDisabled();
    expect(back()).toBeDisabled();

    await act(async () => response.resolvePromise(registered()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(registerMock()).toHaveBeenCalledTimes(1);
  });
});

describe('Guardar el préstamo: la confirmación', () => {
  it('CA-RF34-F18 un préstamo nuevo: dice quién prestó cuánto y "Listo" regresa a "Mis préstamos"', async () => {
    await toSummary();

    await saved();

    expect(screen.getByText('Registramos que Juan te prestó $ 500.000.')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.borrowedMoney)).toBeOnTheScreen();

    await fireEvent.press(button('Listo'));

    expect(timesThatReturned()).toBe(1);
  });

  it('CA-RF35-F04 al sumar a una deuda dice cuánto se sumó, nunca el total', async () => {
    registerMock().mockResolvedValue(registered('Papá', 200000, false));
    await toLender('200000');
    await selectLender('Papá');
    await aTheNote();

    await saved();

    expect(screen.getByText('Sumamos $ 200.000 a lo que ya le debes a Papá.')).toBeOnTheScreen();
    expect(screen.queryByText(/te prestó/)).toBeNull();
    // Lo que ya debía (200.000 + 500.000) no se suma en la app
    expect(flat()).not.toMatch(/700\.000|900\.000|total/i);
  });
});

describe('Guardar el préstamo: errores', () => {
  const of = (status: number, code: string) =>
    withCode(status, code, 'mensaje del servidor', 'acción del servidor');

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['409 en proceso', of(409, 'IDEMPOTENCY_IN_PROGRESS'), TEXT.inProgress],
    ['409 interés distinto', of(409, 'DEBT_INTEREST_MISMATCH'), TEXT.interestDifferent],
    ['409 registro simultáneo', of(409, 'DEBT_CONCURRENT_REGISTRATION'), TEXT.concurrent],
    ['400', of(400, 'VALIDATION_ERROR'), TEXT.errorSave],
    [
      '422',
      of(422, 'IDEMPOTENCY_KEY_REUSED'),
      'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
    ],
    ['500', of(500, 'INTERNAL_ERROR'), TEXT.errorSave],
    ['500 sin code', new ApiError(500, 'Internal server error'), TEXT.errorSave],
  ])(
    'CA-RF34-F20 %s: avisa como alerta, el resumen sigue y puede volver a guardar',
    async (_case, failure, message) => {
      registerMock().mockRejectedValueOnce(failure);
      await toSummary();

      await save();

      await expectInWindow(message);
      expectNoDoubtAfter(failure);
      expect(flat()).toContain('Valor $ 500.000');
      expect(flat()).toContain('Te prestó Juan');
      expect(flat()).not.toContain(failure.message);
      expect(flat()).not.toContain('acción del servidor');

      await saved();
      expect(registerMock()).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF34-F20 ante un 401 no muestra un aviso propio', async () => {
    registerMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await toSummary();

    await save();
    await act(async () => {});

    expect(registerMock()).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('¡Listo!')).toBeNull();
  });
});

describe('Guardar el préstamo: la clave de idempotencia', () => {
  async function withAFirstFailure(failure: Error = new NetworkError()) {
    registerMock().mockRejectedValueOnce(failure);
    await toSummary();
    await save();
    await screen.findAllByRole('alert');
  }

  async function otherKey() {
    await saved();
    expect(registerMock()).toHaveBeenCalledTimes(2);
    expect(keySent(1)).toMatch(UUID);
    expect(keySent(1)).not.toBe(keySent(0));
  }

  // Solo tras un rechazo claro, cambiar un dato da otra clave (criteria/16, CA-RF06-153)
  const rejection = () => withCode(400, 'VALIDATION_ERROR');

  async function goBack(to: string[]) {
    for (const title of to) {
      await fireEvent.press(back());
      await screen.findByText(title);
    }
  }

  it('CA-RF34-F21 reintentar sin cambiar nada usa la misma clave y los mismos datos', async () => {
    await withAFirstFailure();

    await saved();

    expect(keySent(1)).toBe(keySent(0));
    expect(dataSent(1)).toStrictEqual(dataSent(0));
  });

  it('CA-RF34-F21 si cambia la nota, la clave es nueva', async () => {
    await withAFirstFailure(rejection());
    await dismissWindow();

    await fireEvent.changeText(note(), 'Para el arriendo');

    await otherKey();
  });

  it('CA-RF34-F21 si cambia la fecha, la clave es nueva', async () => {
    await withAFirstFailure(rejection());
    await dismissWindow();

    await goBack(['¿Cuándo fue?']);
    await fireEvent.press(button('Ayer'));
    await aTheNote();

    await otherKey();
  });

  it('CA-RF34-F21 si cambia el interés, la clave es nueva', async () => {
    await withAFirstFailure(rejection());
    await dismissWindow();

    await goBack(['¿Cuándo fue?', '¿Cómo lo recibiste?', '¿Tiene interés?']);
    await fireEvent.press(button('Valor fijo'));
    await fireEvent.changeText(fieldValue(), '5000000');
    await aTheDate();
    await aTheNote();

    await otherKey();
  });

  it('CA-RF34-F21 si cambia quién prestó, la clave es nueva', async () => {
    await withAFirstFailure(rejection());

    await goBack(['¿Cuándo fue?', '¿Cómo lo recibiste?', '¿Tiene interés?', '¿Quién te prestó?']);
    await selectLender('Papá');
    await aTheNote();

    await otherKey();
    expect(dataSent(1).creditor).toBe('Papá');
  });

  it('CA-RF34-F21 si cambia el valor, la clave es nueva', async () => {
    await withAFirstFailure(rejection());
    await dismissWindow();

    await goBack([
      '¿Cuándo fue?',
      '¿Cómo lo recibiste?',
      '¿Tiene interés?',
      '¿Quién te prestó?',
      '¿Cuánto te prestaron?',
    ]);
    await fireEvent.changeText(fieldValue(), '75000000');
    await fireEvent.press(next());
    await screen.findByText('¿Quién te prestó?');
    await newLender('Juan');
    await screen.findByText('¿Tiene interés?');
    await aTheDate();
    await aTheNote();

    await otherKey();
    expect(dataSent(1).amount).toBe(750000);
  });

  it('CA-RF34-F21 si la clave ya se usó, el siguiente intento lleva una nueva', async () => {
    await withAFirstFailure(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

    await otherKey();
  });
});
