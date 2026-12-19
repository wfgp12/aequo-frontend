import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

let mockStatus = 'loading';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => require('./helpers/layout-mocks').safeAreaMock());
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf(mockStatus),
}));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  const Stack = ({ children }: { children: React.ReactNode }) => (
    <>
      <Text>pila</Text>
      {children}
    </>
  );
  Stack.Protected = ({ guard, children }: { guard: boolean; children: React.ReactNode }) =>
    guard ? children : null;
  Stack.Screen = ({ name }: { name: string }) => <Text>pantalla {name}</Text>;
  return {
    ErrorBoundary: () => null,
    Stack,
    ...require('./helpers/layout-mocks').routerForLayout(),
  };
});

describe('RootLayout', () => {
  it('muestra solo un indicador de carga mientras lee la sesión guardada', async () => {
    mockStatus = 'loading';
    await render(<RootLayout />);
    expect(screen.queryByText('pila')).toBeNull();
  });

  it('con sesión activa expone la vista principal y no el login', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText('pantalla index')).toBeOnTheScreen();
    expect(screen.queryByText('pantalla login')).toBeNull();
  });

  it('CA-RF20-02 con sesión activa la pantalla de reportes está disponible', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText('pantalla reports')).toBeOnTheScreen();
  });

  it('CA-RF20-02 sin sesión la pantalla de reportes no está disponible', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText('pantalla reports')).toBeNull();
  });

  it('CA-RF21-F02 con sesión activa la pantalla de la meta de ahorro está disponible', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText('pantalla savings-goal')).toBeOnTheScreen();
  });

  it('CA-RF21-F02 sin sesión la pantalla de la meta de ahorro no está disponible', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText('pantalla savings-goal')).toBeNull();
  });

  it('CA-RF24-F02 con sesión activa la lista de tarjetas y los cargos fijos de una tarjeta están disponibles', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText(/^pantalla cards(\/index)?$/)).toBeOnTheScreen();
    expect(screen.getByText('pantalla cards/[id]/charges')).toBeOnTheScreen();
  });

  it('CA-RF24-F02 sin sesión ni la lista de tarjetas ni los cargos fijos están disponibles', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText(/^pantalla cards/)).toBeNull();
  });

  it('CA-RF30-F02 con sesión activa el detalle de una tarjeta está disponible', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText(/^pantalla cards\/\[id\](\/index)?$/)).toBeOnTheScreen();
  });

  it('CA-RF30-F02 sin sesión el detalle de una tarjeta no está disponible', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText(/^pantalla cards\/\[id\](\/index)?$/)).toBeNull();
  });

  it('sin sesión expone el login y no la vista principal', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.getByText('pantalla login')).toBeOnTheScreen();
    expect(screen.queryByText('pantalla index')).toBeNull();
  });
});
