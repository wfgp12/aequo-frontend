import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// Las rutas de presupuesto solo existen con sesión (criteria/07-budgets.md, CA-RF42-F02).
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
  ['/budget', /^pantalla budget(\/index)?$/],
  ['/budget-limits', /^pantalla budget-limits$/],
];

describe('RootLayout: presupuesto', () => {
  it.each(ROUTES)(
    'CA-RF42-F02 %s está disponible con sesión y no sin ella',
    async (_route, screenName) => {
      mockStatus = 'active';
      const view = await render(<RootLayout />);
      expect(screen.getByText(screenName)).toBeOnTheScreen();
      await view.unmount();

      mockStatus = 'signed-out';
      await render(<RootLayout />);
      expect(screen.queryByText(screenName)).toBeNull();
      expect(screen.getByText('pantalla login')).toBeOnTheScreen();
    },
  );
});
