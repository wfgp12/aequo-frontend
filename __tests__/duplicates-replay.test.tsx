import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { gestureBack, NETWORK, UUID } from './helpers/cards';
import {
  advanceForm,
  FORMS,
  LINK,
  loanForm,
  newObligationForm,
  payNowForm,
  press,
  ready,
  recurringForm,
  rows,
  settle,
  type Form,
} from './helpers/duplicates';
import * as recurring from './helpers/recurring';
import { SAVE_ANYWAY, TODAY_TITLE } from './helpers/recurring-texts';
import { CREATED, fakeBackend, HINT, REPLAYED, realWrites } from './helpers/replay';
import { router } from './helpers/router-mock';
import { openModals, tapBackdrop } from './helpers/sheets';
import { dismissWindow } from './helpers/feedback';

// La respuesta repetida en los ocho formularios (criteria/16-duplicados-formularios.md, CA-RF06-167 a 171 y 173, issue
// #148). La cabecera viaja en la respuesta de `fetch`.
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

afterEach(() => jest.useRealTimers());

/** Las hojas van en una ventana modal; préstamo y avance son pantallas enteras. */
const FULL_SCREEN = [loanForm, advanceForm];
const SHEETS = FORMS.filter((form) => !FULL_SCREEN.includes(form));

async function filled(form: Form) {
  const app = await ready(form);
  realWrites();
  const server = fakeBackend(CREATED[form.name]());
  return { app, server };
}

/** Guarda, el servidor repite lo que respondió la primera vez, y espera la vista. */
async function replay(form: Form) {
  const opened = await filled(form);
  opened.server.next('replayed');
  form.reload?.().forEach((mock) => mock.mockClear());
  await press(form);
  await screen.findByText(REPLAYED);
  return opened;
}

/** Solo lo del formulario: la hoja de encima, si la hay. */
const shown = () => (openModals().length ? within(openModals().at(-1)!) : screen);
const textOf = (node: any): string =>
  typeof node === 'string' ? node : (node?.children ?? []).map(textOf).join(' ');
const done = () => shown().getByRole('button', { name: 'Listo' });
const navigations = () =>
  [router.back, router.push, router.replace, router.navigate].flatMap((go) => go.mock.calls);
const toTransactions = () =>
  navigations().filter(([to]) => (typeof to === 'string' ? to : to?.pathname) === '/transactions')
    .length;
const twice = async (element: ReturnType<typeof done>) => {
  await act(async () => {
    await Promise.all([fireEvent.press(element), fireEvent.press(element)]);
  });
  await settle();
};
const noMark = () =>
  expect(screen.queryByTestId('success-check', { includeHiddenElements: true })).toBeNull();

function expectReplayView(form: Form) {
  const view = shown();
  expect(view.getByText(REPLAYED)).toBeOnTheScreen();
  expect(view.getByText(HINT)).toBeOnTheScreen();
  // Los dos textos se anuncian a los lectores de pantalla
  const announced = view.getAllByRole('alert').map(textOf).join(' ');
  expect(announced).toMatch(REPLAYED);
  expect(announced).toMatch(HINT);
  expect(done()).toBeEnabled();
  expect(screen.queryByText('¡Listo!')).toBeNull();
  noMark();
  expect(screen.queryByText(/Puede que ya se haya guardado/)).toBeNull();
  expect(view.queryByText(form.failed)).toBeNull();
  expect(view.queryByText(NETWORK)).toBeNull();
  expect(view.queryByText(form.saveText)).toBeNull();
  // Ni el valor ni ningún saldo
  expect(view.queryByText(/\$\s?\d/)).toBeNull();
  if (!form.review) expect(screen.queryByRole('link', { name: LINK })).toBeNull();
}

describe('La vista de «Ya se había guardado»', () => {
  it.each(rows())(
    'CA-RF06-167 (%s) al primer toque: dice que ya estaba, sin «¡Listo!», cifras ni «Guardar», y no envía más',
    async (_name, form) => {
      const { server } = await replay(form);

      expectReplayView(form);
      expect(server.posts()).toHaveLength(1);
    },
  );

  it.each(rows())(
    'CA-RF06-167 (%s) en el reintento de un envío perdido: quita el aviso y dice que ya estaba',
    async (_name, form) => {
      const { server } = await filled(form);
      server.next('lost', 'replayed');
      await press(form);
      await dismissWindow();
      await screen.findByText(/Puede que ya se haya guardado/);

      await press(form);

      await screen.findByText(REPLAYED);
      expectReplayView(form);
      expect(server.posts()).toHaveLength(2);
      expect(server.keyOf(1)).toBe(server.keyOf(0));
    },
  );
});

describe('El siguiente guardado', () => {
  it.each(rows())(
    'CA-RF06-168 (%s) es una acción nueva: otra clave, sin aviso y con la confirmación de siempre',
    async (_name, form) => {
      const { app, server } = await replay(form);
      await fireEvent.press(done());
      await settle();
      await app.hide();

      await app.reopen();

      expect(screen.queryByText(/Puede que ya se haya guardado/)).toBeNull();
      expect(screen.queryByText(REPLAYED)).toBeNull();
      await form.fill();
      await press(form);
      await form.done();
      expect(server.posts()).toHaveLength(2);
      expect(server.keyOf(1)).toMatch(UUID);
      expect(server.keyOf(1)).not.toBe(server.keyOf(0));
      expect(screen.queryByText(REPLAYED)).toBeNull();
    },
  );
});

describe('Salir de la vista actualiza lo de abajo', () => {
  type Exit = [string, () => Promise<unknown>];
  const listo: Exit = ['«Listo» con dos toques', () => twice(done())];
  // La «✕» de préstamo y avance se llama «Cerrar»; la de las hojas, «Volver»
  const cross = (name: string): Exit => [
    `«${name}»`,
    () => fireEvent.press(shown().getByRole('button', { name })),
  ];
  const outside: Exit = ['tocar fuera', () => tapBackdrop()];
  const back: Exit = ['atrás de Android o deslizar en iOS', () => gestureBack()];
  const review: Exit = ['«Ver Movimientos»', () => twice(screen.getByRole('link', { name: LINK }))];

  it.each(
    FORMS.flatMap((form) =>
      [
        listo,
        cross(SHEETS.includes(form) ? 'Volver' : 'Cerrar'),
        ...(SHEETS.includes(form) ? [outside, back] : []),
        ...(form.review ? [review] : []),
      ].map(([what, leave]) => [form.name, what, form, leave] as const),
    ),
  )(
    'CA-RF06-169 (%s) al salir por %s se cierra y vuelve a pedir',
    async (_n, what, form, leave) => {
      const { server } = await replay(form);

      await leave();
      await settle();

      if (SHEETS.includes(form)) await waitFor(() => expect(openModals()).toHaveLength(0));
      // Las pantallas enteras se cierran navegando: la de abajo pide sus datos al volver a verse
      else expect(navigations()).toHaveLength(1);
      await waitFor(() => form.reload?.().forEach((mock) => expect(mock).toHaveBeenCalled()));
      expect(toTransactions()).toBe(what === '«Ver Movimientos»' ? 1 : 0);
      expect(server.posts()).toHaveLength(1);
    },
  );

  const HEIGHT = /^((min-h|h|size)-(11|12|14|16)|(min-h|h)-\[44px\])$/;
  const WIDTH = /^((min-w|w|size)-(11|12|14|16)|(min-w|w)-\[44px\])$/;

  it.each(rows(FORMS.filter((form) => form.review)))(
    'CA-RF06-170 (%s) ofrece «Ver Movimientos» como enlace de 44 por 44 como mínimo',
    async (_name, form) => {
      const drawn: Record<string, any>[] = ((globalThis as any).drawn = []);
      await filled(form).then(async ({ server }) => {
        server.next('replayed');
        drawn.length = 0;
        await press(form);
      });
      await screen.findByText(REPLAYED);

      expect(screen.getByRole('link', { name: LINK })).toBeOnTheScreen();
      const classes = drawn
        .filter(
          (p) => p && (p.onPress || p.href || p.role === 'link' || p.accessibilityRole === 'link'),
        )
        .filter(
          (p) =>
            p.accessibilityLabel === LINK ||
            p.children === LINK ||
            p.children?.props?.children === LINK,
        )
        .flatMap((p) => String(p.className ?? '').split(/\s+/));
      expect(classes.filter((c) => HEIGHT.test(c))).not.toHaveLength(0);
      expect(classes.filter((c) => WIDTH.test(c))).not.toHaveLength(0);
    },
  );
});

describe('En escritorio, en el panel', () => {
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

  const panels: [string, Form, string | RegExp][] = [
    [
      'Gasto fijo nuevo',
      {
        ...newObligationForm,
        open: () => tap('+ Agregar gasto fijo'),
        fill: async () => {
          await write('Ej: Arriendo', 'Internet');
          await choose('Elegir categoría', 'Servicios');
          await write('$ 0,00', '8000000');
        },
        saveButton: button('Guardar'),
      },
      /^Energía, /,
    ],
    [
      'Pago de gasto fijo',
      {
        ...payNowForm,
        open: async () => {
          await tap(/^Energía, /);
          await fireEvent.press(await screen.findByText('Marcar como pagado'));
          await fireEvent.press(await screen.findByText('Registrar el pago ahora'));
        },
        fill: () => tap('Efectivo'),
        saveButton: button('Guardar pago'),
      },
      /^Agua, /,
    ],
    [
      'Recurrente',
      {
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
      },
      /^Salario, /,
    ],
  ];

  it.each(panels)(
    'CA-RF06-167 CA-RF06-169 (%s) el panel dice que ya estaba y cambiar de panel vuelve a pedir la lista',
    async (_name, form, other) => {
      const { server } = await replay(form);

      expect(screen.getByText(HINT)).toBeOnTheScreen();
      expect(screen.queryByText(form.saveText)).toBeNull();

      await tap(other);

      expect(screen.queryByText(REPLAYED)).toBeNull();
      await waitFor(() => form.reload!().forEach((mock) => expect(mock).toHaveBeenCalled()));
      expect(server.posts()).toHaveLength(1);
    },
  );
});

describe('Sin la cabecera, como siempre', () => {
  it.each(
    FORMS.flatMap((form) =>
      (['fresh', 'unreadable'] as const).map(
        (how) =>
          [
            form.name,
            how === 'fresh' ? 'sin la cabecera' : 'sin poder leer las cabeceras',
            form,
            how,
          ] as const,
      ),
    ),
  )(
    'CA-RF06-171 (%s) un reintento contestado %s se confirma como siempre',
    async (_name, _what, form, how) => {
      const { server } = await filled(form);
      server.next('lost', how);
      await press(form);
      await dismissWindow();
      await screen.findByText(/Puede que ya se haya guardado/);

      await press(form);

      await form.done();
      expect(screen.queryByText(REPLAYED)).toBeNull();
      expect(screen.queryByText(form.failed)).toBeNull();
      expect(server.posts()).toHaveLength(2);
    },
  );
});

describe('Ingreso recurrente repetido', () => {
  const withDay = (day: string): Form => ({
    ...recurringForm,
    fill: () => recurring.fill({ day }),
  });
  // Hoy es el 18 de diciembre: con día 18 pregunta antes de guardar
  const cases = [
    ['con «Guardar igual»', '18'],
    ['con otro día', '15'],
  ] as const;

  async function send(day: string, failGeneration = false) {
    const form = withDay(day);
    const { server } = await filled(form);
    if (failGeneration) server.failGeneration();
    server.next('replayed');
    await press(form);
    if (day === '18') {
      await screen.findByText(TODAY_TITLE);
      await fireEvent.press(screen.getByText(SAVE_ANYWAY));
      await settle();
    }
    await screen.findByText(REPLAYED);
    return { server, form };
  }

  it.each(cases)('CA-RF06-173 %s pide generar el mes y dice que ya estaba', async (_case, day) => {
    const { server } = await send(day);

    await waitFor(() => expect(server.generations()).toBeGreaterThan(0));
    expect(server.posts()).toHaveLength(1);
  });

  it.each(cases)(
    'CA-RF06-173 %s, si generar falla no hay error y el texto es el mismo',
    async (_case, day) => {
      const { server, form } = await send(day, true);

      await waitFor(() => expect(server.generations()).toBeGreaterThan(0));
      await settle();
      expectReplayView(form);
    },
  );
});
