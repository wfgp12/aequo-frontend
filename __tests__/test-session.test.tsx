import { screen } from 'expo-router/testing-library';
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

// La sesión de prueba (criteria/12-ajustes-iphone.md, CA-RF49-02 a CA-RF49-06, issue #138): la que se abre con «Entrar con
// sesión de prueba» guarda `test: true`. Con ella no se ofrece cerrar sesión ni eliminar la cuenta; con una sesión
// normal todo sigue como estaba. Se prueba con la app real: solo se simulan Firebase/Google, el almacenamiento y `fetch`.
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
const NOTE = 'Tu nombre y foto vienen de tu cuenta de Google.';

/** `GET /users/me` responde el perfil; lo demás, el error de siempre (las pantallas de atrás no son lo que se mira). */
function backend() {
  mockBackend(fetchMock);
  const base = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (url: string, init?: unknown) => {
    if (GENERATION.test(String(url))) return reply(201, { items: [] });
    if (/\/users\/me$/.test(String(url))) return reply(200, user);
    return base(url, init);
  });
}

const signOutButtons = () => screen.queryAllByRole('button', { name: 'Cerrar sesión' });
const profile = (width: number, test: boolean) => openApp('/profile', { width, test });

beforeEach(() => {
  resetApp();
  jest.clearAllMocks();
  backend();
});

describe.each([
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
])('Sesión de prueba: Perfil en %s', (_name, width) => {
  it('CA-RF49-02 no ofrece «Cerrar sesión» ni «Eliminar mi cuenta» ni la nota de Google, y el inicio de sesión dice «Sesión de prueba»', async () => {
    await profile(width, true);

    // En escritorio el nombre también sale al pie de la barra lateral: el perfil cargado se reconoce por su correo
    expect(await screen.findByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.getAllByText('Ana Prueba').length).toBe(width === DESKTOP ? 2 : 1);
    expect(screen.getByText('Inicio de sesión')).toBeOnTheScreen();
    expect(screen.getByText('Sesión de prueba')).toBeOnTheScreen();
    expect(screen.queryByText('Google')).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(signOutButtons()).toHaveLength(0);
    expect(screen.queryByText('Cerrar sesión')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull();
    expect(screen.queryByText('Eliminar mi cuenta')).toBeNull();
  });

  it('CA-RF49-05 con una sesión normal el Perfil sigue igual: «Google», la nota, «Cerrar sesión» y «Eliminar mi cuenta»', async () => {
    await profile(width, false);

    expect(await screen.findByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.getByText('Google')).toBeOnTheScreen();
    expect(screen.queryByText('Sesión de prueba')).toBeNull();
    expect(screen.getByText(NOTE)).toBeOnTheScreen();
    // En escritorio hay dos: el del Perfil y el de la barra lateral; en móvil, solo el del Perfil
    expect(screen.getAllByRole('button', { name: 'Cerrar sesión' })).toHaveLength(
      width === DESKTOP ? 2 : 1,
    );
    expect(screen.getByRole('button', { name: 'Eliminar mi cuenta' })).toBeOnTheScreen();
  });
});

describe('Sesión de prueba: la hoja «Más» y la barra lateral', () => {
  it('CA-RF49-03 la hoja «Más» no ofrece «Cerrar sesión»; sus filas y «Cerrar» siguen', async () => {
    await openApp('/', { width: MOBILE, test: true });

    await openMoreSheet();

    expect(screen.queryByText('Cerrar sesión')).toBeNull();
    expect(signOutButtons()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: /Ver perfil/ })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: /^Mis tarjetas/ })).toBeOnTheScreen();
  });

  it('CA-RF49-04 la barra lateral no ofrece «Cerrar sesión»; el perfil y las secciones siguen', async () => {
    await openApp('/', { width: DESKTOP, test: true });

    expect(await screen.findByRole('link', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.queryByText('Cerrar sesión')).toBeNull();
    expect(signOutButtons()).toHaveLength(0);
    expect(screen.getByRole('link', { name: /Ver perfil/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Ingreso/ })).toBeOnTheScreen();
  });

  it('CA-RF49-05 con una sesión normal la hoja «Más» sigue ofreciendo «Cerrar sesión»', async () => {
    await openApp('/', { width: MOBILE });

    await openMoreSheet();

    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();
  });

  it('CA-RF49-05 con una sesión normal la barra lateral sigue ofreciendo «Cerrar sesión»', async () => {
    await openApp('/', { width: DESKTOP });

    expect(await screen.findByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();
  });
});
