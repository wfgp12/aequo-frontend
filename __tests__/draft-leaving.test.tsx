import { createTransaction } from '@/lib/api/transactions';
import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { BackHandler, Platform } from 'react-native';
import { writeValue } from './helpers/card-purchase';
import { device, disk, releaseWrites, resetDevice } from './helpers/device-storage';
import {
  inDialog,
  press,
  RECOVERED,
  RESTART,
  settle,
  toMobileSummary,
  WARNING,
} from './helpers/draft';
import {
  DESKTOP,
  goToProfile,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  reply,
  resetApp,
  route,
  user,
} from './helpers/navigation';
import { amountField, fillIn, noteField, serve } from './helpers/register-desktop';
import { openModals } from './helpers/sheets';
import { keys, expectAmount } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// Salir, cancelar y la sesión con el borrador (criteria/14-borrador-registro.md, CA-RF06-74, 80 a 82, 89 a 91 y 93 a
// 95, issue #145). App real: rutas, sesión y navegación; los Adapters del registro y `fetch` están simulados.
jest.mock('@/global.css', () => ({}));
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn() } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));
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

const CANCEL_TITLE = '¿Seguro que quieres cancelar?';
const create = jest.mocked(createTransaction);
const fetchMock = jest.fn();
const EXPENSE = '/new-transaction?type=EXPENSE';

const go = async (path: string) => {
  await act(async () => router.push(path as never));
  await settle();
};
const toRegister = async (path = EXPENSE) => {
  await go(path);
  await screen.findByLabelText('Monto en pesos');
  await settle();
};
const write = async (digits = '45000') => {
  await fireEvent.changeText(amountField(), keys(digits));
  await settle();
};
const expectEmpty = () => {
  expect(amountField().props.value).toBe('');
  expect(screen.queryByText(RECOVERED)).toBeNull();
};
const expectRecovered = (value = '$ 45.000') => {
  expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
  // Móvil abre donde faltaba: el monto se ve en el campo o en el resumen
  const field = screen.queryByLabelText('Monto en pesos');
  if (field) expectAmount(field, `${value},00`);
  else expect(screen.getByText(value)).toBeOnTheScreen();
};
async function desktopForm() {
  await openApp('/', { width: DESKTOP });
  await toRegister();
  await screen.findByRole('button', { name: 'Alimentación' });
}
async function pressAndroidBack() {
  const modal = openModals().at(-1);
  if (modal) await fireEvent(modal, 'requestClose');
  else await act(async () => (BackHandler as unknown as { pressBack: () => void }).pressBack());
  await settle();
}
/** Las fichas de tipo del formulario (el inicio, montado debajo, también tiene botones con esos nombres). */
async function chooseType(name: string) {
  await fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);
  await settle();
}
async function logIn() {
  await press('Continuar con Google');
  await screen.findByText(/Hola, /);
}
/** Deja un borrador de egreso sin cancelar: se escribe y la app se cierra. */
async function interrupted(type = 'EXPENSE', width = MOBILE) {
  const app = await openApp(`/new-transaction?type=${type}`, { width });
  await screen.findByLabelText('Monto en pesos');
  await settle();
  await write();
  await app.unmount();
  await settle();
}

beforeEach(() => {
  resetApp();
  resetDevice();
  serve();
  mockBackend(fetchMock, { login: user });
  jest.mocked(signInWithGoogle).mockReset().mockResolvedValue('id-token');
});
afterEach(() => jest.restoreAllMocks());

describe('Cancelar pide confirmación y borra', () => {
  it.each([
    ['«✕»', MOBILE, () => press('Cerrar')],
    ['atrás de Android', MOBILE, pressAndroidBack],
    ['«Cancelar»', DESKTOP, () => press('Cancelar')],
  ])(
    'CA-RF06-80 con %s, «Sí, cancelar» borra el borrador, la clave y el aviso',
    async (_c, width, cancel) => {
      jest.replaceProperty(Platform, 'OS', 'android');
      create.mockRejectedValueOnce(new (jest.requireActual('@/lib/api/client').NetworkError)());
      await openApp('/', { width });
      await toRegister();
      if (width === DESKTOP) {
        await screen.findByRole('button', { name: 'Alimentación' });
        await fillIn();
      } else await toMobileSummary();
      await press('Guardar');
      await dismissWindow();

      await cancel();
      expect(screen.getByText(CANCEL_TITLE)).toBeOnTheScreen();
      expect(screen.getByText('Se borrará lo que habías escrito.')).toBeOnTheScreen();
      await press('Sí, cancelar');

      expect(route.path()).toBe('/');
      await toRegister();
      expectEmpty();
      expect(screen.queryByText(WARNING)).toBeNull();
      if (width === DESKTOP) {
        await screen.findByRole('button', { name: 'Alimentación' });
        await fillIn();
      } else await toMobileSummary();
      await press('Guardar');
      expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
    },
  );

  it('CA-RF06-80 con un borrador recuperado, «Seguir registrando» lo conserva también tras recargar', async () => {
    await interrupted();
    const app = await openApp(EXPENSE);
    await screen.findByLabelText('Monto en pesos');
    await settle();

    await press('Cerrar');
    await press('Seguir registrando');
    await app.unmount();
    await settle();
    await openApp(EXPENSE);
    await settle();

    expectRecovered();
  });

  it.each([
    ['«✕»', MOBILE, 'Cerrar'],
    ['«Cancelar»', DESKTOP, 'Cancelar'],
  ])('CA-RF06-80 con %s, «Sí, cancelar» borra un borrador recuperado', async (_c, width, name) => {
    await interrupted('EXPENSE', width);
    await openApp('/', { width });
    await toRegister();
    expectRecovered();

    await press(name);
    await press('Sí, cancelar');
    await toRegister();

    expectEmpty();
  });

  it.each([
    ['EXPENSE', 'INCOME'],
    ['INCOME', 'EXPENSE'],
  ])('CA-RF06-74 cancelar el borrador %s conserva el %s', async (cancelled, kept) => {
    await interrupted(cancelled);
    await interrupted(kept);
    await openApp('/');
    await toRegister(`/new-transaction?type=${kept}`);
    expectRecovered();
    await act(async () => router.back());
    await settle();
    await toRegister(`/new-transaction?type=${cancelled}`);
    expectRecovered();

    await press('Cerrar');
    await press('Sí, cancelar');

    await toRegister(`/new-transaction?type=${cancelled}`);
    expectEmpty();
    await act(async () => router.back());
    await settle();
    await toRegister(`/new-transaction?type=${kept}`);
    expectRecovered();
  });

  it('CA-RF06-81 sin datos, dos toques en «✕» retroceden una sola pantalla', async () => {
    await openApp('/');
    await go('/transactions');
    await toRegister();
    const close = screen.getByRole('button', { name: 'Cerrar' });

    await act(async () => {
      await Promise.all([fireEvent.press(close), fireEvent.press(close)]);
    });

    expect(route.path()).toBe('/transactions');
  });

  it('CA-RF06-90 una escritura pendiente no revive el borrador cancelado', async () => {
    await desktopForm();
    await write();
    expect(disk.size).toBeGreaterThan(0);
    device.holdWrites = true;
    await fireEvent.changeText(noteField(), 'almuerzo');

    await press('Cancelar');
    await press('Sí, cancelar');
    await releaseWrites();
    await toRegister();

    expectEmpty();
  });
});

describe('Lo que no es cancelar conserva', () => {
  it.each([
    [
      'otra sección de la barra lateral',
      () => fireEvent.press(screen.getByRole('link', { name: 'Movimientos' })),
    ],
    [
      'el atrás del navegador',
      async () => {
        jest.replaceProperty(Platform, 'OS', 'web');
        await act(async () => router.back());
      },
    ],
  ])('CA-RF06-82 %s no pregunta y conserva lo escrito', async (_c, leave) => {
    await desktopForm();
    await write();

    await leave();
    await settle();

    expect(screen.queryByText(CANCEL_TITLE)).toBeNull();
    expect(route.path()).not.toBe('/new-transaction');
    await toRegister();
    expectRecovered();
  });

  it('CA-RF06-82 en iOS el registro no se puede cerrar deslizando', async () => {
    await openApp('/');
    await toRegister();

    expect(
      screen.container.queryAll((node) => node.props.gestureEnabled === false).length,
    ).toBeGreaterThan(0);
  });

  it('CA-RF06-74 cambiar entre ingreso y egreso no pregunta ni borra', async () => {
    await desktopForm();
    await write();

    await chooseType('+ Ingreso');
    await screen.findByRole('button', { name: 'Salario' });
    expectEmpty();
    await chooseType('− Egreso');
    await screen.findByRole('button', { name: 'Alimentación' });
    await settle();

    expect(screen.queryByText(CANCEL_TITLE)).toBeNull();
    expectRecovered();
  });
});

describe('Salir con un envío en camino', () => {
  function pendingSave() {
    let finish!: { ok: () => void; fail: () => void };
    create.mockReturnValueOnce(
      new Promise((resolve, reject) => {
        finish = {
          ok: () => resolve({} as never),
          fail: () => reject(new (jest.requireActual('@/lib/api/client').NetworkError)()),
        };
      }),
    );
    return () => finish;
  }

  it.each([
    ['con éxito se borra', 'ok' as const],
    ['con error se conserva', 'fail' as const],
  ])('CA-RF06-89 si la respuesta llega cuando ya salí, %s', async (_c, result) => {
    const finish = pendingSave();
    await openApp('/');
    await toRegister();
    await toMobileSummary();
    await press('Guardar');
    expect(disk.size).toBeGreaterThan(0);
    // Mientras guarda «✕» no sale (CA-RF06-118): se sale por navegación
    await act(async () => router.back());
    await settle();

    await act(async () => finish()[result]());
    await settle();
    await go(EXPENSE);

    if (result === 'ok') {
      await screen.findByLabelText('Monto en pesos');
      expectEmpty();
    } else expectRecovered();
  });

  it('CA-RF06-91 el éxito tardío no borra el borrador que empecé después', async () => {
    const finish = pendingSave();
    await desktopForm();
    await fillIn();
    await press('Guardar');
    await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
    await settle();
    await toRegister();
    await write('99900');

    await act(async () => finish().ok());
    await settle();
    await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
    await settle();
    await toRegister();

    expectRecovered('$ 99.900');
  });

  const cancel = async () => {
    await press('Cancelar');
    await press('Sí, cancelar');
    await toRegister();
  };
  const restart = async () => {
    await press(RESTART);
    await fireEvent.press(inDialog(RESTART));
    await settle();
  };

  it.each([
    ['cancelar', 'éxito', cancel, 'ok' as const],
    ['cancelar', 'error', cancel, 'fail' as const],
    ['«Empezar de nuevo»', 'éxito', restart, 'ok' as const],
    ['«Empezar de nuevo»', 'error', restart, 'fail' as const],
  ])(
    'CA-RF06-91 tras %s y escribir lo mismo, un %s tardío no toca el borrador nuevo',
    async (_c, _r, discard, result) => {
      const finish = pendingSave();
      await desktopForm();
      await fillIn();
      await press('Guardar');
      await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
      await settle();
      await toRegister();
      await discard();
      expectEmpty();
      await screen.findByRole('button', { name: 'Alimentación' });
      await fillIn();
      await settle();

      await act(async () => finish()[result]());
      await settle();
      await fireEvent.press(screen.getByRole('link', { name: 'Movimientos' }));
      await settle();
      await toRegister();

      expectRecovered();
      expect(screen.queryByText(WARNING)).toBeNull();
      await press('Guardar');
      expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
    },
  );
});

describe('Mientras se guarda no se puede cerrar', () => {
  async function savingOnSummary() {
    jest.replaceProperty(Platform, 'OS', 'android');
    let fail!: () => void;
    create.mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = () => reject(new (jest.requireActual('@/lib/api/client').NetworkError)());
      }),
    );
    await openApp('/');
    await toRegister();
    await toMobileSummary();
    await press('Guardar');
    return () => fail();
  }

  it.each([
    [
      '«✕»',
      async () => {
        // Si ya salió no hay «✕» que tocar: la prueba falla abajo, en la ruta
        const close = screen.queryByRole('button', { name: 'Cerrar' });
        if (close) await fireEvent.press(close);
        await settle();
      },
    ],
    ['el atrás de Android', pressAndroidBack],
  ])('CA-RF06-118 %s no sale ni pregunta, ni una vez ni dos', async (_c, leave) => {
    await savingOnSummary();

    await leave();
    await leave();

    expect(route.path()).toBe('/new-transaction');
    expect(screen.queryByText(CANCEL_TITLE)).toBeNull();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
  });

  it('CA-RF06-118 «✕» se ve deshabilitado y vuelve a preguntar cuando llega el error', async () => {
    const fail = await savingOnSummary();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled();

    await act(async () => fail());
    await settle();
    await dismissWindow();

    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeEnabled();
    await press('Cerrar');
    expect(screen.getByText(CANCEL_TITLE)).toBeOnTheScreen();
  });
});

describe('La sesión y el borrador', () => {
  it.each([
    ['la hoja «Más»', MOBILE, openMoreSheet],
    ['la barra lateral', DESKTOP, async () => {}],
    ['el Perfil', MOBILE, goToProfile],
  ])('CA-RF06-93 «Cerrar sesión» desde %s borra los dos borradores', async (_c, width, reach) => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: unknown) =>
      /\/users\/me$/.test(url) ? reply(200, user) : base(url, init),
    );
    await interrupted('EXPENSE', width);
    await interrupted('INCOME', width);
    await openApp('/', { width });
    await screen.findByText(/Hola, /);
    expect(disk.size).toBeGreaterThan(0);
    await reach();

    await press('Cerrar sesión');
    await logIn();

    for (const type of ['EXPENSE', 'INCOME']) {
      await toRegister(`/new-transaction?type=${type}`);
      expectEmpty();
      await act(async () => router.back());
    }
  });

  it('CA-RF06-90 una escritura pendiente no revive el borrador tras cerrar sesión', async () => {
    await desktopForm();
    await write();
    expect(disk.size).toBeGreaterThan(0);
    device.holdWrites = true;
    await fireEvent.changeText(noteField(), 'almuerzo');

    await press('Cerrar sesión');
    await releaseWrites();
    await logIn();
    await toRegister();

    expectEmpty();
  });

  it.each([
    ['se confirma, se borran', 204],
    ['falla, se conservan', 500],
  ])('CA-RF06-94 si eliminar la cuenta %s', async (_c, status) => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: { method: string }) => {
      if (!/\/users\/me$/.test(url)) return base(url, init);
      return init.method === 'DELETE' ? reply(status, {}) : reply(200, user);
    });
    await interrupted();
    expect(disk.size).toBeGreaterThan(0);
    await openApp('/');
    await goToProfile();
    await press('Eliminar mi cuenta');
    await fireEvent.changeText(screen.getByLabelText(/ELIMINAR/), 'ELIMINAR');

    await press('Eliminar cuenta');

    if (status === 204) {
      await logIn();
      await toRegister();
      expectEmpty();
    } else {
      await go(EXPENSE);
      expectRecovered();
    }
  });

  it('CA-RF06-95 si la sesión vence por tiempo, al volver a entrar está', async () => {
    await openApp(EXPENSE, { validForMs: 60_000 });
    await screen.findByLabelText('Monto en pesos');
    await settle();
    await write();

    await act(async () => {
      jest.advanceTimersByTime(61_000);
    });
    await logIn();
    await go(EXPENSE);

    expectRecovered();
  });

  it('CA-RF06-95 si el servidor responde 401 al guardar, al volver a entrar está', async () => {
    create.mockImplementation(jest.requireActual('@/lib/api/transactions').createTransaction);
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string, init: { method: string }) =>
      init.method === 'POST' && url.endsWith('/transactions')
        ? reply(401, { statusCode: 401, message: 'no autorizado' })
        : base(url, init),
    );
    await openApp('/');
    await toRegister();
    await writeValue('45000');
    await press('Alimentación');
    await press('Tarjeta débito');
    await press('Hoy');

    await press('Guardar');
    await logIn();
    await go(EXPENSE);

    expectRecovered();
    expect(screen.queryByRole('button', { name: RESTART })).toBeOnTheScreen();
  });
});
