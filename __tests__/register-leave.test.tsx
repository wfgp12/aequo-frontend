import NewTransaction from '@/app/new-transaction';
import { createTransaction } from '@/lib/api/transactions';
import { NetworkError } from '@/lib/api/client';
import { Stack, router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { BackHandler, Platform, Text } from 'react-native';
import {
  amountField,
  chip,
  DESKTOP,
  MOBILE,
  noteField,
  serve,
  setWidth,
  writeAmount,
} from './helpers/register-desktop';
import { openModals } from './helpers/sheets';
import { expectAmount } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// Cancelar el registro (criteria/13-mejoras-registro.md, CA-RF06-26 a 38 y 65, con los textos de #145). Se usa el router real para que
// «salir» sea salir de verdad; el backend se simula en el borde de los adaptadores.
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

const TITLE = '¿Seguro que quieres cancelar?';
const routes = {
  _layout: () => <Stack screenOptions={{ headerShown: false }} />,
  index: () => <Text>Inicio de prueba</Text>,
  previous: () => <Text>Pantalla anterior</Text>,
  'new-transaction': NewTransaction,
};

let app: Awaited<ReturnType<typeof renderRouter>>;

/** Abre el registro de un egreso encima de «Pantalla anterior», que va encima del inicio. */
async function open(width = MOBILE) {
  setWidth(width);
  app = await renderRouter(routes, { initialUrl: '/' });
  await act(async () => router.push('/previous' as never));
  await act(async () => router.push('/new-transaction?type=EXPENSE' as never));
  await screen.findByLabelText('Monto en pesos');
  if (width === DESKTOP) await screen.findByRole('button', { name: 'Alimentación' });
}

/** Atrás de Android: con un `Modal` abierto React Native le avisa a él; si no, a quien escucha `BackHandler`. */
async function pressBack() {
  const modal = openModals().at(-1);
  if (modal) return fireEvent(modal, 'requestClose');
  await act(async () => (BackHandler as unknown as { pressBack: () => void }).pressBack());
}
const close = () => fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
const button = (name: string) => screen.getByRole('button', { name });
const twice = (name: string) =>
  act(async () => {
    const target = button(name);
    await Promise.all([fireEvent.press(target), fireEvent.press(target)]);
  });

const expectDialog = () => {
  expect(screen.getByText(TITLE)).toBeOnTheScreen();
  expect(app.getPathname()).toBe('/new-transaction');
};
const expectLeft = () => {
  expect(screen.queryByText(TITLE)).toBeNull();
  expect(app.getPathname()).toBe('/previous');
};

async function toCategory() {
  await writeAmount('45000');
  await fireEvent.press(screen.getByText('Siguiente'));
  await screen.findByRole('button', { name: 'Alimentación' });
}

async function toSummary() {
  await toCategory();
  await fireEvent.press(button('Alimentación'));
  await fireEvent.press(button('Tarjeta débito'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Hoy' }));
  await screen.findByText('Resumen');
}

beforeEach(() => serve());
afterEach(() => jest.restoreAllMocks());

describe('Salir del registro en móvil', () => {
  it.each([
    ['sin monto', ''],
    ['con el monto en 0', '0'],
  ])('CA-RF06-26 %s, «✕» sale directo', async (_case, amount) => {
    await open();
    await writeAmount(amount);

    await close();

    expectLeft();
  });

  it('CA-RF06-27 con un monto escrito, «✕» pregunta antes de salir', async () => {
    await open();
    await writeAmount('45000');

    await close();

    expectDialog();
    expect(screen.getByText('Se borrará lo que habías escrito.')).toBeOnTheScreen();
    expect(button('Seguir registrando')).toBeOnTheScreen();
    expect(button('Sí, cancelar')).toBeOnTheScreen();
  });

  it('CA-RF06-28 «Seguir registrando» me deja en el mismo paso con lo escrito', async () => {
    await open();
    await toSummary();
    await fireEvent.changeText(noteField(), 'almuerzo');
    await close();

    await fireEvent.press(button('Seguir registrando'));

    expect(screen.queryByText(TITLE)).toBeNull();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(noteField().props.value).toBe('almuerzo');
    expect(app.getPathname()).toBe('/new-transaction');
  });

  it('CA-RF06-29 «Sí, cancelar» vuelve a la pantalla anterior sin enviar nada', async () => {
    await open();
    await writeAmount('45000');
    await close();

    await fireEvent.press(button('Sí, cancelar'));

    expectLeft();
    expect(createTransaction).not.toHaveBeenCalled();
  });

  it('CA-RF06-30 tocar fuera del diálogo es seguir registrando', async () => {
    await open();
    await writeAmount('45000');
    await close();

    await fireEvent.press(screen.getByTestId('dialog-backdrop', { includeHiddenElements: true }));

    expect(screen.queryByText(TITLE)).toBeNull();
    expectAmount(amountField(), '$ 45.000,00');
    expect(app.getPathname()).toBe('/new-transaction');
  });

  it('CA-RF06-31 con una categoría elegida pregunta aunque haya borrado el monto', async () => {
    await open();
    await toCategory();
    await fireEvent.press(button('Alimentación'));
    await fireEvent.press(screen.getByText('Atrás'));
    await screen.findByRole('button', { name: 'Alimentación' });
    await fireEvent.press(screen.getByText('Atrás'));
    await writeAmount('');

    await close();

    expectDialog();
  });

  it('CA-RF06-32 el botón atrás de Android pregunta si hay datos sin guardar', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open();
    await toCategory();

    await pressBack();

    expectDialog();
  });

  it('CA-RF06-65 atrás de Android con el diálogo abierto lo cierra y sigue registrando', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open();
    await writeAmount('45000');
    await pressBack();
    expectDialog();

    await pressBack();

    expect(screen.queryByText(TITLE)).toBeNull();
    expectAmount(amountField(), '$ 45.000,00');
    expect(app.getPathname()).toBe('/new-transaction');
  });

  it('CA-RF06-33 el botón atrás de Android sale directo si no hay nada escrito', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open();

    await pressBack();

    expectLeft();
  });

  it.each([
    ['«Listo»', () => fireEvent.press(button('Listo'))],
    ['atrás de Android', pressBack],
  ])('CA-RF06-34 después de guardar, %s sale sin preguntar', async (_case, leave) => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await open();
    await toSummary();
    await fireEvent.press(button('Guardar'));
    await screen.findByText('¡Listo!');

    await leave();

    expectLeft();
  });

  it('CA-RF06-35 dos toques en «✕» abren un solo diálogo y dos en «Sí, cancelar» vuelven una sola pantalla', async () => {
    await open();
    await writeAmount('45000');

    await twice('Cerrar');
    expect(screen.getAllByText(TITLE)).toHaveLength(1);

    await twice('Sí, cancelar');
    expectLeft();
  });

  it('CA-RF06-36 si guardar falló, «✕» sigue preguntando', async () => {
    jest.mocked(createTransaction).mockRejectedValue(new NetworkError());
    await open();
    await toSummary();
    await fireEvent.press(button('Guardar'));
    await screen.findByRole('alert');
    await dismissWindow();

    await close();

    expectDialog();
  });
});

describe('Salir del formulario en escritorio', () => {
  it('CA-RF06-37 sin nada escrito, «Cancelar» sale directo', async () => {
    await open(DESKTOP);

    await fireEvent.press(button('Cancelar'));

    expectLeft();
  });

  it.each([
    ['un monto', () => writeAmount('45000')],
    ['una categoría', () => fireEvent.press(chip('Alimentación'))],
    ['otra fecha', () => fireEvent.press(chip('Ayer'))],
    ['una nota', () => fireEvent.changeText(noteField(), 'almuerzo')],
  ])(
    'CA-RF06-38 con %s, «Cancelar» pregunta; seguir lo conserva y confirmar no envía nada',
    async (_case, fill) => {
      await open(DESKTOP);
      await fill();

      await fireEvent.press(button('Cancelar'));
      expectDialog();
      await fireEvent.press(button('Seguir registrando'));
      expect(screen.queryByText(TITLE)).toBeNull();
      expect(app.getPathname()).toBe('/new-transaction');

      await fireEvent.press(button('Cancelar'));
      await fireEvent.press(button('Sí, cancelar'));
      expectLeft();
      expect(createTransaction).not.toHaveBeenCalled();
    },
  );
});
