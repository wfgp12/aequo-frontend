import { fireEvent, screen } from 'expo-router/testing-library';
import { mockBackend, openApp, openMoreSheet, resetApp, route } from './helpers/navigation';

// El Inicio y sus accesos. Antes los accesos eran una lista provisional de botones en el Inicio; desde el paquete 3.3.4
// (criteria/03-navegacion.md) se llega a cada pantalla con la barra inferior y la hoja «Más». Se prueba con la app real
// en móvil (360 px): solo se simulan Firebase/Google, el almacenamiento y el backend.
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

describe('Home', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it('saluda al usuario con la sesión activa', async () => {
    await openApp('/');

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
  });

  it('ofrece el acceso al perfil', async () => {
    await openApp('/');
    await screen.findByText('Hola, Ana Prueba');

    await openMoreSheet();
    expect(screen.getByText('Ver perfil')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /Ver perfil/ }));

    expect(route.path()).toBe('/profile');
  });

  it('CA-RF20-01 ofrece "Reportes", junto a "Movimientos" y "Mi perfil", que lleva a /reports', async () => {
    await openApp('/');

    expect(await screen.findByRole('tab', { name: 'Movim.' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Más' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));

    expect(route.path()).toBe('/reports');
  });

  it('CA-RF21-F01 ofrece "Meta de ahorro", junto a "Movimientos", "Reportes" y "Mi perfil", que lleva a /savings-goal', async () => {
    await openApp('/');

    expect(await screen.findByRole('tab', { name: 'Movim.' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Reportes' })).toBeOnTheScreen();
    await openMoreSheet();
    expect(screen.getByRole('link', { name: /Ver perfil/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /^Meta de ahorro/ }));

    expect(route.path()).toBe('/savings-goal');
  });

  it('CA-RF24-F01 ofrece "Tarjetas", junto a "Movimientos", "Reportes", "Meta de ahorro" y "Mi perfil", que lleva a /cards', async () => {
    await openApp('/');

    expect(await screen.findByRole('tab', { name: 'Movim.' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Reportes' })).toBeOnTheScreen();
    await openMoreSheet();
    expect(screen.getByRole('link', { name: /^Meta de ahorro/ })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: /Ver perfil/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: /^Mis tarjetas/ }));

    expect(route.path()).toBe('/cards');
  });
});
