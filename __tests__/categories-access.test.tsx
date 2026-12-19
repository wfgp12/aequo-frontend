import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// Llegar a "Mis categorías": la ruta protegida (criteria/02-categorias-gestion.md, CA-RF11-F02). Mismo armado que
// layout.test.tsx. El acceso desde el Inicio (CA-RF11-F01) está ahora en categories-home.test.tsx, con la app real.
let mockStatus = 'active';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => require('./helpers/layout-mocks').safeAreaMock());
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf(mockStatus),
}));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  function Stack({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
  }
  Stack.Protected = function Protected(p: { guard: boolean; children: React.ReactNode }) {
    return p.guard ? p.children : null;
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

beforeEach(() => {
  mockStatus = 'active';
});

describe('Llegar a "Mis categorías"', () => {
  it('CA-RF11-F02 con sesión activa la pantalla de categorías está disponible', async () => {
    await render(<RootLayout />);

    expect(screen.getByText(/^pantalla categories(\/index)?$/)).toBeOnTheScreen();
  });

  it('CA-RF11-F02 sin sesión la pantalla de categorías no está disponible', async () => {
    mockStatus = 'signed-out';

    await render(<RootLayout />);

    expect(screen.queryByText(/^pantalla categories/)).toBeNull();
    expect(screen.getByText('pantalla login')).toBeOnTheScreen();
  });
});
