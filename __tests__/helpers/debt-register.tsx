import NewTransaction from '@/app/new-transaction';
import { fetchDebts, listDebts, type DebtWithLoans } from '@/lib/api/debts';
import { pendingSaves } from '@/lib/session/pending-saves';
import { SessionProvider, useSession } from '@/lib/session/session';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { keys } from './amount';
import { resetDevice, saveStoredSession } from './device-storage';
import * as loans from './loans';
import { MOBILE, serve, setWidth } from './register-desktop';
import { resetRouter, setRouteParams } from './router-mock';

// Ayudas de las pruebas de préstamos y abonos desde «Registrar ingreso» y «Registrar egreso»
// (criteria/23-debts-from-register.md). No son pruebas. Cada archivo importa antes `./debt-register-mocks`.
// Hoy es el 31 de diciembre de 2026.

export const OPTION_PAYMENT = 'Abono a un préstamo, Le pago a quien me prestó';
export const OPTION_LOAN = 'Me prestaron, No cuenta como ingreso tuyo';
export const QUESTION_EXPENSE = '¿Qué tipo de egreso es?';
export const QUESTION_INCOME = '¿Qué tipo de ingreso es?';
export const NOTE_STEP = '¿Quieres agregar una nota?';
export const NOTICE = 'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.';
export const RECOVERED = 'Recuperamos lo que estabas escribiendo.';
export const LEAVE_TITLE = '¿Seguro que quieres cancelar?';

export const JUAN_PAID: DebtWithLoans = { ...loans.JUAN, settled: true, paid: 300000, balance: 0 };
export const DEBTS = [loans.BANCOLOMBIA, loans.DAD, JUAN_PAID];

// --- El backend simulado ---

export function serveDebts(items: DebtWithLoans[] = DEBTS) {
  jest.mocked(listDebts).mockReset().mockResolvedValue(items);
  jest.mocked(fetchDebts).mockReset().mockResolvedValue(loans.summary(items));
}
/** La consulta de préstamos falla (una vez o siempre) o no responde. */
export function failDebts(error: Error) {
  jest.mocked(listDebts).mockReset().mockRejectedValue(error);
  jest.mocked(fetchDebts).mockReset().mockRejectedValue(error);
}
export function holdDebts() {
  const never = new Promise<never>(() => undefined);
  jest.mocked(listDebts).mockReset().mockReturnValue(never);
  jest.mocked(fetchDebts).mockReset().mockReturnValue(never);
}
/** Cuántas veces se ha pedido `GET /debts`, con cualquiera de las dos funciones del adaptador. */
export const debtsAsked = () =>
  jest.mocked(listDebts).mock.calls.length + jest.mocked(fetchDebts).mock.calls.length;

// --- Cada prueba ---

let people = 0;
let person = { id: 'r0', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };

/** Teléfono vacío, otra persona, sin envíos recordados, en móvil y con el backend respondiendo bien. */
export function prepare() {
  jest.useFakeTimers({
    now: new Date(2026, 11, 31, 12),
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
  resetDevice();
  resetRouter();
  pendingSaves.clear();
  setWidth(MOBILE);
  person = { ...person, id: `r${++people}` };
  // Categorías (Alimentación, Transporte y Mascotas; Salario), tarjetas y guardado de movimientos
  serve();
  serveDebts();
  loans.servePayments();
  loans.registerMock().mockReset().mockResolvedValue(loans.registered());
  loans
    .pay()
    .mockReset()
    .mockResolvedValue(loans.paymentRegistered(100000, { balance: 450000 }));
}

// --- La pantalla ---

export const settle = async () => {
  await act(async () => {});
  await act(async () => {});
  await act(async () => {});
};

function Gate({ children }: { children: ReactNode }) {
  return useSession().status === 'active' ? <>{children}</> : null;
}

/** Dibuja `node` con la sesión de la persona de la prueba. `close()` la quita sin cancelar nada. */
export async function mount(node: ReactNode) {
  // Lo que ningún adaptador simulado cubre no sale a la red
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('sin red'));
  saveStoredSession({ accessToken: 'jwt', user: person, expiresAt: Date.now() + 72 * 3600_000 });
  const view = await render(
    <SessionProvider>
      <Gate>{node}</Gate>
    </SessionProvider>,
  );
  await settle();
  return {
    close: async () => {
      await view.unmount();
      await settle();
    },
  };
}
export type View = Awaited<ReturnType<typeof mount>>;

export function openRegister(type: 'INCOME' | 'EXPENSE') {
  setRouteParams({ type });
  return mount(<NewTransaction />);
}
/** Como recargar la página o cerrar la app: lo recordado en memoria se pierde y queda lo del dispositivo. */
export async function reload(view: View, type: 'INCOME' | 'EXPENSE') {
  await view.close();
  pendingSaves.clear();
  return openRegister(type);
}

// --- Lo que se toca y se ve ---

export const button = (name: string | RegExp) => screen.getByRole('button', { name });
export const tap = async (name: string | RegExp) => {
  await fireEvent.press(await screen.findByRole('button', { name }));
  await settle();
};
export const back = () => tap('Atrás');
export const amountField = () => screen.getByLabelText('Monto en pesos');
export const noteField = () => screen.getByLabelText('Nota');
export const writeValue = async (pesos: string) => {
  await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), keys(pesos));
  await settle();
};
export const writeNote = async (text: string) => {
  await fireEvent.changeText(noteField(), text);
  await settle();
};
export const see = async (text: string) => expect(await screen.findByText(text)).toBeOnTheScreen();
export const gone = (text: string | RegExp) => expect(screen.queryByText(text)).toBeNull();

/** Paso 1 recién empezado: sin valor y sin nada recuperado. */
export async function expectEmptyStart() {
  await see('1 de 5');
  expect(amountField()).toHaveDisplayValue('');
  gone(RECOVERED);
}

/** Los textos y los ejemplos de los campos, de arriba abajo. */
export function inScreenOrder(node: any = screen.toJSON(), out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => inScreenOrder(n, out));
  else if (node) {
    if (node.props?.placeholder) out.push(node.props.placeholder);
    node.children?.forEach((n: unknown) => inScreenOrder(n, out));
  }
  return out;
}

// --- Recorridos ---

export async function toType(type: 'INCOME' | 'EXPENSE', value = '100000') {
  const view = await openRegister(type);
  await writeValue(value);
  await tap('Siguiente');
  return view;
}
export async function toDebts(value?: string) {
  const view = await toType('EXPENSE', value);
  await tap(OPTION_PAYMENT);
  await see('¿A quién le abonas?');
  return view;
}
export async function toLenders(value = '500000') {
  const view = await toType('INCOME', value);
  await tap(OPTION_LOAN);
  await see('¿Quién te prestó?');
  return view;
}
/** Del paso del medio de pago al resumen, con la fecha de hoy. */
export async function fromMethodToSummary(method = 'Efectivo') {
  await tap(method);
  await see('¿Cuándo fue?');
  await tap('Siguiente');
  await see(NOTE_STEP);
}
export async function toPaymentSummary({
  creditor = 'Papá',
  value = '100000',
  method = 'Efectivo',
} = {}) {
  const view = await toDebts(value);
  await tap(new RegExp(`^${creditor}, `));
  await fromMethodToSummary(method);
  return view;
}
/** Préstamo de Juan (sus deudas están pagadas: se pregunta el interés), sin interés. */
export async function toLoanSummary({ value = '500000', method = 'Efectivo' } = {}) {
  const view = await toLenders(value);
  await tap('Juan');
  await see('¿Tiene interés?');
  await tap('Siguiente');
  await fromMethodToSummary(method);
  return view;
}
export const save = () => tap('Guardar');
export async function saveAndConfirm() {
  await save();
  await see('¡Listo!');
}
