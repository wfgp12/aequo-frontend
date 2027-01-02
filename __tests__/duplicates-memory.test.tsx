import { login } from '@/lib/api/auth';
import { NetworkError } from '@/lib/api/client';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { disk } from './helpers/device-storage';
import * as loans from './helpers/loans';
import {
  chargeForm,
  debtPaymentForm,
  expectNoNotice,
  expectNotice,
  expectOrder,
  failWith,
  FORMS,
  HOUR,
  keyOf,
  later,
  LINK,
  loanForm,
  newObligationForm,
  newPerson,
  OTHER_RESOURCE,
  payNowForm,
  posts,
  press,
  ready,
  recurringForm,
  rows,
  session,
  settle,
  start,
  type Form,
  type Person,
} from './helpers/duplicates';
import { withCode } from './helpers/errors';
import * as recurring from './helpers/recurring';
import { SAVE_ANYWAY, TODAY_TITLE } from './helpers/recurring-texts';
import { router } from './helpers/router-mock';
import { openModals } from './helpers/sheets';
import { storedFor } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// No duplicar: lo que se recuerda al salir, ir a revisar, cerrar sesión y el ingreso de hoy
// (criteria/16-duplicados-formularios.md, CA-RF06-152, 156, 158, 159, 165 y 166, issue #148). La sesión es la real.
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

// Testing Library no mide píxeles: se anota lo que la app le pasa al enlace al dibujarlo (como en draft-review)
jest.mock('react-native-css-interop/jsx-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      ((globalThis as any).drawn ??= []).push(props);
      return fn(type, props, ...rest);
    };
  return { ...real, jsx: note(real.jsx), jsxs: note(real.jsxs) };
});
jest.mock('react-native-css-interop/jsx-dev-runtime', () => {
  const real = jest.requireActual('react-native-css-interop/jsx-dev-runtime');
  const note =
    (fn: (...args: unknown[]) => unknown) =>
    (type: unknown, props: any, ...rest: unknown[]) => {
      ((globalThis as any).drawn ??= []).push(props);
      return fn(type, props, ...rest);
    };
  return { ...real, jsxDEV: note(real.jsxDEV) };
});

type Props = Record<string, any>;
const textOf = (node: any): string =>
  typeof node === 'string'
    ? node
    : Array.isArray(node)
      ? node.map(textOf).join('')
      : node?.props
        ? textOf(node.props.children)
        : '';
const classesOfLink = () =>
  (((globalThis as any).drawn ?? []) as Props[])
    .filter(
      (p) => p && (p.onPress || p.href || p.accessibilityRole === 'link' || p.role === 'link'),
    )
    .filter((p) => p.accessibilityLabel === LINK || textOf(p.children) === LINK)
    .flatMap((p) => String(p.className ?? '').split(/\s+/));

const HEIGHT = /^((min-h|h|size)-(11|12|14|16)|(min-h|h)-\[44px\])$/;
const WIDTH = /^((min-w|w|size)-(11|12|14|16)|(min-w|w)-\[44px\])$/;

const network = () => new NetworkError();
const reused = () => withCode(422, 'IDEMPOTENCY_KEY_REUSED');
const link = () => screen.getByRole('link', { name: LINK });
/** Las veces que se navegó a Movimientos. */
const toTransactions = () =>
  [router.push, router.replace, router.navigate]
    .flatMap((go) => go.mock.calls)
    .filter(([to]) => (typeof to === 'string' ? to : to?.pathname) === '/transactions').length;

/** Entra con Google como `person` en la misma app abierta. */
async function signIn(person: Person) {
  jest.mocked(signInWithGoogle).mockResolvedValue('id-token');
  jest
    .mocked(login)
    .mockResolvedValue({ accessToken: 'jwt-nuevo', expiresIn: 86400, user: person });
  await act(async () => void (await session.current.signIn()));
  await settle();
}
async function signOut() {
  await act(async () => session.current.signOut());
  await settle();
}
/** Pasa una hora y la sesión (que duraba eso) vence sola, sin cerrar la app. */
async function expire() {
  await act(async () => void jest.advanceTimersByTime(HOUR));
  await settle();
  expect(session.current.status).toBe('signed-out');
}

afterEach(() => jest.useRealTimers());

// El dato que cambia cada formulario antes de salir: al volver no puede seguir escrito
const CHANGED: Record<string, string> = {
  Préstamo: 'Para el arriendo',
  Avance: 'Arreglo del carro',
  Abono: '$ 120.000,00',
  'Pago de tarjeta': '$ 120.000,00',
  'Pago de gasto fijo': '$ 125.000,00',
  Recurrente: 'Sueldo',
  'Cargo fijo': 'Disney',
  'Gasto fijo nuevo': 'Internet hogar',
};

describe('Cerrar no olvida un envío sin confirmar', () => {
  it.each(rows())(
    'CA-RF06-159 (%s) al volver al formulario ve el aviso arriba, los campos como nuevos y guarda con la misma clave',
    async (name, form) => {
      const app = await ready(form);
      await form.change();
      await failWith(form, network());
      await dismissWindow();
      await app.leave();

      await app.reopen();

      expectNotice(form);
      expectOrder(form.notice, form.firstText);
      if (typeof form.title === 'string') expectOrder(form.title, form.notice);
      expect(screen.queryByDisplayValue(storedFor(CHANGED[name]))).toBeNull();
      await form.fill();
      expect(screen.queryByDisplayValue(storedFor(CHANGED[name]))).toBeNull();
      expectNotice(form);
      await press(form);
      expect(posts(form)).toBe(2);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
    },
  );

  it.each(OTHER_RESOURCE)(
    'CA-RF06-159 %s lleva su propia clave: su fallo y su éxito no pierden el aviso ni la clave del primero',
    async (_name, form, other) => {
      const app = await ready(form);
      await failWith(form, network());
      await dismissWindow();
      const firstKey = keyOf(form, 0);
      const firstResource = form.post().mock.calls[0][0];
      await app.leave();

      await app.reopen(other);
      expectNoNotice();
      await other.fill();
      await failWith(other, network());
      expect(keyOf(other, 0)).toMatch(UUID);
      expect(keyOf(other, 0)).not.toBe(firstKey);
      // De verdad es otro recurso: si el backend simulado devolviera el primero, la prueba no diría nada
      expect(other.post().mock.calls[0][0]).not.toBe(firstResource);
      await press(other);
      await other.done();
      expect(keyOf(other, 1)).toBe(keyOf(other, 0));
      await app.hide();

      await app.reopen(form);

      expectNotice(form);
      await form.fill();
      await press(form);
      expect(keyOf(form, 0)).toBe(firstKey);
    },
  );

  it.each(rows())(
    'CA-RF06-151 (%s) si el aviso estaba arriba y el servidor dice que la clave está ocupada, queda solo encima de «Guardar»',
    async (_name, form) => {
      const app = await ready(form);
      await failWith(form, network());
      await app.leave();
      await app.reopen();
      await form.fill();

      await failWith(form, reused());

      expectNotice(form);
      expectOrder(form.saveStepText ?? form.firstText, form.notice, form.saveText);
    },
  );

  it.each(rows())(
    'CA-RF06-152 (%s) tras ese 422, también si cerró y volvió a abrir, guardar lleva una clave nueva',
    async (_name, form) => {
      const app = await ready(form);
      await failWith(form, reused());
      await dismissWindow();
      const firstKey = keyOf(form, 0);
      await app.leave();
      await app.reopen();
      expectNotice(form);
      await form.fill();

      await press(form);

      expect(posts(form)).toBe(2);
      expect(keyOf(form, 1)).toMatch(UUID);
      expect(keyOf(form, 1)).not.toBe(firstKey);
    },
  );
});

describe('Un envío viejo que responde tarde', () => {
  // Uno de cada mecanismo: paso a paso (préstamo) y hoja (abono)
  it.each([
    ['Préstamo', loanForm, () => loans.registered()],
    ['Abono', debtPaymentForm, () => loans.paymentRegistered()],
  ])(
    'CA-RF06-154 (%s) su éxito no borra la clave ni el aviso del envío posterior sin confirmar',
    async (_name, form, success) => {
      const app = await ready(form);
      const old = pending<unknown>();
      form.post().mockReturnValueOnce(old.promise);
      await press(form);
      // Sale con el envío sin responder, vuelve y envía otra cosa, que queda sin confirmar
      await app.hide();
      await app.reopen();
      await form.fill();
      await form.change();
      await failWith(form, network());
      await dismissWindow();
      expect(posts(form)).toBe(2);

      await act(async () => old.resolvePromise(success()));
      await settle();

      expectNotice(form);
      await app.hide();
      await app.reopen();
      expectNotice(form);
      await form.fill();
      await press(form);
      expect(keyOf(form, 2)).toBe(keyOf(form, 1));
    },
  );
});

describe('Ir a revisar en Movimientos', () => {
  const reviewed = rows(FORMS.filter((form) => form.review));

  it.each(reviewed)(
    'CA-RF06-156 (%s) «Ver Movimientos» cierra el formulario y navega una vez sin enviar nada; la clave se conserva',
    async (_name, form) => {
      (globalThis as any).drawn = [];
      const app = await ready(form);
      await failWith(form, network());
      await dismissWindow();
      expect(link()).toBeOnTheScreen();
      const classes = classesOfLink();
      expect(classes.filter((c) => HEIGHT.test(c))).not.toHaveLength(0);
      expect(classes.filter((c) => WIDTH.test(c))).not.toHaveLength(0);

      const target = link();
      await act(async () => {
        await Promise.all([fireEvent.press(target), fireEvent.press(target)]);
      });
      await settle();

      expect(toTransactions()).toBe(1);
      expect(openModals()).toHaveLength(0);
      expect(posts(form)).toBe(1);
      await app.hide();
      await app.reopen();
      expectNotice(form);
      await form.fill();
      await press(form);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
    },
  );

  it.each(reviewed)(
    'CA-RF06-156 (%s) mientras se guarda, el enlace está deshabilitado',
    async (_name, form) => {
      await ready(form);
      await failWith(form, network());
      await dismissWindow();
      const response = pending<never>();
      form.post().mockReturnValueOnce(response.promise);

      await press(form);

      expect(link()).toBeDisabled();
      await fireEvent.press(link());
      expect(toTransactions()).toBe(0);
      await act(async () => response.rejectPromise(network()));
      await dismissWindow();
      expect(link()).toBeEnabled();
    },
  );
});

describe('Cuándo se olvidan la clave y el aviso', () => {
  it.each(rows())(
    'CA-RF06-166 (%s) al guardar con éxito se olvidan, aunque luego se escriba lo mismo',
    async (_name, form) => {
      const app = await ready(form);
      await failWith(form, network());
      await dismissWindow();
      await press(form);
      await form.done();
      await app.hide();

      await app.reopen();

      expectNoNotice();
      await form.fill();
      await press(form);
      expect(posts(form)).toBe(3);
      expect(keyOf(form, 2)).toMatch(UUID);
      expect(keyOf(form, 2)).not.toBe(keyOf(form, 0));
    },
  );

  it.each(rows())('CA-RF06-166 (%s) cerrar sesión a propósito los olvida', async (_name, form) => {
    const app = await ready(form);
    await failWith(form, network());
    await dismissWindow();
    await app.hide();

    await signOut();
    await signIn(app.person);
    await app.reopen();

    expectNoNotice();
    await form.fill();
    await press(form);
    expect(keyOf(form, 1)).toMatch(UUID);
    expect(keyOf(form, 1)).not.toBe(keyOf(form, 0));
  });

  it.each(rows())(
    'CA-RF06-166 (%s) si la sesión vence y vuelve a entrar la misma persona, se conservan',
    async (_name, form) => {
      const app = await ready(form, newPerson(), HOUR);
      await failWith(form, network());
      await dismissWindow();
      await app.hide();

      await expire();
      await signIn(app.person);
      await app.reopen();

      expectNotice(form);
      await form.fill();
      await press(form);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
    },
  );

  it.each(rows())(
    'CA-RF06-166 (%s) otra persona no ve el aviso ni usa la clave, y no se escribe nada en el dispositivo',
    async (_name, form) => {
      const app = await ready(form, newPerson(), HOUR);
      await failWith(form, network());
      await dismissWindow();
      expect(disk.size).toBe(0);
      await app.hide();

      await expire();
      await signIn(newPerson());
      await app.reopen();

      expectNoNotice();
      await form.fill();
      await press(form);
      expect(keyOf(form, 1)).toMatch(UUID);
      expect(keyOf(form, 1)).not.toBe(keyOf(form, 0));
      expect(disk.size).toBe(0);
    },
  );
});

describe('En escritorio, cambiar de panel', () => {
  const setWidth = (width: number) => {
    const metrics = { width, height: 900, scale: 1, fontScale: 1 };
    Dimensions.set({ window: metrics, screen: metrics });
  };
  beforeEach(() => setWidth(1280));
  afterEach(() => setWidth(360));

  const tap = async (name: string | RegExp) => {
    await fireEvent.press(await screen.findByRole('button', { name }));
    await settle();
  };
  const write = (placeholder: string, value: string) =>
    fireEvent.changeText(screen.getByPlaceholderText(placeholder), value);
  const choose = async (row: string, option: string) => {
    await fireEvent.press(screen.getByText(row));
    await tap(option);
  };
  const button = (name: string) => () => screen.getByRole('button', { name });
  const openPayNow = async () => {
    await tap(/^Energía, /);
    await fireEvent.press(await screen.findByText('Marcar como pagado'));
    await fireEvent.press(await screen.findByText('Registrar el pago ahora'));
  };

  const obligationPanel: Form = {
    ...newObligationForm,
    open: () => tap('+ Agregar gasto fijo'),
    fill: async () => {
      await write('Ej: Arriendo', 'Internet');
      await choose('Elegir categoría', 'Servicios');
      await write('$ 0,00', '8000000');
    },
    saveButton: button('Guardar'),
  };
  const payNowPanel: Form = {
    ...payNowForm,
    open: openPayNow,
    fill: () => tap('Efectivo'),
    saveButton: button('Guardar pago'),
  };
  const recurringPanel: Form = {
    ...recurringForm,
    open: () => tap('+ Agregar ingreso recurrente'),
    fill: async () => {
      await write('Ej: Salario', 'Salario');
      await choose('Elegir categoría', 'Salario');
      await choose('Elegir método', 'Transferencia');
      await write('$ 0,00', '350000000');
      await write('Ej: 30', '15');
    },
    saveButton: button('Guardar ingreso recurrente'),
  };

  it.each([
    ['Gasto fijo nuevo', obligationPanel, () => tap(/^Energía, /)],
    ['Pago de gasto fijo', payNowPanel, () => tap(/^Agua, /)],
    ['Recurrente', recurringPanel, () => tap(/^Salario, /)],
  ])(
    'CA-RF06-158 CA-RF06-159 (%s) tocar otro elemento vuelve a pedir la lista y al volver está el aviso con la misma clave',
    async (_name, form, goElsewhere) => {
      await ready(form);
      await failWith(form, network());
      await dismissWindow();
      form.reload!().forEach((mock) => mock.mockClear());

      await goElsewhere();

      // El panel cambió de verdad: ya no se ve el error del envío
      expect(screen.queryByText(NETWORK)).toBeNull();
      await waitFor(() => form.reload!().forEach((mock) => expect(mock).toHaveBeenCalled()));
      expectNoNotice();
      await form.open();
      await settle();
      expectNotice(form);
      await form.fill();
      await press(form);
      expect(keyOf(form, 1)).toBe(keyOf(form, 0));
    },
  );
});

describe('Ingreso recurrente con el día de hoy', () => {
  // Hoy es el 18 de diciembre: con día 18 pregunta antes de guardar
  const today = { ...recurringForm, fill: () => recurring.fill({ day: '18' }) };
  const anyway = () => theSheet().getByRole('button', { name: SAVE_ANYWAY });
  const confirm = async () => {
    await fireEvent.press(anyway());
    await settle();
  };

  async function failedToday(failure: Error) {
    await ready(today);
    atMidnight();
    await press(today);
    await screen.findByText(TODAY_TITLE);
    await dismissWindow();
    today.post().mockRejectedValueOnce(failure);
    await confirm();
  }

  it('CA-RF06-165 dos toques en «Guardar igual» envían una sola solicitud con una sola clave', async () => {
    await ready(today);
    await press(today);
    await screen.findByText(TODAY_TITLE);
    const response = pending<never>();
    today.post().mockReturnValueOnce(response.promise);
    const target = anyway();

    await act(async () => {
      await Promise.all([fireEvent.press(target), fireEvent.press(target)]);
    });

    expect(posts(today)).toBe(1);
    expect(keyOf(today, 0)).toMatch(UUID);
  });

  // A las 0:30, para que 23 horas después siga siendo hoy
  const atMidnight = () => jest.setSystemTime(new Date(2026, 11, 18, 0, 30));

  it.each([
    ['un envío sin confirmar', network, 0, true],
    ['el 422 de clave ocupada', reused, 0, false],
    ['23 horas', network, 23, false],
  ])(
    'CA-RF06-165 tras %s, «Guardar» vuelve a preguntar y no envía nada hasta «Guardar igual»',
    async (_case, failure, hours, sameKey) => {
      await failedToday(failure());
      await dismissWindow();
      later(hours);

      await press(today);

      await screen.findByText(TODAY_TITLE);
      expect(posts(today)).toBe(1);
      await confirm();
      expect(posts(today)).toBe(2);
      expect(keyOf(today, 1) === keyOf(today, 0)).toBe(sameKey);
    },
  );

  it('CA-RF06-165 «Volver» en la pregunta no envía nada y conserva la clave y el aviso', async () => {
    await failedToday(network());
    await dismissWindow();
    await press(today);
    await screen.findByText(TODAY_TITLE);

    await fireEvent.press(theSheet().getByRole('button', { name: 'Volver' }));
    await settle();

    expect(posts(today)).toBe(1);
    expectNotice(today);
    await press(today);
    await confirm();
    expect(keyOf(today, 1)).toBe(keyOf(today, 0));
  });
});

// El cargo fijo no tiene panel en escritorio: su «otra lista» es la de la misma pantalla
describe('Cargo fijo en escritorio', () => {
  it('CA-RF06-159 (Cargo fijo) reabrir sin salir de la pantalla también conserva la clave', async () => {
    const app = await start(chargeForm);
    await chargeForm.fill();
    await failWith(chargeForm, network());
    await dismissWindow();
    await chargeForm.leave();
    await settle();

    await chargeForm.open();

    expectNotice(chargeForm);
    await chargeForm.fill();
    await press(chargeForm);
    expect(keyOf(chargeForm, 1)).toBe(keyOf(chargeForm, 0));
    await app.hide();
  });
});
