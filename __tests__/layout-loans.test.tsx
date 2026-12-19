import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// Las rutas de préstamos solo existen con sesión (criteria/06-prestamos.md, CA-RF34-F02).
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

const ROUTES: [string, RegExp][] = [
  ['/loans', /^pantalla loans(\/index)?$/],
  ['/loans/[id]', /^pantalla loans\/\[id\](\/index)?$/],
  ['/new-loan', /^pantalla new-loan$/],
];

describe('RootLayout: préstamos', () => {
  it.each(ROUTES)(
    'CA-RF34-F02 con sesión activa %s está disponible',
    async (_route, screenView) => {
      mockStatus = 'active';
      await render(<RootLayout />);
      expect(screen.getByText(screenView)).toBeOnTheScreen();
    },
  );

  it.each(ROUTES)('CA-RF34-F02 sin sesión %s no está disponible', async (_route, screenView) => {
    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText(screenView)).toBeNull();
    expect(screen.getByText('pantalla login')).toBeOnTheScreen();
  });
});
