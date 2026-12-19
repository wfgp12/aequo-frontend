import { fireEvent, screen } from 'expo-router/testing-library';
import { mockBackend, openApp, openMoreSheet, resetApp, route } from './helpers/navigation';

// Llegar a "Mis categorías" desde el inicio (criteria/02-categorias-gestion.md, CA-RF11-F01).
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

async function rowGoesTo(title: string, path: string) {
  await openApp('/');
  await screen.findByRole('tab', { name: 'Más' });

  await openMoreSheet();
  await fireEvent.press(screen.getByRole('link', { name: new RegExp(`^${title}`) }));

  expect(route.path()).toBe(path);
}

beforeEach(() => {
  resetApp();
  jest.clearAllMocks();
  mockBackend(fetchMock);
});

describe('Llegar a "Mis categorías"', () => {
  it('CA-RF11-F01 la fila "Mis categorías" de la hoja «Más» lleva a /categories', async () => {
    await rowGoesTo('Mis categorías', '/categories');
  });
});
