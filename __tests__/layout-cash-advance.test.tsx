import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// La ruta del avance en efectivo solo existe con sesión (criteria/05-compra-con-tarjeta.md, CA-RF28-F02).
// Mismo armado que layout.test.tsx.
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

describe('RootLayout: avance en efectivo', () => {
  it('CA-RF28-F02 con sesión activa la pantalla del avance en efectivo está disponible', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText('pantalla cash-advance')).toBeOnTheScreen();
  });

  it('CA-RF28-F02 sin sesión la pantalla del avance en efectivo no está disponible', async () => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText('pantalla cash-advance')).toBeNull();
    expect(screen.getByText('pantalla login')).toBeOnTheScreen();
  });

  it('CA-RF28-F02 mientras se lee la sesión guardada tampoco se arma la pantalla del avance', async () => {
    mockStatus = 'loading';
    await render(<RootLayout />);
    expect(screen.queryByText('pantalla cash-advance')).toBeNull();
  });
});
