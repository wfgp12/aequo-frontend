import './helpers/debt-register-mocks';
import NewLoan from '@/app/new-loan';
import DebtDetail from '@/app/loans/[id]';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { RegisteredDebtPayment, RegisteredLoan } from '@/lib/api/debts';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { pending, textsInOrder } from './helpers/cards';
import {
  amountField,
  back,
  button,
  expectEmptyStart,
  gone,
  LEAVE_TITLE,
  mount,
  NOTE_STEP,
  noteField,
  NOTICE,
  OPTION_LOAN,
  OPTION_PAYMENT,
  openRegister,
  prepare,
  QUESTION_EXPENSE,
  QUESTION_INCOME,
  RECOVERED,
  reload,
  save,
  saveAndConfirm,
  see,
  settle,
  tap,
  toDebts,
  toLenders,
  toLoanSummary,
  toPaymentSummary,
  toType,
  writeNote,
  writeValue,
  fromMethodToSummary,
  type View,
} from './helpers/debt-register';
import { withCode } from './helpers/errors';
import * as loans from './helpers/loans';
import { DESKTOP, setWidth } from './helpers/register-desktop';
import { fakeBackend, REPLAYED, realWrites } from './helpers/replay';
import { router, setRouteParams } from './helpers/router-mock';
import { openModals } from './helpers/sheets';
import { expectAmount } from './helpers/amount';
import { dismissWindow, closeWindow } from './helpers/feedback';

// Moverse, salir, borrador, envíos sin confirmar y respuesta repetida en la rama de préstamo o abono
// (criteria/23-debts-from-register.md, CA-RF05-R09 a R17 y R22, issue #176). Hoy es el 31 de diciembre de 2026.
// El botón atrás de Android: el último que se suscribió responde primero, como en React Native
jest.mock('react-native/Libraries/Utilities/BackHandler', () => {
  const listeners: (() => unknown)[] = [];
  return {
    __esModule: true,
    default: {
      exitApp: jest.fn(),
      addEventListener: (_: string, listener: () => unknown) => {
        listeners.push(listener);
        return {
          remove: () => {
            const i = listeners.indexOf(listener);
            if (i >= 0) listeners.splice(i, 1);
          },
        };
      },
      pressBack: () => {
        for (let i = listeners.length - 1; i >= 0; i--) if (listeners[i]()) return;
      },
    },
  };
});

const HOW_PAID = '¿Cómo pagaste?';
const HOW_RECEIVED = '¿Cómo lo recibiste?';
/** Los fallos tras los que puede haberse guardado, para el abono y para el préstamo. */
const UNCONFIRMED: [string, () => Error][] = [
  ['sin conexión', () => new NetworkError()],
  ['500', () => withCode(500, 'INTERNAL_ERROR')],
  ['502', () => new ApiError(502, 'Bad Gateway')],
  ['503', () => new ApiError(503, 'Service Unavailable')],
  ['todavía guardándose', () => withCode(409, 'IDEMPOTENCY_IN_PROGRESS')],
];
const SENDS_BY_FAILURE = (['payment', 'loan'] as const).flatMap((send) =>
  UNCONFIRMED.map(([what, error]) => [send, what, error] as const),
);
const step = (n: number) => expect(screen.getByText(`${n} de 5`)).toBeOnTheScreen();

async function androidBack() {
  const modal = openModals().at(-1);
  if (modal) await fireEvent(modal, 'requestClose');
  else {
    await act(async () => (BackHandler as unknown as { pressBack: () => void }).pressBack());
  }
  await settle();
}

beforeEach(() => prepare());
afterEach(() => jest.useRealTimers());

describe('«Atrás» y el encabezado', () => {
  async function backThrough(titles: string[]) {
    for (const title of titles) {
      await back();
      await see(title);
    }
  }

  it('CA-RF05-R12 el abono vuelve paso a paso hasta el valor, que sigue escrito', async () => {
    await toPaymentSummary();

    await backThrough(['¿Cuándo fue?', HOW_PAID, '¿A quién le abonas?', QUESTION_EXPENSE]);
    await back();

    expectAmount(amountField(), '$ 100.000,00');
  });

  it('CA-RF05-R12 el préstamo nuevo pasa por el interés', async () => {
    await toLoanSummary();

    await backThrough([
      '¿Cuándo fue?',
      HOW_RECEIVED,
      '¿Tiene interés?',
      '¿Quién te prestó?',
      QUESTION_INCOME,
    ]);
    await back();

    expectAmount(amountField(), '$ 500.000,00');
  });

  it('CA-RF05-R12 a quien ya le debes, del medio de pago vuelve a la lista', async () => {
    await toLenders();
    await tap('Papá');
    await see(HOW_RECEIVED);

    await backThrough(['¿Quién te prestó?']);
  });

  it('CA-RF05-R12 al volver a entrar a la rama no hay nada elegido', async () => {
    await toLenders();
    await tap('Juan');
    await tap('Cada mes');
    await fireEvent.changeText(screen.getByLabelText('Porcentaje de interés al mes'), '2');
    await tap('Siguiente');
    await tap('Transferencia');
    await tap('Ayer');
    await tap('Siguiente');
    await writeNote('Arriendo');
    await backThrough([
      '¿Cuándo fue?',
      HOW_RECEIVED,
      '¿Tiene interés?',
      '¿Quién te prestó?',
      QUESTION_INCOME,
    ]);

    await tap(OPTION_LOAN);
    await tap('Juan');

    expect(button('Sin interés')).toBeSelected();
    await tap('Siguiente');
    expect(button('Transferencia')).not.toBeSelected();
    await tap('Efectivo');
    expect(button('Hoy')).toBeSelected();
    await tap('Siguiente');
    expect(noteField()).toHaveDisplayValue('');
  });

  it('CA-RF05-R13 el abono: título, «Cerrar» y número de paso', async () => {
    const header = (n: number) => {
      expect(screen.getByText('Abono a un préstamo')).toBeOnTheScreen();
      expect(button('Cerrar')).toBeOnTheScreen();
      step(n);
    };
    await toDebts();
    header(2);
    await tap(/^Papá, /);
    header(3);
    await tap('Efectivo');
    header(4);
    await tap('Siguiente');
    header(5);
  });

  it('CA-RF05-R13 el préstamo: título, «Cerrar» y número de paso', async () => {
    const header = (n: number) => {
      expect(screen.getByText('Préstamo recibido')).toBeOnTheScreen();
      expect(button('Cerrar')).toBeOnTheScreen();
      step(n);
    };
    await toLenders();
    header(2);
    await tap('Juan');
    header(3);
    await tap('Siguiente');
    header(3);
    await tap('Efectivo');
    header(4);
    await tap('Siguiente');
    header(5);
  });
});

describe('Salir a mitad', () => {
  const STEPS: [string, 'INCOME' | 'EXPENSE', string, () => Promise<unknown>][] = [
    ['las deudas', 'EXPENSE', '¿A quién le abonas?', () => toDebts()],
    [
      'el medio de pago del abono',
      'EXPENSE',
      HOW_PAID,
      async () => {
        await toDebts();
        await tap(/^Papá, /);
      },
    ],
    ['el resumen del abono', 'EXPENSE', NOTE_STEP, () => toPaymentSummary()],
    ['las personas', 'INCOME', '¿Quién te prestó?', () => toLenders()],
    [
      'el interés',
      'INCOME',
      '¿Tiene interés?',
      async () => {
        await toLenders();
        await tap('Juan');
      },
    ],
    ['el resumen del préstamo', 'INCOME', NOTE_STEP, () => toLoanSummary()],
  ];
  const noSaves = () => {
    expect(loans.pay()).not.toHaveBeenCalled();
    expect(loans.registerMock()).not.toHaveBeenCalled();
    expect(createTransaction).not.toHaveBeenCalled();
  };

  it.each(STEPS)(
    'CA-RF05-R14 «Cerrar» en %s pregunta antes; seguir lo deja ahí',
    async (_step, _type, title, reach) => {
      await reach();

      await tap('Cerrar');
      expect(screen.getByText(LEAVE_TITLE)).toBeOnTheScreen();
      await tap('Seguir registrando');

      gone(LEAVE_TITLE);
      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(router.back).not.toHaveBeenCalled();
    },
  );

  it.each(STEPS)(
    'CA-RF05-R14 en %s, el atrás de Android pregunta y «Sí, cancelar» no deja nada',
    async (_step, type, _title, reach) => {
      await reach();

      await androidBack();
      expect(screen.getByText(LEAVE_TITLE)).toBeOnTheScreen();
      await tap('Sí, cancelar');

      expect(router.back).toHaveBeenCalledTimes(1);
      noSaves();
      // La pantalla se cierra y se vuelve a entrar al registro del mismo tipo
      await screen.unmount();
      await openRegister(type);
      await expectEmptyStart();
    },
  );

  it.each([
    ['EXPENSE' as const, 'Alimentación', OPTION_PAYMENT, '¿A quién le abonas?'],
    ['INCOME' as const, 'Salario', OPTION_LOAN, '¿Quién te prestó?'],
  ])(
    'CA-RF05-R14 cancelar desde la rama borra también el %s sin confirmar',
    async (type, category, option, title) => {
      jest.mocked(createTransaction).mockRejectedValueOnce(new NetworkError());
      let view = await toType(type);
      await tap(category);
      await dismissWindow();
      await tap('Efectivo');
      await tap('Hoy');
      await save();
      // El movimiento se recupera con su aviso
      view = await reload(view, type);
      await see(NOTICE);
      await tap(/^Categoría /);
      await tap(option);
      await see(title);

      await tap('Cerrar');
      await tap('Sí, cancelar');
      expect(router.back).toHaveBeenCalledTimes(1);
      await reload(view, type);

      await expectEmptyStart();
      gone(NOTICE);
    },
  );

  it('CA-RF05-R14 mientras guarda, ni «Cerrar» ni el atrás hacen nada', async () => {
    const response = pending<RegisteredDebtPayment>();
    loans.pay().mockReturnValue(response.promise);
    await toPaymentSummary();
    await save();

    await fireEvent.press(button('Cerrar'));
    await androidBack();

    gone(LEAVE_TITLE);
    expect(router.back).not.toHaveBeenCalled();
    await act(async () => response.resolvePromise(loans.paymentRegistered()));
    await see('¡Listo!');
  });
});

describe('El borrador al recargar', () => {
  async function expectValueAtStep2(type: 'INCOME' | 'EXPENSE', value: string) {
    await see(type === 'EXPENSE' ? QUESTION_EXPENSE : QUESTION_INCOME);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    await back();
    expectAmount(amountField(), value);
  }

  it.each([
    ['las deudas', () => toDebts()],
    [
      'la fecha',
      async () => {
        const view = await toDebts();
        await tap(/^Papá, /);
        await tap('Efectivo');
        return view;
      },
    ],
    ['el resumen', () => toPaymentSummary()],
  ])('CA-RF05-R15 recargar en %s del abono vuelve al paso 2 con el valor', async (_c, reach) => {
    const view = await reach();

    await reload(view, 'EXPENSE');

    await expectValueAtStep2('EXPENSE', '$ 100.000,00');
  });

  it('CA-RF05-R15 no se recuperan la persona, el interés, el medio, la fecha ni la nota', async () => {
    const view = await toLenders();
    await tap('Juan');
    await tap('Cada mes');
    await fireEvent.changeText(screen.getByLabelText('Porcentaje de interés al mes'), '2');
    await tap('Siguiente');
    await tap('Transferencia');
    await tap('Ayer');
    await tap('Siguiente');
    await writeNote('Arriendo');

    await reload(view, 'INCOME');

    await see(QUESTION_INCOME);
    await tap(OPTION_LOAN);
    await see('¿Quién te prestó?');
    await tap('Juan');
    expect(button('Sin interés')).toBeSelected();
    await tap('Siguiente');
    expect(button('Transferencia')).not.toBeSelected();
    await tap('Efectivo');
    expect(button('Hoy')).toBeSelected();
    await tap('Siguiente');
    expect(noteField()).toHaveDisplayValue('');
  });

  it('CA-RF05-R15 con categoría y método ya elegidos al tocar la opción, no se retoman', async () => {
    const view = await toType('EXPENSE');
    await tap('Alimentación');
    await tap('Tarjeta débito');
    await back();
    await see(HOW_PAID);
    await back();
    await tap(OPTION_PAYMENT);
    await see('¿A quién le abonas?');

    await reload(view, 'EXPENSE');

    await see(QUESTION_EXPENSE);
    expect(button('Alimentación')).not.toBeSelected();
    await tap('Alimentación');
    await see(HOW_PAID);
    expect(button('Tarjeta débito')).not.toBeSelected();
  });

  type Send = 'payment' | 'loan';
  const TYPE = { payment: 'EXPENSE', loan: 'INCOME' } as const;
  const post = (send: Send) => (send === 'payment' ? loans.pay() : loans.registerMock());
  const summary = (send: Send) => (send === 'payment' ? toPaymentSummary() : toLoanSummary());
  async function unconfirmed(send: Send, failure: Error = new NetworkError()) {
    post(send).mockRejectedValueOnce(failure);
    const view = await summary(send);
    await save();
    return view;
  }
  async function toStep2(send: Send) {
    const titles =
      send === 'payment'
        ? ['¿Cuándo fue?', HOW_PAID, '¿A quién le abonas?', QUESTION_EXPENSE]
        : ['¿Cuándo fue?', HOW_RECEIVED, '¿Tiene interés?', '¿Quién te prestó?', QUESTION_INCOME];
    for (const title of titles) {
      await back();
      await see(title);
    }
  }

  it.each(SENDS_BY_FAILURE)(
    'CA-RF05-R15 tras un envío sin confirmar (%s, %s) empieza en el paso 1, aunque volviera al paso 2',
    async (send, _what, failure) => {
      const view = await unconfirmed(send, failure());
      await toStep2(send);

      await reload(view, TYPE[send]);

      await expectEmptyStart();
    },
  );

  it.each<Send>(['payment', 'loan'])(
    'CA-RF05-R15 al recargar sin respuesta todavía (%s) empieza en el paso 1',
    async (send) => {
      post(send).mockReturnValue(pending<never>().promise);
      const view = await summary(send);
      await save();

      await reload(view, TYPE[send]);

      await expectEmptyStart();
    },
  );

  it('CA-RF05-R15 lo que escriba después del envío sin confirmar sí se conserva: otro valor', async () => {
    const view = await unconfirmed('payment');
    await toStep2('payment');
    await back();
    await writeValue('70000');

    await reload(view, 'EXPENSE');

    // Con el valor escrito, lo que falta es el paso 2 (CA-RF06-72)
    await expectValueAtStep2('EXPENSE', '$ 70.000,00');
  });

  it('CA-RF05-R15 lo que escriba después del envío sin confirmar sí se conserva: una categoría', async () => {
    const view = await unconfirmed('payment');
    await toStep2('payment');
    await tap('Alimentación');
    await see(HOW_PAID);

    await reload(view, 'EXPENSE');

    await see(HOW_PAID);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
  });

  // > Agregado en refuerzo
  describe('en escritorio, con un método de pago propuesto', () => {
    const transactions =
      jest.requireMock<typeof import('@/lib/api/transactions')>('@/lib/api/transactions');
    let proposal: jest.SpyInstance;
    beforeEach(() => {
      setWidth(DESKTOP);
      proposal = jest
        .spyOn(transactions, 'getLastPaymentMethod')
        .mockResolvedValue({ paymentMethod: 'TRANSFER', cardId: null });
    });
    afterEach(() => proposal.mockRestore());

    const proposed = () => screen.findByRole('button', { name: 'Transferencia', selected: true });

    /** Del formulario a la rama, envío sin confirmar y «Atrás» hasta el formulario. */
    async function unconfirmedAndBack(send: Send) {
      post(send).mockRejectedValueOnce(new NetworkError());
      const view = await openRegister(TYPE[send]);
      await writeValue('100000');
      expect(await proposed()).toBeOnTheScreen();
      if (send === 'payment') {
        await tap(OPTION_PAYMENT);
        await dismissWindow();
        await tap(/^Papá, /);
      } else {
        await tap(OPTION_LOAN);
        await tap('Juan');
        await tap('Siguiente');
      }
      await fromMethodToSummary();
      await save();
      const titles =
        send === 'payment'
          ? ['¿Cuándo fue?', HOW_PAID, '¿A quién le abonas?']
          : ['¿Cuándo fue?', HOW_RECEIVED, '¿Tiene interés?', '¿Quién te prestó?'];
      for (const title of titles) {
        await back();
        await see(title);
      }
      await back();
      expect(button(send === 'payment' ? OPTION_PAYMENT : OPTION_LOAN)).toBeOnTheScreen();
      return view;
    }

    it.each<Send>(['payment', 'loan'])(
      'CA-RF05-R15 en escritorio (%s), la propuesta de método sola no revive el borrador descartado',
      async (send) => {
        const view = await unconfirmedAndBack(send);

        await reload(view, TYPE[send]);

        expect(await proposed()).toBeOnTheScreen();
        expect(amountField()).toHaveDisplayValue('');
        gone(RECOVERED);
      },
    );

    it.each<Send>(['payment', 'loan'])(
      'CA-RF05-R15 en escritorio (%s), lo que escriba al volver al formulario sí se conserva',
      async (send) => {
        const view = await unconfirmedAndBack(send);
        await writeValue('70000');

        await reload(view, TYPE[send]);

        await see(RECOVERED);
        expectAmount(amountField(), '$ 70.000,00');
      },
    );
  });

  async function reenter(view: View, type: 'INCOME' | 'EXPENSE') {
    await view.close();
    return openRegister(type);
  }

  it.each<Send>(['payment', 'loan'])(
    'CA-RF05-R16 guardado (%s), el registro empieza en el paso 1',
    async (send) => {
      const view = await summary(send);
      await saveAndConfirm();
      await tap('Listo');

      await reenter(view, TYPE[send]);

      await expectEmptyStart();
    },
  );

  it.each<Send>(['payment', 'loan'])(
    'CA-RF05-R16 la respuesta (%s) que llega con la pantalla ya cerrada también lo borra',
    async (send) => {
      const response = pending<any>();
      post(send).mockReturnValue(response.promise);
      const view = await summary(send);
      await save();
      await view.close();

      await act(async () =>
        response.resolvePromise(
          send === 'payment' ? loans.paymentRegistered() : loans.registered(),
        ),
      );
      await settle();
      await openRegister(TYPE[send]);

      await expectEmptyStart();
    },
  );

  it('CA-RF05-R16 la respuesta tardía no borra lo que ya se escribió de otro registro', async () => {
    const response = pending<RegisteredLoan>();
    loans.registerMock().mockReturnValue(response.promise);
    let view = await toLoanSummary();
    await save();
    view = await reenter(view, 'INCOME');
    await expectEmptyStart();
    await writeValue('70000');

    await act(async () => response.resolvePromise(loans.registered()));
    await settle();
    await reenter(view, 'INCOME');

    // Este registro nuevo nunca pasó de «Siguiente»: se retoma en el valor
    await see(RECOVERED);
    expectAmount(amountField(), '$ 70.000,00');
  });

  const rejected = () => withCode(400, 'VALIDATION_ERROR');

  it.each([
    ['payment' as const, 400, 'VALIDATION_ERROR'],
    ['payment' as const, 409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'],
    ['loan' as const, 400, 'VALIDATION_ERROR'],
    ['loan' as const, 409, 'DEBT_INTEREST_MISMATCH'],
  ])(
    'CA-RF05-R17 si seguro no se guardó (%s, %i %s), se recupera el valor',
    async (send, status, code) => {
      const view = await unconfirmed(send, withCode(status, code));

      await reload(view, TYPE[send]);

      await expectValueAtStep2(TYPE[send], send === 'payment' ? '$ 100.000,00' : '$ 500.000,00');
    },
  );

  it.each<Send>(['payment', 'loan'])(
    'CA-RF05-R17 tras un envío sin confirmar (%s), un rechazo posterior no lo recupera',
    async (send) => {
      post(send).mockRejectedValueOnce(new NetworkError()).mockRejectedValueOnce(rejected());
      const view = await summary(send);
      await save();
      await dismissWindow();
      await save();

      await reload(view, TYPE[send]);

      await expectEmptyStart();
    },
  );

  it('CA-RF05-R22 guardar el abono descarta el egreso que quizá ya se había guardado', async () => {
    jest.mocked(createTransaction).mockRejectedValueOnce(new NetworkError());
    let view = await toType('EXPENSE');
    await tap('Alimentación');
    await dismissWindow();
    await tap('Efectivo');
    await tap('Hoy');
    await save();
    // El egreso se recupera con su aviso
    view = await reload(view, 'EXPENSE');
    await see(NOTICE);
    await tap(/^Categoría /);
    await tap(OPTION_PAYMENT);
    await tap(/^Papá, /);
    await fromMethodToSummary();
    await saveAndConfirm();

    await reload(view, 'EXPENSE');

    await expectEmptyStart();
    gone(/Puede que ya se haya guardado/);
  });
});

describe('Si puede haberse guardado', () => {
  type Send = 'payment' | 'loan';
  const post = (send: Send) => (send === 'payment' ? loans.pay() : loans.registerMock());
  const summary = (send: Send) => (send === 'payment' ? toPaymentSummary() : toLoanSummary());
  const keyOf = (send: Send, n: number) =>
    send === 'payment' ? loans.keyOfPayment(n) : loans.keySent(n);

  it.each(SENDS_BY_FAILURE)(
    'CA-RF05-R09 (%s) %s: avisa una sola vez junto a «Guardar», con «Ver Movimientos»',
    async (send, _what, error) => {
      post(send).mockRejectedValueOnce(error());
      await summary(send);

      await save();
      // El error va en la ventana; detrás queda solo el aviso
      await closeWindow();

      expect(screen.getAllByText(NOTICE)).toHaveLength(1);
      expect(screen.getByRole('alert', { name: NOTICE })).toBeOnTheScreen();
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      const texts = textsInOrder();
      expect(texts.indexOf(NOTICE)).toBeGreaterThan(texts.indexOf(NOTE_STEP));

      await fireEvent.press(screen.getByRole('link', { name: 'Ver Movimientos' }));

      expect(router.replace).toHaveBeenCalledWith('/transactions');
      expect(post(send)).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    ['payment' as const, 400, 'VALIDATION_ERROR'],
    ['payment' as const, 409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'],
    ['payment' as const, 409, 'DEBT_PAYMENT_BEFORE_LOAN'],
    ['payment' as const, 409, 'DEBT_SETTLED'],
    ['loan' as const, 400, 'VALIDATION_ERROR'],
    ['loan' as const, 409, 'DEBT_INTEREST_MISMATCH'],
  ])('CA-RF05-R09 (%s) un rechazo claro %i %s no lleva el aviso', async (send, status, code) => {
    post(send).mockRejectedValueOnce(withCode(status, code));
    await summary(send);

    await save();
    await closeWindow();

    gone(NOTICE);
  });

  it.each(['payment', 'loan'] as const)(
    'CA-RF05-R09 (%s) el aviso no se quita con un rechazo claro posterior',
    async (send) => {
      post(send)
        .mockRejectedValueOnce(new NetworkError())
        .mockRejectedValueOnce(withCode(400, 'VALIDATION_ERROR'));
      await summary(send);
      await save();

      await save();

      expect(screen.getAllByText(NOTICE)).toHaveLength(1);
    },
  );

  it.each(['payment', 'loan'] as const)(
    'CA-RF05-R10 (%s) reintentar tras cambiar el medio de pago lleva el nuevo y la misma clave',
    async (send) => {
      post(send).mockRejectedValueOnce(new NetworkError());
      await summary(send);
      await save();
      await dismissWindow();

      await tap(/^Método /);
      await tap('Transferencia');
      await saveAndConfirm();

      const sent = send === 'payment' ? loans.paymentSent : loans.dataSent;
      expect(sent(1).paymentMethod).toBe('TRANSFER');
      expect(keyOf(send, 1)).toBe(keyOf(send, 0));
    },
  );

  it.each(['payment', 'loan'] as const)(
    'CA-RF05-R10 (%s) tras un 422 no envía solo y el siguiente lleva una clave nueva',
    async (send) => {
      post(send).mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
      await summary(send);
      await save();
      await dismissWindow();
      expect(post(send)).toHaveBeenCalledTimes(1);

      await saveAndConfirm();

      expect(keyOf(send, 1)).not.toBe(keyOf(send, 0));
    },
  );

  /** Del paso 2 (con el valor ya escrito) al resumen. */
  async function branch(send: Send, creditor = 'Papá') {
    if (send === 'payment') {
      await tap(OPTION_PAYMENT);
      await tap(new RegExp(`^${creditor}, `));
    } else {
      await tap(OPTION_LOAN);
      await tap('Juan');
      await tap('Siguiente');
    }
    await fromMethodToSummary();
  }
  async function expectRemembered(send: Send) {
    expect(screen.getAllByText(NOTICE)).toHaveLength(1);
    // Viene de antes: va bajo el título, no junto a «Guardar»
    const texts = textsInOrder();
    expect(texts.indexOf(NOTICE)).toBeLessThan(texts.indexOf(NOTE_STEP));
    await saveAndConfirm();
    expect(keyOf(send, 1)).toBe(keyOf(send, 0));
  }

  const LEAVE: [string, (view: View, send: Send) => Promise<unknown>][] = [
    [
      'al volver al paso 2 y entrar otra vez',
      async (_view, send) => {
        const titles =
          send === 'payment'
            ? ['¿Cuándo fue?', HOW_PAID, '¿A quién le abonas?', QUESTION_EXPENSE]
            : [
                '¿Cuándo fue?',
                HOW_RECEIVED,
                '¿Tiene interés?',
                '¿Quién te prestó?',
                QUESTION_INCOME,
              ];
        for (const title of titles) {
          await back();
          await see(title);
        }
      },
    ],
    [
      'tras «Sí, cancelar»',
      async (view, send) => {
        await tap('Cerrar');
        await tap('Sí, cancelar');
        await view.close();
        await openRegister(send === 'payment' ? 'EXPENSE' : 'INCOME');
        await writeValue('100000');
        await tap('Siguiente');
      },
    ],
    [
      'tras «Ver Movimientos»',
      async (view, send) => {
        await fireEvent.press(screen.getByRole('link', { name: 'Ver Movimientos' }));
        await view.close();
        await openRegister(send === 'payment' ? 'EXPENSE' : 'INCOME');
        await writeValue('100000');
        await tap('Siguiente');
      },
    ],
  ];

  describe.each(LEAVE)('%s', (_c, leave) => {
    it.each(['payment', 'loan'] as const)(
      'CA-RF05-R10 (%s) se conservan la clave y el aviso',
      async (send) => {
        post(send).mockRejectedValueOnce(new NetworkError());
        const view = await summary(send);
        await save();
        await dismissWindow();

        await leave(view, send);
        await branch(send);

        await expectRemembered(send);
      },
    );
  });

  async function newLoanSummary() {
    await mount(<NewLoan />);
    await writeValue('500000');
    await tap('Siguiente');
    await tap('Juan');
    await tap('Siguiente');
    await fromMethodToSummary();
  }

  it('CA-RF05-R10 lo que quedó sin confirmar en /new-loan se recuerda en «Registrar ingreso»', async () => {
    loans.registerMock().mockRejectedValueOnce(new NetworkError());
    await newLoanSummary();
    await save();
    await dismissWindow();
    await screen.unmount();

    await toType('INCOME', '500000');
    await branch('loan');

    await expectRemembered('loan');
  });

  it('CA-RF05-R10 y lo de «Registrar ingreso» se recuerda en /new-loan', async () => {
    loans.registerMock().mockRejectedValueOnce(new NetworkError());
    const view = await toLoanSummary();
    await save();
    await dismissWindow();
    await view.close();

    await newLoanSummary();

    await expectRemembered('loan');
  });

  async function openSheet(debt = loans.DAD) {
    setRouteParams({ id: debt.id, name: debt.creditor });
    const view = await mount(<DebtDetail />);
    await see(loans.TEXT_PAYMENT.history);
    await tap('Registrar abono');
    await see('Pago de deuda');
    await writeValue('100000');
    return view;
  }
  const saveInSheet = () => tap('Guardar abono');

  it('CA-RF05-R10 lo que quedó sin confirmar en «Pago de deuda» se recuerda en el registro', async () => {
    loans.pay().mockRejectedValueOnce(new NetworkError());
    const view = await openSheet();
    await saveInSheet();
    await view.close();

    await toType('EXPENSE');
    await branch('payment');

    await expectRemembered('payment');
  });

  it('CA-RF05-R10 y lo del registro se recuerda en «Pago de deuda»', async () => {
    loans.pay().mockRejectedValueOnce(new NetworkError());
    const view = await toPaymentSummary();
    await save();
    await dismissWindow();
    await view.close();

    await openSheet();

    expect(screen.getAllByText(NOTICE)).toHaveLength(1);
    await saveInSheet();
    expect(loans.keyOfPayment(1)).toBe(loans.keyOfPayment(0));
  });

  it('CA-RF05-R10 otra deuda no muestra el aviso ni usa esa clave', async () => {
    loans.pay().mockRejectedValueOnce(new NetworkError());
    const view = await toPaymentSummary();
    await save();
    await dismissWindow();
    await view.close();

    await toType('EXPENSE');
    await branch('payment', 'Bancolombia');

    gone(NOTICE);
    await saveAndConfirm();
    expect(loans.keyOfPayment(1)).not.toBe(loans.keyOfPayment(0));
  });

  it.each(['payment', 'loan'] as const)(
    'CA-RF05-R11 (%s) si ya estaba guardado, lo dice sin «¡Listo!» ni cifras',
    async (send) => {
      const view = await summary(send);
      realWrites();
      const server = fakeBackend(
        send === 'payment' ? loans.paymentRegistered() : loans.registered(),
      );
      server.next('replayed');

      await save();

      expect(await screen.findByText(REPLAYED)).toBeOnTheScreen();
      expect(screen.getByRole('link', { name: 'Ver Movimientos' })).toBeOnTheScreen();
      expect(button('Listo')).toBeOnTheScreen();
      gone('¡Listo!');
      expect(textsInOrder().join(' ')).not.toContain('$');
      // CA-RF05-R16: contestado como ya guardado, el borrador tampoco vuelve
      await view.close();
      await openRegister(send === 'payment' ? 'EXPENSE' : 'INCOME');
      await expectEmptyStart();
    },
  );

  it.each(['payment', 'loan'] as const)(
    'CA-RF05-R11 (%s) desde «Ya se había guardado», «Registrar otro» empieza uno limpio con otra clave',
    async (send) => {
      await summary(send);
      realWrites();
      const server = fakeBackend(
        send === 'payment' ? loans.paymentRegistered() : loans.registered(),
      );
      server.next('replayed');
      await save();
      await screen.findByText(REPLAYED);

      await tap('Registrar otro');

      await expectEmptyStart();
      gone(REPLAYED);
      gone(NOTICE);
      await writeValue('100000');
      await tap('Siguiente');
      await branch(send);
      gone(NOTICE);
      await saveAndConfirm();
      expect(server.posts()).toHaveLength(2);
      expect(server.keyOf(1)).not.toBe(server.keyOf(0));
    },
  );
});
