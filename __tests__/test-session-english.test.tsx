import { fireEvent, screen } from 'expo-router/testing-library';
import {
  DESKTOP,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  reply,
  resetApp,
  user,
} from './helpers/navigation';
import { GENERATION } from './helpers/generation-fetch';

// La sesión de prueba con el dispositivo en inglés (criteria/12-ajustes-iphone.md, CA-RF49-06, issue #138).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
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
  const base = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url: string, init?: unknown) => {
    if (GENERATION.test(String(url))) return reply(201, { items: [] });
    if (/\/users\/me$/.test(String(url))) return reply(200, user);
    return base(url, init);
  });
});

describe.each([
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
])('Sesión de prueba en inglés: Perfil en %s', (_name, width) => {
  it('CA-RF49-06 el inicio de sesión dice «Test session» y no hay «Sign out», «Delete my account» ni la nota de Google', async () => {
    await openApp('/profile', { width, test: true });

    // En escritorio el nombre también sale al pie de la barra lateral: el perfil cargado se reconoce por su correo
    expect(await screen.findByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.getAllByText('Ana Prueba').length).toBe(width === DESKTOP ? 2 : 1);
    expect(screen.getByText('Sign-in')).toBeOnTheScreen();
    expect(screen.getByText('Test session')).toBeOnTheScreen();
    expect(screen.queryByText('Sesión de prueba')).toBeNull();
    expect(screen.queryByText('Google')).toBeNull();
    expect(screen.queryByText('Your name and photo come from your Google account.')).toBeNull();
    expect(screen.queryByText('Sign out')).toBeNull();
    expect(screen.queryByText('Delete my account')).toBeNull();
  });
});

it('CA-RF49-06 la hoja «Más» en inglés no ofrece «Sign out» con la sesión de prueba', async () => {
  await openApp('/', { width: MOBILE, test: true });

  await fireEvent.press(await screen.findByRole('tab', { name: 'More' }));
  await screen.findByText('Planning');

  expect(screen.queryByText('Sign out')).toBeNull();
});
