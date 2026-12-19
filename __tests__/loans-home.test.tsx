import { fireEvent, screen } from 'expo-router/testing-library';
import {
  mockBackend,
  openApp,
  openMoreSheet,
  openPlusSheet,
  resetApp,
  route,
} from './helpers/navigation';

// El acceso a los préstamos desde el inicio (criteria/06-prestamos.md, CA-RF34-F01).
// Desde el paquete 3.3.4 (criteria/03-navegacion.md) el acceso es una fila de la hoja «Más» y no un botón del Inicio.
// Se prueba con la app real en móvil (360 px): solo se simulan Firebase/Google, el almacenamiento y el backend.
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

/** Los dos botones de registro siguen siendo dos, separados, en la hoja del «+». */
async function expectTwoRegisterButtons() {
  await openPlusSheet();
  expect(screen.getByRole('button', { name: 'Registrar ingreso' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Registrar egreso' })).toBeOnTheScreen();
  expect(screen.getAllByRole('button', { name: /^Registrar (ingreso|egreso)$/ })).toHaveLength(2);
  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
}

async function rowGoesTo(title: string, path: string) {
  await openApp('/');
  await screen.findByRole('tab', { name: 'Más' });
  await expectTwoRegisterButtons();

  await openMoreSheet();
  await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${title}`) }));

  expect(route.path()).toBe(path);
}

beforeEach(() => {
  resetApp();
  jest.clearAllMocks();
  mockBackend(fetchMock);
});

describe('Inicio: préstamos', () => {
  it('CA-RF34-F01 la fila "Mis préstamos" lleva a /loans y los dos botones de registro siguen igual', async () => {
    await rowGoesTo('Mis préstamos', '/loans');
  });
});
