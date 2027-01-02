import {
  createFixedCharge,
  createCardPayment,
  createCashAdvance,
  listCardPayments,
  listCards,
  listFixedCharges,
  getInstallmentPreview,
  getProjection,
} from '@/lib/api/cards';
import {
  createDebtPayment,
  createLoan,
  fetchDebts,
  listDebtPayments,
  listDebts,
} from '@/lib/api/debts';
import { SessionProvider, useSession } from '@/lib/session/session';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useLayoutEffect, type ReactNode } from 'react';
import * as budget from './budget';
import { ENERGY, obligation, RENT, WATER } from './budget-data';
import * as card from './card-detail';
import {
  AMEX_T,
  VISA_T,
  installmentOf,
  monthNext,
  OPTION,
  purchaseOf,
  selectCard,
  TEXT as CARD_TEXT,
  toDate,
  toSummary,
  wait,
  writeValue,
} from './card-purchase';
import * as cardPayment from './card-payment';
import { backFromSheet, button, textsInOrder, theSheet } from './cards';
import { AMEX_ID, SPOTIFY, VISA_ID } from './cards-data';
import { resetDevice, saveStoredSession } from './device-storage';
import * as loans from './loans';
import * as recurring from './recurring';
import { SALARY } from './recurring-data';
import { ADD_LABEL, SAVE_FAILED as RECURRING_FAILED } from './recurring-texts';
import { resetRouter, setRouteParams } from './router-mock';
import { openModals } from './sheets';
import { dismissWindow } from './feedback';

// Ayudas de las pruebas de «no duplicar» en los demás formularios que guardan dinero
// (criteria/16-duplicados-formularios.md, issue #148). No son pruebas. Cada archivo que las usa simula los adaptadores
// (`@/lib/api/{auth,budgets,cards,categories,debts,recurring-incomes,transactions}`), la sesión y `expo-router`.
// La sesión es la real: lo que se recuerda es de cada persona, y cada prueba usa una distinta.

export const NOTICE = 'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.';
export const LINK = 'Ver Movimientos';
const listNotice = (list: string) =>
  `Puede que ya se haya guardado. Revisa ${list} antes de guardar.`;
export const HOUR = 3600_000;

// --- La sesión ---

export type Person = { id: string; name: string; email: string; photoUrl: null };
let people = 0;
export const newPerson = (): Person => ({
  id: `persona-${++people}`,
  name: 'Ana Prueba',
  email: `ana${people}@correo.com`,
  photoUrl: null,
});

export const session = { current: null as unknown as ReturnType<typeof useSession> };

function Gate({ children }: { children: ReactNode }) {
  const value = useSession();
  useLayoutEffect(() => {
    session.current = value;
  });
  return value.status === 'active' ? <>{children}</> : null;
}

const app = (child: ReactNode) => (
  <SessionProvider>
    <Gate>{child}</Gate>
  </SessionProvider>
);

export const settle = async () => {
  await act(async () => {});
  await act(async () => {});
  await act(async () => {});
};

// --- Lo que se ve ---

const positionOf = (text: string | RegExp) => {
  const all = textsInOrder();
  for (let i = all.length - 1; i >= 0; i--) {
    if (typeof text === 'string' ? all[i] === text : text.test(all[i])) return i;
  }
  return -1;
};

/** Los textos, en ese orden de arriba abajo. */
export function expectOrder(...items: (string | RegExp)[]) {
  const at = items.map(positionOf);
  expect(at).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
}

/** El aviso está una sola vez y se anuncia como alerta. */
export function expectNotice(form: Form) {
  expect(screen.getAllByText(form.notice)).toHaveLength(1);
  expect(screen.getByRole('alert', { name: form.notice })).toBeOnTheScreen();
}
export const expectNoNotice = () =>
  expect(screen.queryByText(/Puede que ya se haya guardado/)).toBeNull();

const sheetsClosed = () => waitFor(() => expect(openModals()).toHaveLength(0));
const confirmed = async () => void (await screen.findByText('¡Listo!'));

// --- Los ocho formularios ---

type Mock = jest.Mock;

export type Form = {
  name: string;
  /** El día de hoy del formulario. */
  today: Date;
  /** Lo que se le responde a cada adaptador. */
  prepare: () => void;
  screen: () => ReactNode;
  /** Desde la pantalla recién dibujada hasta el formulario, sin llenar nada. */
  open: () => Promise<void>;
  /** Del formulario vacío a «Guardar». */
  fill: () => Promise<void>;
  /** Cambia un dato con el formulario ya lleno. */
  change: () => Promise<unknown>;
  saveButton: () => Parameters<typeof fireEvent.press>[0];
  saveText: string;
  /** Sale del formulario como lo hace la persona. */
  leave: () => Promise<unknown>;
  /** Espera lo que se ve tras un guardado con éxito. */
  done: () => Promise<void>;
  /** El `POST`: la clave es su último argumento y los datos el penúltimo. */
  post: () => Mock;
  /** El título y el primer texto del cuerpo, para mirar dónde queda el aviso. */
  title: string | RegExp;
  firstText: string | RegExp;
  /** Un texto del paso donde está «Guardar», cuando el formulario va por pasos y no es el primero. */
  saveStepText?: string;
  notice: string;
  /** Crea un movimiento: el aviso lleva «Ver Movimientos». */
  review: boolean;
  /** El texto general de un rechazo. */
  failed: string;
  /** Lo que la pantalla de abajo vuelve a pedir al salir. */
  reload?: () => Mock[];
};

const day = (month: number, date: number) => new Date(2026, month, date, 12);
const asMock = (fn: unknown) => fn as Mock;
function screenOf(path: () => { default: () => ReactNode }) {
  return function load() {
    const Screen = path().default;
    return <Screen />;
  };
}

const serveLoans = () => {
  const debts = [loans.DAD, loans.BANCOLOMBIA];
  jest.mocked(listDebts).mockReset().mockResolvedValue(debts);
  jest.mocked(fetchDebts).mockReset().mockResolvedValue(loans.summary(debts));
  jest
    .mocked(listDebtPayments)
    .mockReset()
    .mockImplementation(async (id) => loans.PAYMENTS_OF[id] ?? []);
};

const atStep = async () => void (await screen.findByLabelText('Monto en pesos'));
const closeFlow = () => fireEvent.press(button('Cerrar'));

export const loanForm: Form = {
  name: 'Préstamo',
  today: day(10, 28),
  prepare: () => {
    serveLoans();
    asMock(createLoan).mockReset().mockResolvedValue(loans.registered());
  },
  screen: screenOf(() => require('@/app/new-loan')),
  open: atStep,
  fill: async () => {
    await fireEvent.changeText(loans.fieldValue(), '50000000');
    await loans.advance();
    await screen.findByText('¿Quién te prestó?');
    await loans.newLender('Juan');
    await screen.findByText('¿Tiene interés?');
    await loans.aTheDate();
    await loans.aTheNote();
  },
  change: () => fireEvent.changeText(screen.getByLabelText('Nota'), 'Para el arriendo'),
  saveButton: () => screen.getByText('Guardar'),
  saveText: 'Guardar',
  leave: closeFlow,
  done: confirmed,
  post: () => asMock(createLoan),
  title: 'Préstamo recibido',
  firstText: '¿Cuánto te prestaron?',
  saveStepText: '¿Quieres agregar una nota?',
  notice: NOTICE,
  review: true,
  failed: loans.TEXT.errorSave,
};

export const advanceForm: Form = {
  name: 'Avance',
  today: day(10, 19),
  prepare: () => {
    jest.mocked(listCards).mockReset().mockResolvedValue([AMEX_T, VISA_T]);
    jest
      .mocked(getInstallmentPreview)
      .mockReset()
      .mockResolvedValue(installmentOf(89741.0851, '2027-05'));
    asMock(createCashAdvance)
      .mockReset()
      .mockResolvedValue(purchaseOf({ type: 'CASH_ADVANCE', value: 500000 }));
  },
  screen: screenOf(() => require('@/app/cash-advance')),
  open: atStep,
  fill: async () => {
    await writeValue('500000');
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });
    await selectCard(OPTION.visa);
    await monthNext(1);
    await wait(400);
    await toDate();
    await toSummary();
  },
  change: () => fireEvent.changeText(screen.getByLabelText('Nota'), 'Arreglo del carro'),
  saveButton: () => screen.getByText('Guardar'),
  saveText: 'Guardar',
  leave: closeFlow,
  done: confirmed,
  post: () => asMock(createCashAdvance),
  title: 'Avance en efectivo',
  firstText: '¿Cuánto dinero necesitas?',
  saveStepText: '¿Quieres agregar una nota?',
  notice: NOTICE,
  review: true,
  failed: CARD_TEXT.errorCashAdvance,
};

export function debtPaymentOf(debt: { id: string; creditor: string }, name: string): Form {
  return {
    name,
    today: day(10, 28),
    prepare: () => {
      serveLoans();
      setRouteParams({ id: debt.id, name: debt.creditor });
      asMock(createDebtPayment).mockReset().mockResolvedValue(loans.paymentRegistered());
    },
    screen: screenOf(() => require('@/app/loans/[id]')),
    open: async () => {
      await screen.findByText(loans.TEXT_PAYMENT.history);
      await loans.openSheetOfPayment();
    },
    fill: async () => void (await loans.writeAmount('100000')),
    change: () => loans.writeAmount('120000'),
    saveButton: () => loans.buttonSavePayment(),
    saveText: 'Guardar abono',
    leave: () => fireEvent.press(loans.backFromPaymentSheet()),
    done: confirmed,
    post: () => asMock(createDebtPayment),
    title: 'Pago de deuda',
    firstText: new RegExp(`^${debt.creditor} · `),
    notice: NOTICE,
    review: true,
    failed: loans.TEXT_PAYMENT.errorSave,
    // El historial y el saldo de la deuda
    reload: () => [asMock(listDebtPayments), asMock(listDebts)],
  };
}
export const debtPaymentForm = debtPaymentOf(loans.DAD, 'Abono');

export function cardPaymentOf(cardId: string, name: string): Form {
  return {
    name,
    today: day(10, 19),
    prepare: () => {
      card.serveDetail();
      setRouteParams({ id: cardId, name: 'Visa Bancolombia' });
      asMock(createCardPayment).mockReset().mockResolvedValue(cardPayment.paymentRegisteredOf());
    },
    screen: screenOf(() => require('@/app/cards/[id]')),
    open: async () => {
      await card.waitLoad();
      await cardPayment.openSheet();
    },
    fill: async () => void (await cardPayment.writeValue('100000')),
    change: () => cardPayment.writeValue('120000'),
    saveButton: () => cardPayment.buttonSavePayment(),
    saveText: 'Guardar pago',
    leave: () => fireEvent.press(cardPayment.backFromPaymentSheet()),
    done: confirmed,
    post: () => asMock(createCardPayment),
    title: 'Nuevo pago',
    firstText: 'Valor del pago',
    notice: NOTICE,
    review: true,
    failed: cardPayment.TEXT_PAYMENT.errorSave,
    // El historial y las cifras del mes (saldo incluido)
    reload: () => [asMock(listCardPayments), asMock(getProjection)],
  };
}
export const cardPaymentForm = cardPaymentOf(VISA_ID, 'Pago de tarjeta');

// El presupuesto: la app de estas pruebas está en diciembre de 2026
function serveBudget() {
  budget.resetApi();
  budget.api.obligations.mockResolvedValue([RENT, ENERGY, WATER]);
}
const budgetScreen = screenOf(() => require('@/app/budget'));
const PAY_FAILED = 'No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo.';

export function payNowOf(obligationName: string, name: string): Form {
  return {
    name,
    today: day(11, 16),
    prepare: () => {
      serveBudget();
      budget.api.pay.mockResolvedValue(obligation({ paid: true }));
    },
    screen: budgetScreen,
    open: async () => {
      await fireEvent.press(
        await screen.findByRole('button', { name: new RegExp(`^${obligationName}, `) }),
      );
      await screen.findByText('Gasto fijo');
      await budget.pressInSheet('Marcar como pagado');
      await screen.findByText('¿Cómo lo pagaste?');
      await budget.pressInSheet('Registrar el pago ahora');
    },
    fill: async () => void (await fireEvent.press(budget.sheetButton('Efectivo'))),
    change: () => budget.writeAmount('125000'),
    saveButton: () => budget.sheetButton('Guardar pago'),
    saveText: 'Guardar pago',
    leave: budget.closeSheets,
    done: sheetsClosed,
    post: () => asMock(budget.api.pay),
    title: /./,
    firstText: 'Efectivo',
    notice: NOTICE,
    review: true,
    failed: PAY_FAILED,
    reload: () => [asMock(budget.api.obligations)],
  };
}
export const payNowForm = payNowOf('Energía', 'Pago de gasto fijo');

export const recurringForm: Form = {
  name: 'Recurrente',
  today: day(11, 18),
  prepare: () => {
    recurring.resetApi();
    asMock(recurring.api.create).mockResolvedValue(SALARY);
  },
  screen: screenOf(() => require('@/app/recurring-incomes')),
  open: async () => {
    await fireEvent.press(await screen.findByRole('button', { name: ADD_LABEL }));
    await screen.findByText('Ingreso recurrente');
  },
  fill: () => recurring.fill({ day: '15' }),
  change: () => recurring.writeDescription('Sueldo'),
  saveButton: () => recurring.save(),
  saveText: 'Guardar ingreso recurrente',
  leave: recurring.closeSheets,
  done: sheetsClosed,
  post: () => asMock(recurring.api.create),
  title: 'Ingreso recurrente',
  firstText: 'Descripción',
  notice: listNotice('tus ingresos recurrentes'),
  review: false,
  failed: RECURRING_FAILED,
  reload: () => [asMock(recurring.api.list)],
};

export function chargeOf(cardId: string, name: string): Form {
  return {
    name,
    today: day(10, 19),
    prepare: () => {
      setRouteParams({ id: cardId, name: 'Visa Bancolombia' });
      jest.mocked(listFixedCharges).mockReset().mockResolvedValue([SPOTIFY]);
      asMock(createFixedCharge).mockReset().mockResolvedValue(SPOTIFY);
    },
    screen: screenOf(() => require('@/app/cards/[id]/charges')),
    open: async () => {
      await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar cargo fijo' }));
      await screen.findByText('Nuevo cargo fijo');
    },
    fill: async () => {
      await fireEvent.changeText(screen.getByLabelText('Descripción'), 'Netflix');
      await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '4500000');
    },
    change: () => fireEvent.changeText(screen.getByLabelText('Descripción'), 'Disney'),
    saveButton: () => button('Guardar cargo fijo'),
    saveText: 'Guardar cargo fijo',
    leave: () => fireEvent.press(backFromSheet('Nuevo cargo fijo')),
    done: () => waitFor(() => expect(screen.queryByText('Nuevo cargo fijo')).toBeNull()),
    post: () => asMock(createFixedCharge),
    title: 'Nuevo cargo fijo',
    firstText: 'Descripción',
    notice: listNotice('tus cargos fijos'),
    review: false,
    failed: 'No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.',
    reload: () => [asMock(listFixedCharges)],
  };
}
export const chargeForm = chargeOf(VISA_ID, 'Cargo fijo');

export const newObligationForm: Form = {
  name: 'Gasto fijo nuevo',
  today: day(11, 16),
  prepare: serveBudget,
  screen: budgetScreen,
  open: async () => {
    await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar gasto fijo' }));
    await screen.findByText('Gasto fijo');
  },
  fill: async () => {
    await fireEvent.changeText(theSheet().getByPlaceholderText('Ej: Arriendo'), 'Internet');
    await budget.pressInSheet('Elegir categoría');
    await fireEvent.press(await screen.findByRole('button', { name: 'Servicios' }));
    await budget.writeAmount('80000');
  },
  change: () =>
    fireEvent.changeText(theSheet().getByPlaceholderText('Ej: Arriendo'), 'Internet hogar'),
  saveButton: () => budget.sheetButton('Guardar'),
  saveText: 'Guardar',
  leave: budget.closeSheets,
  done: sheetsClosed,
  post: () => asMock(budget.api.create),
  title: 'Gasto fijo',
  firstText: 'Nombre',
  notice: listNotice('tus gastos fijos'),
  review: false,
  failed: 'No pudimos guardar tu gasto fijo. Revisa los datos e inténtalo de nuevo.',
  reload: () => [asMock(budget.api.obligations)],
};

export const FORMS: Form[] = [
  loanForm,
  advanceForm,
  debtPaymentForm,
  cardPaymentForm,
  payNowForm,
  recurringForm,
  chargeForm,
  newObligationForm,
];

/** Cada formulario como fila de `it.each`: el nombre primero, para que salga en el título de la prueba. */
export const rows = (forms: Form[] = FORMS) => forms.map((form) => [form.name, form] as const);

/** El mismo formulario de otro recurso (otra deuda, tarjeta o gasto fijo). */
export const OTHER_RESOURCE: [string, Form, Form][] = [
  ['otra deuda', debtPaymentForm, debtPaymentOf(loans.BANCOLOMBIA, 'Abono')],
  ['otra tarjeta (pago)', cardPaymentForm, cardPaymentOf(AMEX_ID, 'Pago de tarjeta')],
  ['otro gasto fijo', payNowForm, payNowOf('Agua', 'Pago de gasto fijo')],
  ['otra tarjeta (cargo)', chargeForm, chargeOf(AMEX_ID, 'Cargo fijo')],
];

// --- Recorrido ---

export const posts = (form: Form) => form.post().mock.calls.length;
export const keyOf = (form: Form, n: number) => form.post().mock.calls[n].at(-1) as string;
export const dataOf = (form: Form, n: number) => form.post().mock.calls[n].at(-2);

export async function press(form: Form) {
  await fireEvent.press(form.saveButton());
  await settle();
}

export function prepareClock(form: Form) {
  jest.useFakeTimers({
    now: form.today,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
    ],
  });
}

export const later = (hours: number) => jest.setSystemTime(Date.now() + hours * HOUR);

export const storeSession = (person: Person, validForMs = 72 * HOUR) =>
  saveStoredSession({ accessToken: 'jwt', user: person, expiresAt: Date.now() + validForMs });

/** Abre la app con la sesión de `person` y el formulario sin llenar. */
export async function start(form: Form, person = newPerson(), validForMs?: number) {
  resetDevice();
  resetRouter();
  prepareClock(form);
  // Lo que ningún adaptador simulado cubre no sale a la red
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('sin red'));
  form.prepare();
  storeSession(person, validForMs);
  const view = await render(app(form.screen()));
  await settle();
  await form.open();
  let shown = form;
  return {
    person,
    /** Sale del formulario y de la pantalla, sin cerrar la app. */
    leave: async () => {
      await form.leave();
      await settle();
      await view.rerender(app(null));
      await settle();
    },
    /** Quita la pantalla sin tocar nada (por ejemplo, tras «Ver Movimientos»). */
    hide: async () => {
      await view.rerender(app(null));
      await settle();
    },
    /** Vuelve a la pantalla y abre el formulario, sin llenar. `other`: el de otro recurso. */
    reopen: async (other: Form = form) => {
      // Cambiar de recurso vuelve a simular el backend (y reinicia las llamadas al `POST`)
      if (other !== shown) other.prepare();
      shown = other;
      await view.rerender(app(other.screen()));
      await settle();
      await other.open();
      await settle();
    },
  };
}

/** El formulario lleno, listo para «Guardar». */
export async function ready(form: Form, person?: Person, validForMs?: number) {
  const opened = await start(form, person, validForMs);
  await form.fill();
  await settle();
  return opened;
}

/** Guarda con ese fallo y deja que la pantalla responda. */
export async function failWith(form: Form, failure: unknown) {
  form.post().mockRejectedValueOnce(failure);
  await press(form);
  expect(posts(form)).toBeGreaterThan(0);
  await dismissWindow();
}
