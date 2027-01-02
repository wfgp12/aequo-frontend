import './helpers/debt-register-mocks';
import NewLoan from '@/app/new-loan';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans, RegisteredLoan } from '@/lib/api/debts';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { NETWORK, pending, textsInOrder, UUID } from './helpers/cards';
import {
  amountField,
  back,
  button,
  debtsAsked,
  expectEmptyStart,
  failDebts,
  gone,
  holdDebts,
  JUAN_PAID,
  mount,
  NOTE_STEP,
  noteField,
  NOTICE,
  OPTION_LOAN,
  prepare,
  QUESTION_INCOME,
  save,
  saveAndConfirm,
  see,
  serveDebts,
  settle,
  tap,
  toLenders,
  toLoanSummary,
  writeNote,
  writeValue,
  fromMethodToSummary,
} from './helpers/debt-register';
import { withCode } from './helpers/errors';
import * as loans from './helpers/loans';
import { router } from './helpers/router-mock';
import { expectInWindow } from './helpers/feedback';

// El préstamo desde «Registrar ingreso» y el medio de pago, también en /new-loan (criteria/23-debts-from-register.md,
// CA-RF34-R01 a R07, CA-RF35-R01, CA-RF36-R01 y CA-RF05-R23, issue #176). Hoy es el 31 de diciembre de 2026.
const NEW = '+ Nuevo prestamista';
const LOAD_FAILED = loans.TEXT.errorLoad;
const HOW = '¿Cómo lo recibiste?';
const row = (name: string) => screen.queryByRole('button', { name });
const newLender = async (name: string) => {
  await tap(NEW);
  await fireEvent.changeText(screen.getByLabelText('¿Cómo se llama?'), name);
  await tap('Siguiente');
};
const DAD_FIXED: DebtWithLoans = {
  ...loans.DAD,
  interestType: 'FIXED_AMOUNT',
  interestValue: 50000,
};

beforeEach(() => prepare());
afterEach(() => jest.useRealTimers());

describe('¿Quién te prestó?', () => {
  it('CA-RF34-R01 lista cada persona una vez, «+ Nuevo prestamista» y «Atrás»', async () => {
    await toLenders();

    expect(await screen.findByRole('button', { name: 'Papá' })).toBeOnTheScreen();
    for (const name of ['Bancolombia', 'Papá', 'Juan']) {
      expect(screen.getAllByText(name)).toHaveLength(1);
    }
    expect(button(NEW)).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
  });

  it('CA-RF34-R01 un prestamista nuevo escribe su nombre, de hasta 50 caracteres', async () => {
    await toLenders();
    await tap(NEW);
    const field = screen.getByLabelText('¿Cómo se llama?');

    expect(field.props.maxLength).toBe(50);
    expect(button('Siguiente')).toBeDisabled();
    await fireEvent.changeText(field, '   ');
    expect(button('Siguiente')).toBeDisabled();
    await fireEvent.changeText(field, 'Marta');
    expect(button('Siguiente')).not.toBeDisabled();
  });

  it('CA-RF34-R02 mientras carga ve el indicador y «Atrás»', async () => {
    holdDebts();

    await toLenders();

    expect(screen.getByLabelText('Cargando tus préstamos')).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'x'), LOAD_FAILED],
  ])('CA-RF34-R02 %s: avisa y permite reintentar', async (_c, failure, message) => {
    failDebts(failure);
    await toLenders();

    await see(message);
    expect(button('Atrás')).toBeOnTheScreen();

    serveDebts();
    await tap('Reintentar');

    expect(await screen.findByRole('button', { name: 'Papá' })).toBeOnTheScreen();
  });

  it('CA-RF34-R02 sin préstamos ve solo «+ Nuevo prestamista» y «Atrás»', async () => {
    serveDebts([]);

    await toLenders();

    expect(await screen.findByRole('button', { name: NEW })).toBeOnTheScreen();
    expect(row('Papá')).toBeNull();
    expect(button('Atrás')).toBeOnTheScreen();
  });
});

describe('Interés, medio de pago y resumen', () => {
  it.each([
    ['lo toca', () => tap('Papá')],
    ['escribe « papá »', () => newLender(' papá ')],
  ])('CA-RF35-R01 a quien ya le debes no se le pregunta el interés (%s)', async (_c, choose) => {
    serveDebts([DAD_FIXED]);
    await toLenders();
    await screen.findByRole('button', { name: 'Papá' });

    await choose();

    await see(HOW);
    gone('¿Tiene interés?');
    await fromMethodToSummary();
    expect(loans.flat()).toContain('Condiciones Interés total: $ 50.000');
    await saveAndConfirm();
    expect(loans.dataSent()).toStrictEqual({
      creditor: 'Papá',
      amount: 500000,
      date: '2026-12-31',
      paymentMethod: 'CASH',
    });
  });

  it.each([
    ['un nombre nuevo', () => newLender('Marta'), 'Marta'],
    ['«Juan», con las deudas pagadas', () => tap('Juan'), 'Juan'],
  ])('CA-RF36-R01 a %s se le pregunta el interés', async (_c, choose, creditor) => {
    await toLenders();
    await screen.findByRole('button', { name: 'Papá' });

    await choose();

    await see('¿Tiene interés?');
    expect(button('Sin interés')).toBeSelected();
    expect(button('Cada mes')).toBeOnTheScreen();
    expect(button('Valor fijo')).toBeOnTheScreen();
    await tap('Cada mes');
    await fireEvent.changeText(screen.getByLabelText('Porcentaje de interés al mes'), '2');
    await tap('Siguiente');
    await see(HOW);
    await fromMethodToSummary();
    await saveAndConfirm();
    expect(loans.dataSent()).toStrictEqual({
      creditor,
      amount: 500000,
      date: '2026-12-31',
      paymentMethod: 'CASH',
      interestType: 'RATE',
      interestValue: 0.02,
    });
  });

  it('CA-RF36-R01 «Valor fijo» se envía como FIXED_AMOUNT', async () => {
    await toLenders();
    await tap('Juan');
    await tap('Valor fijo');
    await writeValue('50000');
    await tap('Siguiente');
    await fromMethodToSummary();

    await saveAndConfirm();

    expect(loans.dataSent()).toMatchObject({
      interestType: 'FIXED_AMOUNT',
      interestValue: 50000,
    });
  });

  it('CA-RF34-R03 la fecha, la nota y el resumen', async () => {
    await toLenders();
    await tap('Juan');
    await tap('Siguiente');
    await tap('Efectivo');
    await see('¿Cuándo fue?');
    expect(button('Hoy')).toBeSelected();

    await tap('Siguiente');

    await see(NOTE_STEP);
    const shown = loans.flat();
    for (const part of [
      '$ 500.000',
      'Te prestó Juan',
      'Condiciones Sin interés',
      'Método Efectivo',
      'Fecha Hoy',
    ]) {
      expect(shown).toContain(part);
    }
    expect(screen.getByText(loans.TEXT.borrowedMoney)).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
    expect(button('Guardar')).toBeOnTheScreen();
  });
});

describe('Guardar el préstamo', () => {
  it('CA-RF34-R04 guarda un préstamo, no un ingreso, una sola vez y sin dejar cambiar nada', async () => {
    const response = pending<RegisteredLoan>();
    loans.registerMock().mockReturnValue(response.promise);
    await toLoanSummary();
    const saveButton = button('Guardar');

    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);
    await settle();

    expect(loans.registerMock()).toHaveBeenCalledTimes(1);
    expect(loans.keySent()).toMatch(UUID);
    gone('Guardar');
    expect(saveButton).toBeDisabled();
    await fireEvent.press(button('Atrás'));
    await fireEvent.press(button('Cerrar'));
    await fireEvent.press(button(/^Método /));
    gone(HOW);
    gone('¿Seguro que quieres cancelar?');
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByText(NOTE_STEP)).toBeOnTheScreen();

    await act(async () => response.resolvePromise(loans.registered()));
    await see('¡Listo!');
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('CA-RF34-R05 la confirmación dice quién prestó cuánto y ofrece «Listo» y «Registrar otro»', async () => {
    await toLoanSummary();

    await saveAndConfirm();

    expect(screen.getByText('Registramos que Juan te prestó $ 500.000.')).toBeOnTheScreen();
    expect(screen.getByText(loans.TEXT.borrowedMoney)).toBeOnTheScreen();
    expect(button('Registrar otro')).toBeOnTheScreen();
    await tap('Listo');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF34-R05 al sumar a una deuda lo dice así', async () => {
    loans.registerMock().mockResolvedValue(loans.registered('Papá', 200000, false));
    await toLenders('200000');
    await tap('Papá');
    await fromMethodToSummary();

    await saveAndConfirm();

    expect(screen.getByText('Sumamos $ 200.000 a lo que ya le debes a Papá.')).toBeOnTheScreen();
  });

  const failure = (status: number, code: string) => withCode(status, code, 'mensaje del servidor');

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['en proceso', failure(409, 'IDEMPOTENCY_IN_PROGRESS'), loans.TEXT.inProgress],
    ['otro interés', failure(409, 'DEBT_INTEREST_MISMATCH'), loans.TEXT.interestDifferent],
    ['simultáneo', failure(409, 'DEBT_CONCURRENT_REGISTRATION'), loans.TEXT.concurrent],
    ['400', failure(400, 'VALIDATION_ERROR'), loans.TEXT.errorSave],
    ['500', failure(500, 'INTERNAL_ERROR'), loans.TEXT.errorSave],
    ['422', failure(422, 'IDEMPOTENCY_KEY_REUSED'), NOTICE],
  ])('CA-RF34-R06 %s: avisa como alerta y el resumen sigue', async (_c, error, message) => {
    loans.registerMock().mockRejectedValueOnce(error);
    await toLoanSummary();

    await save();

    await expectInWindow(message);
    expect(loans.flat()).toContain('Te prestó Juan');
    gone('mensaje del servidor');
    if (message === NOTICE) gone(loans.TEXT.errorSave);
  });

  it('CA-RF34-R06 ante un 401 no muestra un aviso propio', async () => {
    loans.registerMock().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await toLoanSummary();

    await save();

    expect(screen.queryByRole('alert')).toBeNull();
    gone('¡Listo!');
  });
});

describe('El medio de pago del préstamo', () => {
  /** Las dos entradas al préstamo: «Registrar ingreso» y /new-loan. */
  const ENTRIES: [string, () => Promise<unknown>][] = [
    ['Registrar ingreso', () => toLenders()],
    [
      '/new-loan',
      async () => {
        await mount(<NewLoan />);
        await writeValue('500000');
        await tap('Siguiente');
      },
    ],
  ];
  const WHO: [string, () => Promise<unknown>][] = [
    ['a quien ya le debes', () => tap('Papá')],
    [
      'alguien nuevo, tras el interés',
      async () => {
        await tap('Juan');
        await tap('Siguiente');
      },
    ],
  ];

  describe.each(ENTRIES)('en %s', (_entry, open) => {
    it.each(WHO)('CA-RF34-R07 con %s, el paso 3 es «¿Cómo lo recibiste?»', async (_c, choose) => {
      await open();

      await choose();

      await see(HOW);
      expect(screen.getByText('3 de 5')).toBeOnTheScreen();
      for (const name of ['Efectivo', 'Tarjeta débito', 'Transferencia']) {
        expect(button(name)).not.toBeSelected();
      }
      expect(row('Tarjeta crédito')).toBeNull();
      expect(button('Atrás')).toBeOnTheScreen();
      await tap('Efectivo');
      await see('¿Cuándo fue?');
    });

    it.each([
      ['Efectivo', 'CASH'],
      ['Tarjeta débito', 'DEBIT'],
      ['Transferencia', 'TRANSFER'],
    ])('CA-RF34-R07 con %s se envía paymentMethod %s', async (method, paymentMethod) => {
      await open();
      await tap('Papá');
      await fromMethodToSummary(method);
      expect(loans.flat()).toContain(`Método ${method}`);

      await saveAndConfirm();

      expect(loans.dataSent().paymentMethod).toBe(paymentMethod);
    });

    it('CA-RF34-R07 desde el resumen se corrige el medio, y lo demás queda', async () => {
      await open();
      await tap('Papá');
      await fromMethodToSummary('Tarjeta débito');
      await writeNote('Arriendo');

      await tap(/^Método /);
      await see(HOW);
      expect(button('Tarjeta débito')).toBeSelected();
      await back();
      await see(NOTE_STEP);
      expect(loans.flat()).toContain('Método Tarjeta débito');

      await tap(/^Método /);
      await tap('Transferencia');

      await see(NOTE_STEP);
      expect(loans.flat()).toContain('Método Transferencia');
      expect(noteField()).toHaveDisplayValue('Arriendo');

      // Lo corregido es lo que se envía
      await saveAndConfirm();
      expect(loans.dataSent()).toMatchObject({ creditor: 'Papá', paymentMethod: 'TRANSFER' });
    });
  });
});

describe('«Registrar otro» tras un préstamo', () => {
  it('CA-RF05-R23 empieza un ingreso vacío y guarda con otra clave', async () => {
    await toLenders();
    await tap('Juan');
    await tap('Cada mes');
    await fireEvent.changeText(screen.getByLabelText('Porcentaje de interés al mes'), '2');
    await tap('Siguiente');
    // Con «Ayer», para que una fecha arrastrada al siguiente registro se note
    await tap('Transferencia');
    await tap('Ayer');
    await tap('Siguiente');
    await writeNote('Arriendo');
    await saveAndConfirm();

    await tap('Registrar otro');

    await expectEmptyStart();
    expect(screen.getByText('¿Cuánto recibiste?')).toBeOnTheScreen();
    expect(amountField()).toHaveDisplayValue('');
    await writeValue('500000');
    await tap('Siguiente');
    await see(QUESTION_INCOME);
    const before = debtsAsked();
    await tap(OPTION_LOAN);
    await tap('Juan');
    expect(debtsAsked()).toBeGreaterThan(before);
    expect(button('Sin interés')).toBeSelected();
    await tap('Siguiente');
    expect(button('Transferencia')).not.toBeSelected();
    await tap('Transferencia');
    expect(button('Hoy')).toBeSelected();
    await tap('Siguiente');
    expect(noteField()).toHaveDisplayValue('');
    await saveAndConfirm();

    expect(loans.keySent(1)).not.toBe(loans.keySent(0));
    expect(textsInOrder()).toContain('Registrar otro');
  });

  it('CA-RF06-70 el préstamo de /new-loan no ofrece «Registrar otro»', async () => {
    serveDebts([JUAN_PAID]);
    await mount(<NewLoan />);
    await writeValue('500000');
    await tap('Siguiente');
    await tap('Juan');
    await tap('Siguiente');
    await fromMethodToSummary();

    await saveAndConfirm();

    expect(button('Listo')).toBeOnTheScreen();
    expect(row('Registrar otro')).toBeNull();
  });
});
