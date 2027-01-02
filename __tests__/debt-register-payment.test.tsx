import './helpers/debt-register-mocks';
import { createPurchase } from '@/lib/api/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { RegisteredDebtPayment } from '@/lib/api/debts';
import { createTransaction } from '@/lib/api/transactions';
import { longDate } from '@/lib/utils/dates';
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
  NOTE_STEP,
  noteField,
  NOTICE,
  OPTION_PAYMENT,
  prepare,
  QUESTION_EXPENSE,
  reload,
  save,
  saveAndConfirm,
  see,
  serveDebts,
  settle,
  tap,
  toDebts,
  toPaymentSummary,
  writeNote,
  writeValue,
} from './helpers/debt-register';
import { withCode } from './helpers/errors';
import { classesOf, drawn } from './helpers/jsx-spy';
import * as loans from './helpers/loans';
import { router } from './helpers/router-mock';
import { DESKTOP, setWidth } from './helpers/register-desktop';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// El abono a un préstamo desde «Registrar egreso» (criteria/23-debts-from-register.md, CA-RF37-R01 a R15 y
// CA-RF05-R23, issue #176). Hoy es el 31 de diciembre de 2026.
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);

const BANK = 'Bancolombia, Saldo $ 1.020.000';
const DAD = 'Papá, Saldo $ 550.000';
const LOAD_FAILED = 'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.';
const EMPTY = 'No tienes préstamos por pagar';
const BEFORE_LOAN = `El abono no puede ser anterior al préstamo (${longDate('2026-08-15')}).`;
const EXCEEDS = loans.TEXT_PAYMENT.exceeds;
const row = (name: string) => screen.queryByRole('button', { name });
const noCalls = () => {
  expect(createTransaction).not.toHaveBeenCalled();
  expect(loans.registerMock()).not.toHaveBeenCalled();
  expect(createPurchase).not.toHaveBeenCalled();
};

beforeEach(() => {
  prepare();
  drawn.length = 0;
});
afterEach(() => jest.useRealTimers());

describe('¿A quién le abonas?', () => {
  it('CA-RF37-R01 lista las deudas activas en el orden recibido, cada una como un botón de 44 px', async () => {
    await toDebts();

    expect(await screen.findByRole('button', { name: DAD })).toBeOnTheScreen();
    expect(button(BANK)).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
    expect(screen.getByText('Saldo $ 550.000')).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.indexOf('Bancolombia')).toBeLessThan(texts.indexOf('Papá'));
    gone('Juan');
    for (const name of [BANK, DAD]) {
      const props = drawn.filter((p) => p.accessibilityLabel === name && p.onPress).at(-1);
      expect(classesOf(props).join(' ')).toMatch(/(?:^| )(?:min-h|h)-(?:1[1-9]|[2-9]\d)(?: |$)/);
    }
  });

  it('CA-RF37-R01 el saldo es el que llega, redondeado al peso solo al mostrarlo', async () => {
    serveDebts([{ ...loans.DAD, balance: 549999.6, borrowed: 1, paid: 1 }]);

    await toDebts();

    expect(await screen.findByRole('button', { name: DAD })).toBeOnTheScreen();
  });

  it('CA-RF37-R01 la lista se pide cada vez que se muestra el paso', async () => {
    await toDebts();
    await screen.findByRole('button', { name: DAD });
    expect(debtsAsked()).toBe(1);

    await back();
    await tap(OPTION_PAYMENT);
    await screen.findByRole('button', { name: DAD });

    expect(debtsAsked()).toBe(2);
  });

  it('CA-RF37-R02 mientras carga ve el indicador y «Atrás», sin filas ni aviso de vacío', async () => {
    holdDebts();

    await toDebts();

    expect(screen.getByLabelText('Cargando tus préstamos')).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
    expect(row(DAD)).toBeNull();
    gone(EMPTY);
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'x'), LOAD_FAILED],
  ])('CA-RF37-R03 %s: avisa y «Reintentar» vuelve a consultar', async (_c, failure, message) => {
    failDebts(failure);
    await toDebts();

    await see(message);
    expect(button('Atrás')).toBeOnTheScreen();

    serveDebts();
    await tap('Reintentar');

    expect(await screen.findByRole('button', { name: DAD })).toBeOnTheScreen();
    expect(debtsAsked()).toBeGreaterThan(0);
  });

  it('CA-RF37-R03 ante un 401 no muestra un aviso propio', async () => {
    failDebts(new ApiError(401, 'Sesión inválida o vencida'));

    await toDebts();
    await settle();

    expect(screen.queryByRole('alert')).toBeNull();
    gone(LOAD_FAILED);
  });

  it.each([
    ['no hay deudas', []],
    ['todas están pagadas', [{ ...loans.DAD, settled: true, balance: 0 }]],
  ])('CA-RF37-R04 si %s, lo dice y no se puede continuar', async (_c, debts) => {
    serveDebts(debts);

    await toDebts();

    await see(EMPTY);
    expect(button('Atrás')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Saldo|Siguiente/ })).toBeNull();
  });
});

describe('Medio de pago, fecha y resumen', () => {
  it('CA-RF37-R15 «¿Cómo pagaste?» ofrece tres medios, ninguno elegido, y al volver marca el elegido', async () => {
    await toDebts();

    await tap(DAD);

    await see('¿Cómo pagaste?');
    for (const name of ['Efectivo', 'Tarjeta débito', 'Transferencia']) {
      expect(button(name)).not.toBeSelected();
    }
    expect(row('Tarjeta crédito')).toBeNull();
    expect(button('Atrás')).toBeOnTheScreen();

    await tap('Transferencia');
    await see('¿Cuándo fue?');
    await back();

    expect(button('Transferencia')).toBeSelected();
  });

  it('CA-RF37-R05 la fecha ofrece «Hoy» elegida, «Ayer», «Otra fecha», «Atrás» y «Siguiente»', async () => {
    await toDebts();
    await tap(DAD);

    await tap('Efectivo');

    await see('¿Cuándo fue?');
    expect(button('Hoy')).toBeSelected();
    for (const name of ['Ayer', 'Otra fecha', 'Atrás', 'Siguiente']) {
      expect(button(name)).toBeOnTheScreen();
    }
  });

  it('CA-RF37-R06 la nota es opcional y el resumen muestra lo que se va a enviar', async () => {
    await toPaymentSummary();

    expect(noteField().props.maxLength).toBe(200);
    const shown = loans.flat();
    for (const part of [
      'Valor $ 100.000',
      'A quién Papá',
      'Le debes hoy $ 550.000',
      'Método Efectivo',
      'Fecha Hoy',
    ]) {
      expect(shown).toContain(part);
    }
    expect(button('Atrás')).toBeOnTheScreen();
    expect(button('Guardar')).toBeOnTheScreen();
    expect(shown).not.toMatch(/Categoría|cuota|450\.000/i);
    expect(loans.pay()).not.toHaveBeenCalled();
  });

  async function summaryWithNote() {
    await toPaymentSummary();
    await writeNote('Cuota');
  }
  const keeps = (...parts: string[]) => {
    for (const part of parts) expect(loans.flat()).toContain(part);
    expect(noteField()).toHaveDisplayValue('Cuota');
  };

  it('CA-RF37-R07 corregir el valor vuelve al resumen con lo demás intacto', async () => {
    await summaryWithNote();

    await tap(/^Valor /);
    await writeValue('200000');
    await tap('Siguiente');

    await see(NOTE_STEP);
    keeps('Valor $ 200.000', 'A quién Papá', 'Método Efectivo', 'Fecha Hoy');
  });

  it('CA-RF37-R07 corregir a quién, el método y la fecha vuelve al resumen con el dato nuevo', async () => {
    await summaryWithNote();

    await tap(/^A quién /);
    await see('¿A quién le abonas?');
    await tap(BANK);
    await see(NOTE_STEP);
    keeps('A quién Bancolombia', 'Le debes hoy $ 1.020.000', 'Método Efectivo');

    await tap(/^Método /);
    await tap('Transferencia');
    await see(NOTE_STEP);
    keeps('Método Transferencia', 'A quién Bancolombia');

    await tap(/^Fecha /);
    await tap('Ayer');
    await tap('Siguiente');
    await see(NOTE_STEP);
    keeps('Fecha Ayer', 'Método Transferencia', 'Valor $ 100.000');

    // Lo corregido es lo que se envía
    await saveAndConfirm();
    expect(loans.pay().mock.calls[0][0]).toBe('deuda-banco');
    expect(loans.paymentSent()).toStrictEqual({
      amount: 100000,
      date: '2026-12-30',
      paymentMethod: 'TRANSFER',
      description: 'Cuota',
    });
  });

  it.each([
    [/^A quién /, '¿A quién le abonas?'],
    [/^Método /, '¿Cómo pagaste?'],
    [/^Fecha /, '¿Cuándo fue?'],
  ])(
    'CA-RF37-R07 «Atrás» al corregir %s vuelve al resumen sin cambiar nada',
    async (name, title) => {
      await summaryWithNote();
      await tap(name);
      await see(title);
      if (title === '¿Cuándo fue?') await tap('Ayer');

      await back();

      await see(NOTE_STEP);
      keeps('A quién Papá', 'Método Efectivo', 'Fecha Hoy');
    },
  );
});

describe('Guardar el abono', () => {
  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
    ['Transferencia', 'TRANSFER'],
  ])('CA-RF37-R08 con %s envía paymentMethod %s y nada de más', async (method, paymentMethod) => {
    await toPaymentSummary({ method });

    await saveAndConfirm();

    expect(loans.pay()).toHaveBeenCalledTimes(1);
    expect(loans.pay().mock.calls[0][0]).toBe('deuda-papa');
    expect(loans.paymentSent()).toStrictEqual({
      amount: 100000,
      date: '2026-12-31',
      paymentMethod,
    });
    expect(loans.keyOfPayment()).toMatch(UUID);
    noCalls();
  });

  it('CA-RF37-R08 la nota solo viaja si se escribió, y recortada', async () => {
    await toPaymentSummary({ creditor: 'Bancolombia' });
    await writeNote('  Cuota de diciembre  ');

    await saveAndConfirm();

    expect(loans.pay().mock.calls[0][0]).toBe('deuda-banco');
    expect(loans.paymentSent().description).toBe('Cuota de diciembre');
  });

  it('CA-RF37-R09 mientras guarda hay una sola solicitud y nada se puede cambiar', async () => {
    const response = pending<RegisteredDebtPayment>();
    loans.pay().mockReturnValue(response.promise);
    await toPaymentSummary();
    const saveButton = button('Guardar');

    await fireEvent.press(saveButton);
    await fireEvent.press(saveButton);
    await settle();

    expect(loans.pay()).toHaveBeenCalledTimes(1);
    gone('Guardar');
    expect(saveButton).toBeDisabled();
    expect(button('Atrás')).toBeDisabled();
    await fireEvent.press(button('Cerrar'));
    await fireEvent.press(button(/^Valor /));
    await fireEvent.changeText(noteField(), 'otra');
    gone('¿Seguro que quieres cancelar?');
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByText(NOTE_STEP)).toBeOnTheScreen();
    expect(noteField()).toHaveDisplayValue('');

    await act(async () => response.resolvePromise(loans.paymentRegistered()));
    await see('¡Listo!');
  });

  it('CA-RF37-R10 la confirmación dice lo que queda y «Listo» cierra el registro', async () => {
    await toPaymentSummary();

    await saveAndConfirm();

    expect(screen.getByText('Registramos tu abono de $ 100.000 a Papá.')).toBeOnTheScreen();
    expect(screen.getByText('Todavía le debes $ 450.000.')).toBeOnTheScreen();
    expect(button('Registrar otro')).toBeOnTheScreen();
    await tap('Listo');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-R11 si la deuda queda saldada, lo dice en lugar de lo que queda', async () => {
    loans.pay().mockResolvedValue(loans.paymentRegistered(550000, { balance: 0, settled: true }));
    await toPaymentSummary({ value: '550000' });

    await saveAndConfirm();

    expect(screen.getByText('Ya no le debes nada a Papá.')).toBeOnTheScreen();
    gone(/Todavía le debes/);
  });

  it('CA-RF37-R12 una fecha anterior al préstamo más antiguo no se envía; al corregirla sí', async () => {
    await toDebts();
    await tap(DAD);
    await tap('Efectivo');
    await tap('Otra fecha');
    for (let i = 0; i < 4; i++) await tap('Mes anterior');
    await fireEvent.press(screen.getByLabelText(longDate('2026-08-14')));
    await tap('Siguiente');
    await see(NOTE_STEP);

    await save();

    await see(BEFORE_LOAN);
    expect(loans.pay()).not.toHaveBeenCalled();

    await tap(/^Fecha /);
    await fireEvent.press(screen.getByLabelText(longDate('2026-08-15')));
    await tap('Siguiente');
    gone(BEFORE_LOAN);
    await saveAndConfirm();
    expect(loans.paymentSent().date).toBe('2026-08-15');
  });

  const failure = (status: number, code: string) => withCode(status, code, 'mensaje del servidor');
  const alert = async (name: string) => await expectInWindow(name);

  it('CA-RF37-R13 un abono mayor que la deuda lo decide el backend y se puede corregir con otra clave', async () => {
    loans.pay().mockRejectedValueOnce(failure(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'));
    await toPaymentSummary({ value: '600000' });

    await save();

    await alert(EXCEEDS);
    expect(loans.paymentSent().amount).toBe(600000);
    expect(loans.flat()).toContain('Valor $ 600.000');
    gone(NOTICE);

    await tap(/^Valor /);
    await writeValue('500000');
    await tap('Siguiente');
    await saveAndConfirm();

    expect(loans.paymentSent(1).amount).toBe(500000);
    expect(loans.keyOfPayment(1)).not.toBe(loans.keyOfPayment(0));
  });

  it('CA-RF37-R13 con un envío anterior sin confirmar, va la misma clave y el aviso sigue', async () => {
    loans
      .pay()
      .mockRejectedValueOnce(new NetworkError())
      .mockRejectedValueOnce(failure(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'));
    await toPaymentSummary({ value: '600000' });
    await save();
    await dismissWindow();

    await save();

    await alert(EXCEEDS);
    await alert(NOTICE);
    expect(loans.keyOfPayment(1)).toBe(loans.keyOfPayment(0));
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['409 en proceso', failure(409, 'IDEMPOTENCY_IN_PROGRESS'), loans.TEXT_PAYMENT.inProgress],
    ['409 deuda pagada', failure(409, 'DEBT_SETTLED'), loans.TEXT_PAYMENT.alreadyPaid],
    ['404', failure(404, 'DEBT_NOT_FOUND'), loans.TEXT.isResourceGone],
    ['409 fecha anterior', failure(409, 'DEBT_PAYMENT_BEFORE_LOAN'), BEFORE_LOAN],
    ['400', failure(400, 'VALIDATION_ERROR'), loans.TEXT_PAYMENT.errorSave],
    ['500', failure(500, 'INTERNAL_ERROR'), loans.TEXT_PAYMENT.errorSave],
    ['422', failure(422, 'IDEMPOTENCY_KEY_REUSED'), NOTICE],
  ])('CA-RF37-R14 %s: avisa como alerta y lo escrito sigue', async (_c, error, message) => {
    loans.pay().mockRejectedValueOnce(error);
    await toPaymentSummary();
    await writeNote('Cuota');

    await save();

    await alert(message);
    expect(loans.flat()).toContain('A quién Papá');
    expect(noteField()).toHaveDisplayValue('Cuota');
    gone('mensaje del servidor');
    // Con la clave ya usada solo queda el aviso, sin el error genérico
    if (message === NOTICE) gone(loans.TEXT_PAYMENT.errorSave);
  });

  it('CA-RF37-R14 ante un 401 no muestra un aviso propio', async () => {
    loans.pay().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await toPaymentSummary();

    await save();

    expect(screen.queryByRole('alert')).toBeNull();
    gone('¡Listo!');
  });

  it.each(['DEBT_SETTLED', 'DEBT_NOT_FOUND'])(
    'CA-RF37-R14 tras %s, al volver a «¿A quién le abonas?» la lista se vuelve a pedir',
    async (code) => {
      loans.pay().mockRejectedValueOnce(failure(code === 'DEBT_SETTLED' ? 409 : 404, code));
      await toPaymentSummary();
      await save();
      await dismissWindow();
      const before = debtsAsked();

      await back();
      await back();
      await back();

      await see('¿A quién le abonas?');
      expect(debtsAsked()).toBeGreaterThan(before);
    },
  );
});

describe('«Registrar otro» tras un abono', () => {
  // Con «Ayer», para que una fecha arrastrada al siguiente registro se note
  async function fromDebtsToSaved() {
    await tap(DAD);
    await tap('Transferencia');
    await tap('Ayer');
    await tap('Siguiente');
    await see(NOTE_STEP);
  }
  async function saved() {
    const view = await toDebts('100000');
    await fromDebtsToSaved();
    await writeNote('Cuota');
    await saveAndConfirm();
    return view;
  }

  it('CA-RF05-R23 empieza un egreso vacío y guarda con otra clave', async () => {
    const view = await saved();

    await tap('Registrar otro');

    await expectEmptyStart();
    expect(screen.getByText('¿Cuánto gastaste?')).toBeOnTheScreen();
    await writeValue('100000');
    await tap('Siguiente');
    await see(QUESTION_EXPENSE);
    const before = debtsAsked();
    await tap(OPTION_PAYMENT);
    await tap(DAD);
    expect(debtsAsked()).toBeGreaterThan(before);
    expect(button('Transferencia')).not.toBeSelected();
    await tap('Transferencia');
    expect(button('Hoy')).toBeSelected();
    await tap('Ayer');
    await tap('Siguiente');
    await see(NOTE_STEP);
    expect(noteField()).toHaveDisplayValue('');
    await writeNote('Cuota');
    await saveAndConfirm();
    expect(loans.paymentSent(1)).toStrictEqual(loans.paymentSent(0));
    expect(loans.keyOfPayment(1)).not.toBe(loans.keyOfPayment(0));
    await view.close();
  });

  it('CA-RF05-R23 al recargar tras «Registrar otro» no vuelve nada', async () => {
    const view = await saved();
    await tap('Registrar otro');
    await expectEmptyStart();

    await reload(view, 'EXPENSE');

    await expectEmptyStart();
  });

  it('CA-RF05-R23 en escritorio vuelve el formulario vacío', async () => {
    await saved();
    setWidth(DESKTOP);
    await act(async () => {});

    await tap('Registrar otro');

    expect(await screen.findByRole('button', { name: 'Alimentación' })).not.toBeSelected();
    expect(amountField()).toHaveDisplayValue('');
    expect(noteField()).toHaveDisplayValue('');
    expect(button('Hoy')).toBeSelected();
    gone('1 de 5');
  });
});
