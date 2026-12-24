import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import {
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  openPlusSheet,
  resetApp,
} from './helpers/navigation';
import { animations, openModals, settle, tapBackdrop } from './helpers/sheets';

// Tocar el fondo cierra las hojas «+» y «Más» (criteria/12-ajustes-iphone.md, CA-RF49-11 y CA-RF49-17, issue #138). La
// animación y el teclado se revisan a mano en el iPhone. Se prueba con la app real.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

const fetchMock = jest.fn();

beforeEach(() => {
  resetApp();
  jest.clearAllMocks();
  mockBackend(fetchMock);
});

describe('El fondo de las hojas de la barra', () => {
  it('CA-RF49-11 tocar el fondo de la hoja «+» la cierra sin registrar nada', async () => {
    await openApp('/', { width: MOBILE });
    await openPlusSheet();

    await tapBackdrop();

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Registrar ingreso' })).toBeNull(),
    );
    expect(openModals()).toHaveLength(0);
  });

  it('CA-RF49-11 tocar el fondo de la hoja «Más» la cierra sin navegar', async () => {
    await openApp('/', { width: MOBILE });
    await openMoreSheet();

    await tapBackdrop();

    await waitFor(() => expect(screen.queryByText('Planificación')).toBeNull());
    expect(openModals()).toHaveLength(0);
    expect(screen.getByRole('tab', { name: 'Inicio', selected: true })).toBeOnTheScreen();
  });

  it('CA-RF49-11 tocar dentro de la hoja no la cierra', async () => {
    await openApp('/', { width: MOBILE });
    await openMoreSheet();

    await fireEvent.press(screen.getByText('Planificación'));
    await settle();

    expect(screen.getByText('Planificación')).toBeOnTheScreen();
    expect(openModals()).toHaveLength(1);
  });

  it.each([
    ['«+»', openPlusSheet],
    ['«Más»', openMoreSheet],
  ])(
    'CA-RF49-17 la hoja %s entra con la animación «fade» (el fondo no se desliza)',
    async (_name, open) => {
      await openApp('/', { width: MOBILE });

      await open();

      expect(animations()).toEqual(['fade']);
    },
  );
});
