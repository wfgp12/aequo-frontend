import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { NETWORK, UUID } from './helpers/cards';
import {
  dataOf,
  debtPaymentForm,
  expectNoNotice,
  expectNotice,
  expectOrder,
  failWith,
  FORMS,
  keyOf,
  later,
  loanForm,
  advanceForm,
  posts,
  press,
  ready,
  rows,
  settle,
} from './helpers/duplicates';
import { withCode } from './helpers/errors';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// No duplicar: la clave de idempotencia y el aviso con el formulario abierto (criteria/16-duplicados-formularios.md,
// CA-RF06-148 a 155, 157 y 158, issue #148). El backend se simula en el borde de los adaptadores.
jest.mock('expo-router', () => {
  const mock = require('./helpers/budget-router').budgetRouterMock();
  const { router } = require('./helpers/router-mock');
  return { ...mock, router, useRouter: () => ({ ...router, canGoBack: () => true }) };
});
jest.mock('@/lib/api/auth');
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/recurring-incomes');
jest.mock('@/lib/api/transactions');
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);

afterEach(() => jest.useRealTimers());

const network = () => new NetworkError();
const reused = () => withCode(422, 'IDEMPOTENCY_KEY_REUSED');
const rejected = () => new ApiError(400, 'valor inválido');
const serverError = () => withCode(500, 'INTERNAL_ERROR');

/** Los envíos sin confirmar que no son «sin conexión» también pueden haberse guardado. */
const UNCONFIRMED: [string, () => Error][] = [
  ['sin conexión', network],
  ['un 500', serverError],
  ['en proceso', () => withCode(409, 'IDEMPOTENCY_IN_PROGRESS')],
  ['un 502 sin code', () => new ApiError(502, 'Bad Gateway')],
  ['un 503 sin code', () => new ApiError(503, 'Service Unavailable')],
];
const unconfirmedRows = () =>
  FORMS.flatMap((form) =>
    UNCONFIRMED.map(([what, error]) => [form.name, what, form, error] as const),
  );

const REJECTIONS: [string, () => Error][] = [
  ['un 400', rejected],
  ['un 404', () => new ApiError(404, 'no existe')],
  ['un 409 de negocio', () => withCode(409, 'DEBT_CONCURRENT_REGISTRATION')],
  ['un 422 con code', () => withCode(422, 'HTTP_ERROR')],
  ['un 422 sin code', () => new ApiError(422, 'valor inválido')],
];

describe('La clave tras un envío sin confirmar', () => {
  it.each(unconfirmedRows())(
    'CA-RF06-148 (%s) tras %s, cambiar un dato deja el aviso, envía los datos nuevos con la misma clave y confirma',
    async (_name, _what, form, error) => {
      await ready(form);
      await failWith(form, error());
      await dismissWindow();

      await form.change();
      expectNotice(form);
      await press(form);

      await form.done();
      expect(posts(form)).toBe(2);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
      expect(dataOf(form, 1)).not.toEqual(dataOf(form, 0));
    },
  );

  it('CA-RF06-148 (Avance) cambiar de tarjeta tampoco cambia la clave', async () => {
    await ready(advanceForm);
    await failWith(advanceForm, network());
    await dismissWindow();

    for (const title of ['¿Cuándo fue?', '¿Cuántas cuotas?', /^¿Con cuál tarjeta/]) {
      await fireEvent.press(screen.getByRole('button', { name: 'Atrás' }));
      await screen.findByText(title);
    }
    await fireEvent.press(screen.getByRole('button', { name: /^Amex, / }));
    await screen.findByText('¿Cuántas cuotas?');
    await act(async () => jest.advanceTimersByTime(400));
    await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText('¿Cuándo fue?');
    await fireEvent.press(screen.getByText('Siguiente'));
    await screen.findByText('¿Quieres agregar una nota?');
    // El aviso sigue tras cambiar de paso (CA-RF06-150)
    expectNotice(advanceForm);
    await press(advanceForm);

    expect(posts(advanceForm)).toBe(2);
    expect(advanceForm.post().mock.calls[1][0]).not.toBe(advanceForm.post().mock.calls[0][0]);
    expect(keyOf(advanceForm, 1)).toBe(keyOf(advanceForm, 0));
  });

  it('CA-RF06-148 (Préstamo) cambiar a quién le debes tampoco cambia la clave', async () => {
    await ready(loanForm);
    await failWith(loanForm, network());
    await dismissWindow();

    for (const title of [
      '¿Cuándo fue?',
      '¿Cómo lo recibiste?',
      '¿Tiene interés?',
      '¿Quién te prestó?',
    ]) {
      await fireEvent.press(screen.getByRole('button', { name: 'Atrás' }));
      await screen.findByText(title);
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Papá' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Efectivo' }));
    await screen.findByText('¿Cuándo fue?');
    await fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText('¿Quieres agregar una nota?');
    expectNotice(loanForm);
    await press(loanForm);

    expect(posts(loanForm)).toBe(2);
    expect(dataOf(loanForm, 1)).toMatchObject({ creditor: 'Papá' });
    expect(keyOf(loanForm, 1)).toBe(keyOf(loanForm, 0));
  });

  it.each(rows())(
    'CA-RF06-149 (%s) reintentar sin cambios lleva la misma clave y los mismos datos, y confirma como siempre',
    async (_name, form) => {
      await ready(form);
      await failWith(form, network());
      await dismissWindow();

      await press(form);

      await form.done();
      expect(posts(form)).toBe(2);
      expect(keyOf(form, 0)).toMatch(UUID);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
      expect(dataOf(form, 1)).toEqual(dataOf(form, 0));
    },
  );
});

describe('El aviso', () => {
  it.each(unconfirmedRows())(
    'CA-RF06-150 (%s) %s: aviso enseguida, una sola vez, como alerta y encima de «Guardar»',
    async (_name, _what, form, error) => {
      await ready(form);

      await failWith(form, error());

      expectNotice(form);
      expectOrder(form.saveStepText ?? form.firstText, form.notice, form.saveText);
    },
  );

  it.each(rows())(
    'CA-RF06-150 (%s) junto al aviso sigue el mensaje de error de siempre',
    async (_name, form) => {
      await ready(form);

      form.post().mockRejectedValueOnce(network());
      await press(form);

      await expectInWindow(NETWORK);
      expectNotice(form);
    },
  );

  it.each(rows())(
    'CA-RF06-150 (%s) no se quita al cambiar un dato ni con un rechazo claro posterior',
    async (_name, form) => {
      await ready(form);
      await failWith(form, network());

      await form.change();
      expectNotice(form);
      await failWith(form, rejected());

      expectNotice(form);
    },
  );

  it.each(rows())(
    'CA-RF06-151 (%s) con la clave ocupada ve el aviso y ningún error genérico; no se envía nada solo',
    async (_name, form) => {
      await ready(form);

      await failWith(form, reused());
      await settle();
      await dismissWindow();

      expectNotice(form);
      expectOrder(form.saveStepText ?? form.firstText, form.notice, form.saveText);
      expect(screen.queryByText(form.failed)).toBeNull();
      expect(screen.queryByText('mensaje del servidor')).toBeNull();
      expect(posts(form)).toBe(1);
      // Lo escrito sigue ahí: guardar otra vez manda lo mismo
      await press(form);
      expect(dataOf(form, 1)).toEqual(dataOf(form, 0));
    },
  );

  it.each(rows())(
    'CA-RF06-152 (%s) guardar otra vez tras ese aviso envía una sola vez, con una clave nueva',
    async (_name, form) => {
      await ready(form);
      await failWith(form, reused());
      await dismissWindow();

      await press(form);

      await form.done();
      expect(posts(form)).toBe(2);
      expect(keyOf(form, 1)).toMatch(UUID);
      expect(keyOf(form, 1)).not.toBe(keyOf(form, 0));
    },
  );

  it.each(
    FORMS.flatMap((form) =>
      REJECTIONS.map(([what, error]) => [form.name, what, form, error] as const),
    ),
  )(
    'CA-RF06-153 (%s) tras solo %s, cambiar un dato lleva otra clave y no hay aviso',
    async (_name, _what, form, error) => {
      await ready(form);
      await failWith(form, error());
      expectNoNotice();

      await form.change();
      await failWith(form, rejected());

      expect(posts(form)).toBe(2);
      expect(keyOf(form, 1)).not.toBe(keyOf(form, 0));
      expectNoNotice();
    },
  );

  it.each(unconfirmedRows())(
    'CA-RF06-154 (%s) tras %s, un rechazo claro posterior no suelta la clave',
    async (_name, _what, form, error) => {
      await ready(form);
      await failWith(form, error());
      await dismissWindow();
      await failWith(form, rejected());
      expectNotice(form);

      await form.change();
      await failWith(form, rejected());
      await press(form);

      expect(posts(form)).toBe(4);
      expect([1, 2, 3].map((n) => keyOf(form, n))).toEqual(Array(3).fill(keyOf(form, 0)));
    },
  );

  it('CA-RF06-154 (Abono) ni «supera lo que debes» suelta la clave', async () => {
    await ready(debtPaymentForm);
    await failWith(debtPaymentForm, network());
    await dismissWindow();
    await failWith(debtPaymentForm, withCode(409, 'DEBT_PAYMENT_EXCEEDS_BALANCE'));
    expectNotice(debtPaymentForm);

    await press(debtPaymentForm);

    expect(posts(debtPaymentForm)).toBe(3);
    expect(keyOf(debtPaymentForm, 2)).toBe(keyOf(debtPaymentForm, 0));
  });

  it.each(rows())(
    'CA-RF06-155 (%s) 23 horas después del primer envío sale una sola vez con una clave nueva',
    async (_name, form) => {
      await ready(form);
      await failWith(form, network());
      await dismissWindow();
      // Un reintento no reinicia la cuenta
      later(22);
      await failWith(form, network());
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
      later(1);
      expectNotice(form);

      await press(form);

      expect(posts(form)).toBe(3);
      expect(keyOf(form, 2)).toMatch(UUID);
      expect(keyOf(form, 2)).not.toBe(keyOf(form, 0));
    },
  );
});

describe('El texto de cada formulario', () => {
  it.each(rows(FORMS.filter((form) => !form.review)))(
    'CA-RF06-157 (%s) manda a revisar su lista y no lleva enlace',
    async (_name, form) => {
      await ready(form);

      await failWith(form, network());

      expectNotice(form);
      expect(screen.queryByRole('link', { name: 'Ver Movimientos' })).toBeNull();
      expect(screen.queryByText(/Revisa Movimientos/)).toBeNull();
    },
  );
});

describe('Al salir, lo de abajo se actualiza', () => {
  // Préstamo y avance son pantallas enteras: la de abajo ya pide sus datos al volver a verse
  it.each(
    FORMS.filter((form) => form.reload).flatMap((form) =>
      UNCONFIRMED.slice(0, 3).map(([what, error]) => [form.name, what, form, error] as const),
    ),
  )(
    'CA-RF06-158 (%s) al cerrar tras %s vuelve a pedir sus datos',
    async (_name, _what, form, error) => {
      await ready(form);
      await failWith(form, error());
      form.reload!().forEach((mock) => mock.mockClear());

      await form.leave();
      await settle();

      await waitFor(() => form.reload!().forEach((mock) => expect(mock).toHaveBeenCalled()));
    },
  );
});
