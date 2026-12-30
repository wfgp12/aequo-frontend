import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// La ruta de las compras de una tarjeta solo existe con sesión (criteria/19-compras-con-tarjeta.md, CA-RF33-02).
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
  // Funciones con nombre: la regla react/display-name no acepta componentes anónimos
  Stack.Protected = function Protected(props: { guard: boolean; children: React.ReactNode }) {
    return props.guard ? props.children : null;
  };
  Stack.Screen = function Screen({ name }: { name: string }) {
    return <Text>pantalla {name}</Text>;
  };
  return {
    ErrorBoundary: () => null,
    Stack,
    ...require('./helpers/layout-mocks').routerForLayout(),
  };
});

const SCREEN = 'pantalla cards/[id]/purchases';

describe('RootLayout: compras de una tarjeta', () => {
  it('CA-RF33-02 con sesión activa la lista de compras está disponible', async () => {
    mockStatus = 'active';
    await render(<RootLayout />);
    expect(screen.getByText(SCREEN)).toBeOnTheScreen();
  });

  it.each(['signed-out', 'loading'])(
    'CA-RF33-02 sin sesión activa (%s) la lista de compras no está disponible',
    async (status) => {
      mockStatus = status;
      await render(<RootLayout />);
      expect(screen.queryByText(SCREEN)).toBeNull();
    },
  );
});
