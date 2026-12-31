import {
  fetchDebts,
  deleteDebtPayment,
  deleteLoan,
  listDebtPayments,
  listDebts,
  createDebtPayment,
  createLoan,
  type DebtPayment,
  type RegisteredDebtPayment,
  type DebtWithLoans,
  type Loan,
  type RegisteredLoan,
  type DebtsSummary,
} from '@/lib/api/debts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, setRouteParams } from './router-mock';
import { button, textsInOrder, VIEW_ALL, backFromSheet } from './cards';
import { keys } from './amount';

// Ayudas de las pruebas de préstamos y abonos (criteria/06-prestamos.md y criteria/06-abonos.md). No son pruebas:
// Jest solo corre los archivos *.test.ts(x). Cada archivo de prueba simula `expo-router` y `@/lib/api/debts` (los
// `jest.mock` no se comparten) con las siete funciones del adaptador:
//   jest.mock('@/lib/api/debts', () => ({ listDebts: jest.fn(), fetchDebts: jest.fn(),
//     createLoan: jest.fn(), deleteLoan: jest.fn(), listDebtPayments: jest.fn(),
//     createDebtPayment: jest.fn(), deleteDebtPayment: jest.fn() }));
// Las pantallas se piden con `require` dentro de cada ayuda, para que cada archivo dependa solo de la que usa.

export const TEXT = {
  loading: 'Cargando tus préstamos',
  loadingDetail: 'Cargando el préstamo',
  errorLoad: 'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
  empty: 'Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.',
  note: 'El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.',
  isResourceGone: 'Este préstamo ya no existe.',
  borrowedMoney: 'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
  errorSave: 'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
  inProgress: 'Tu préstamo todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  interestDifferent:
    'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.',
  concurrent: 'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.',
  titleDialog: '¿Eliminar este préstamo?',
  withPayments:
    'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.',
  errorDelete: 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.',
};

/** Los textos nuevos de los abonos (criteria/06-abonos.md, decisión D10). */
export const TEXT_PAYMENT = {
  history: 'HISTORIAL DE ABONOS',
  borrowed: 'LO QUE TE HAN PRESTADO',
  withoutPayments: 'Todavía no has registrado abonos.',
  alreadyPaid: 'Esta deuda ya está pagada: no necesita más abonos.',
  valueEmpty: 'Escribe un valor mayor que cero.',
  errorSave: 'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.',
  inProgress: 'Tu abono todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  exceeds: 'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.',
  titleDialog: '¿Eliminar este abono?',
  errorDelete: 'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.',
  activeExisting:
    'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.',
};

// --- Hoy es el 28 de noviembre de 2026 ---

const TODAY = new Date(2026, 10, 28, 12);
export const setToday = () =>
  jest.useFakeTimers({
    now: TODAY,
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
      'setTimeout',
      'clearTimeout',
    ],
  });
export const leaveToday = () => jest.useRealTimers();

// --- Lo que responde GET /deudas ---

const CREATED = '2026-09-20T15:00:00.000Z';

const loan = (id: string, amount: number, date: string, description: string): Loan => ({
  id,
  amount,
  date,
  description,
  createdAt: CREATED,
});

export const BANCOLOMBIA: DebtWithLoans = {
  id: 'deuda-banco',
  creditor: 'Bancolombia',
  interestType: 'RATE',
  interestValue: 0.02,
  settled: false,
  createdAt: CREATED,
  borrowed: 1000000,
  interest: 20000,
  paid: 0,
  balance: 1020000,
  loans: [loan('p-banco', 1000000, '2026-10-01', 'Préstamo recibido')],
};

export const LOAN_RENT = loan('p-arriendo', 200000, '2026-09-20', 'Para el arriendo');
export const LOAN_AUGUST = loan('p-agosto', 500000, '2026-08-15', 'Préstamo recibido');

export const DAD: DebtWithLoans = {
  id: 'deuda-papa',
  creditor: 'Papá',
  interestType: 'NO_INTEREST',
  interestValue: 0,
  settled: false,
  createdAt: CREATED,
  borrowed: 700000,
  interest: 0,
  paid: 150000,
  balance: 550000,
  loans: [LOAN_RENT, LOAN_AUGUST],
};

export const DAD_PAID: DebtWithLoans = {
  id: 'deuda-papa-pagada',
  creditor: 'Papá',
  interestType: 'NO_INTEREST',
  interestValue: 0,
  settled: true,
  createdAt: '2026-01-10T15:00:00.000Z',
  borrowed: 80000,
  interest: 0,
  paid: 80000,
  balance: 0,
  loans: [loan('p-viejo', 80000, '2026-01-10', 'Mercado')],
};

export const JUAN: DebtWithLoans = {
  id: 'deuda-juan',
  creditor: 'Juan',
  interestType: 'NO_INTEREST',
  interestValue: 0,
  settled: false,
  createdAt: CREATED,
  borrowed: 300000,
  interest: 0,
  paid: 0,
  balance: 300000,
  loans: [loan('p-juan', 300000, '2026-07-05', 'Préstamo recibido')],
};

/** Una deuda con saldo a favor: se abonó de más. */
export const ZOE: DebtWithLoans = {
  id: 'deuda-zoe',
  creditor: 'Zoe',
  interestType: 'NO_INTEREST',
  interestValue: 0,
  settled: true,
  createdAt: '2026-01-10T15:00:00.000Z',
  borrowed: 1000000,
  interest: 20000,
  paid: 1100000,
  balance: -80000,
  loans: [loan('p-zoe', 1000000, '2026-01-10', 'Préstamo recibido')],
};

/** La misma deuda con otro saldo (y las demás cifras como estaban). */
export const withBalance = (debt: DebtWithLoans, balance: number, settled = debt.settled) => ({
  ...debt,
  balance,
  settled,
});

/** Lo que responde el 201 de POST /deudas/prestamos. */
export const registered = (
  creditor = 'Juan',
  amount = 500000,
  debtCreated = true,
): RegisteredLoan => ({
  debtCreated,
  debt: {
    id: 'deuda-nueva',
    creditor,
    interestType: 'NO_INTEREST',
    interestValue: 0,
    settled: false,
    createdAt: CREATED,
  },
  loan: loan('p-nuevo', amount, '2026-11-28', 'Préstamo recibido'),
});

// --- Lo que responde GET /deudas/:id/abonos ---

export const paymentOf = (
  id: string,
  amount: number,
  date: string,
  description = 'Abono a deuda',
): DebtPayment => ({ id, amount, date, description, createdAt: CREATED });

export const PAYMENT_NOV = paymentOf('abono-nov', 100000, '2026-11-15', 'Cuota de noviembre');
export const PAYMENT_OCT = paymentOf('abono-oct', 50000, '2026-10-20');
export const PAYMENT_MARKET = paymentOf('abono-mercado', 80000, '2026-02-01');
export const PAYMENT_ZOE = paymentOf('abono-zoe', 1100000, '2026-02-10');
export const PAYMENT_TODAY = paymentOf('abono-hoy', 20000, '2026-11-28');
export const PAYMENT_YESTERDAY = paymentOf('abono-ayer', 30000, '2026-11-27', 'Para el mercado');

/** Los abonos de cada deuda de prueba (cada una tiene los suyos). */
export const PAYMENTS_OF: Record<string, DebtPayment[]> = {
  'deuda-papa': [PAYMENT_NOV, PAYMENT_OCT],
  'deuda-papa-pagada': [PAYMENT_MARKET],
  'deuda-zoe': [PAYMENT_ZOE],
  'deuda-banco': [],
  'deuda-juan': [],
};

/** Lo que responde el 201 de POST /deudas/:id/abonos: el abono y la deuda de Papá con las cifras nuevas (sin `prestamos`). */
export const paymentRegistered = (
  amount = 100000,
  debt: Partial<RegisteredDebtPayment['debt']> = {},
): RegisteredDebtPayment => ({
  payment: paymentOf('abono-nuevo', amount, '2026-11-28'),
  debt: {
    id: 'deuda-papa',
    creditor: 'Papá',
    interestType: 'NO_INTEREST',
    interestValue: 0,
    settled: false,
    createdAt: CREATED,
    borrowed: 700000,
    interest: 0,
    paid: 250000,
    balance: 450000,
    ...debt,
  },
});

// --- El adaptador simulado ---

export const listMock = () => jest.mocked(listDebts);
export const fetchDebtsMock = () => jest.mocked(fetchDebts);
export const registerMock = () => jest.mocked(createLoan);
export const deleteMock = () => jest.mocked(deleteLoan);
export const payments = () => jest.mocked(listDebtPayments);
export const pay = () => jest.mocked(createDebtPayment);
export const removePayment = () => jest.mocked(deleteDebtPayment);

/** Lo que responde GET /deudas con ese total (por defecto, el de Bancolombia y Papá). */
export const summary = (items: DebtWithLoans[], totalOwed = 1570000): DebtsSummary => ({
  totalOwed,
  items,
});

/** `listDebtPayments` entrega los abonos de la deuda que se pide, según PAYMENTS_OF (`[]` si no se conoce). */
export const servePayments = () =>
  payments()
    .mockReset()
    .mockImplementation(async (id) => PAYMENTS_OF[id] ?? []);

export const dataSent = (n = 0) =>
  // Lo que de verdad viaja: un campo en `undefined` no se envía
  JSON.parse(JSON.stringify(registerMock().mock.calls[n][0]));
export const keySent = (n = 0) => registerMock().mock.calls[n][1];

/** Lo que viaja en la n-ésima llamada a `createDebtPayment`, sin campos en `undefined`. */
export const paymentSent = (n = 0) => JSON.parse(JSON.stringify(pay().mock.calls[n][1]));
export const keyOfPayment = (n = 0) => pay().mock.calls[n][2];
export const keysOfPayment = () => pay().mock.calls.map(([, , key]) => key);

// --- Lo que se ve ---

/** Todo el texto de la pantalla en una línea. */
export const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');

/** Cuántas veces la app regresó a "Mis préstamos" (volviendo atrás o yendo a la ruta). */
export const timesThatReturned = () =>
  router.back.mock.calls.length +
  [...router.replace.mock.calls, ...router.navigate.mock.calls].filter(
    ([route]) => route === '/loans',
  ).length;

// --- Pantallas ---

export async function mountList() {
  const MyLoans = require('@/app/loans').default;
  return render(<MyLoans />);
}

export async function mountDetail(debt: { id: string; creditor: string } = DAD) {
  setRouteParams({ id: debt.id, name: debt.creditor });
  const Detail = require('@/app/loans/[id]').default;
  return render(<Detail />);
}

export async function mountRegister() {
  const NewLoan = require('@/app/new-loan').default;
  return render(<NewLoan />);
}

// --- Recorrido del registro ---

export const fieldValue = () => screen.getByLabelText('Monto en pesos');
export const next = () => button('Siguiente');
export const back = () => button('Atrás');
export const advance = () => fireEvent.press(next());

/** Escribe el valor y llega a "¿Quién te prestó?". */
export async function toLender(value = '500000') {
  const screenView = await mountRegister();
  await fireEvent.changeText(fieldValue(), keys(value));
  await advance();
  await screen.findByText('¿Quién te prestó?');
  return screenView;
}

/** En "¿Quién te prestó?", toca "+ Nuevo prestamista", escribe el nombre y toca "Siguiente". */
export async function newLender(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name: '+ Nuevo prestamista' }));
  await fireEvent.changeText(screen.getByLabelText('¿Cómo se llama?'), name);
  await advance();
}

/** Con una persona nueva, llega a "¿Tiene interés?". */
export async function toInterest(name = 'Juan', value?: string) {
  const screenView = await toLender(value);
  await newLender(name);
  await screen.findByText('¿Tiene interés?');
  return screenView;
}

/** En «¿Cómo lo recibiste?», toca el medio y llega a la fecha (criteria/23, CA-RF34-R07). */
export async function chooseMethod(method = 'Efectivo') {
  await fireEvent.press(await screen.findByRole('button', { name: method }));
  await screen.findByText('¿Cuándo fue?');
}

/** Toca a una persona de la lista a la que ya se le debe, elige «Efectivo» y llega a la fecha. */
export async function selectLender(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name: name }));
  await chooseMethod();
}

/** Desde el interés, con «Efectivo», a la fecha. */
export async function aTheDate() {
  await advance();
  await chooseMethod();
}

/** Desde la fecha, a la nota y el resumen. */
export async function aTheNote() {
  await advance();
  await screen.findByText('¿Quieres agregar una nota?');
}

/** Persona nueva, sin interés, de hoy: queda en el resumen. */
export async function toSummary(name = 'Juan', value?: string) {
  const screenView = await toInterest(name, value);
  await aTheDate();
  await aTheNote();
  return screenView;
}

export const save = () => fireEvent.press(screen.getByText('Guardar'));

/** Desde el interés ya elegido, termina el recorrido y guarda. */
export async function saveFromInterest() {
  await aTheDate();
  await aTheNote();
  await save();
  await screen.findByText('¡Listo!');
}

// --- El detalle de una deuda y la hoja "Pago de deuda" ---

/** El detalle ya cargado: el resumen, el historial y la lista de préstamos. */
export async function showDetailComplete(debt: { id: string; creditor: string } = DAD) {
  await mountDetail(debt);
  await screen.findByText(TEXT_PAYMENT.history);
}

export const fieldAmount = () => screen.getByLabelText('Monto en pesos');
export const fieldNotePayment = () => screen.getByLabelText('Nota');
export const buttonSavePayment = () => button('Guardar abono');
export const backFromPaymentSheet = () => backFromSheet('Pago de deuda');
export const writeAmount = (amount: string) => fireEvent.changeText(fieldAmount(), keys(amount));
export const writeNotePayment = (note: string) => fireEvent.changeText(fieldNotePayment(), note);

/** La hoja sigue abierta: se ve el formulario ("Pago de deuda") o la confirmación ("¡Listo!"). */
export const sheetOpen = () =>
  ['Pago de deuda', '¡Listo!'].some((text) => screen.queryByText(text, VIEW_ALL) !== null);
export const waitSheetClosed = () => waitFor(() => expect(sheetOpen()).toBe(false));

/** Del detalle ya cargado a la hoja "Pago de deuda" abierta. */
export async function openSheetOfPayment() {
  await fireEvent.press(button('Registrar abono'));
  await screen.findByText('Pago de deuda');
}

/** El detalle de Papá con la hoja abierta y el monto escrito (por defecto $ 100.000). */
export async function sheetWithAmount(amount = '100000', debt = DAD) {
  await showDetailComplete(debt);
  await openSheetOfPayment();
  await writeAmount(amount);
}

/** Guarda el abono y espera la confirmación "¡Listo!". */
export async function saveAndConfirm() {
  await fireEvent.press(buttonSavePayment());
  await screen.findByText('¡Listo!');
}
