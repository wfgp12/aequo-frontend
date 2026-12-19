import RootLayout from '@/app/_layout';
import { render, screen } from '@testing-library/react-native';

// Las rutas de ingresos recurrentes y de seguridad social solo existen con sesión
// (criteria/07-income-contributions.md, CA-RF44-F09 y CA-RF45-F02). Mismo armado que layout-budget.test.tsx.
let mockStatus = 'loading';

jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => require('./helpers/layout-mocks').safeAreaMock());
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf(mockStatus),
}));
// La generación de ingresos recurrentes es de otro criterio: aquí no debe hacer nada que se vea
jest.mock('@/lib/api/recurring-incomes', () => ({
  generateRecurringIncomes: jest.fn().mockResolvedValue([]),
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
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

const ROUTES: [string, string, RegExp][] = [
  ['CA-RF44-F09', '/recurring-incomes', /^pantalla recurring-incomes(\/index)?$/],
  ['CA-RF45-F02', '/contributions', /^pantalla contributions(\/index)?$/],
];

describe('RootLayout: ingresos recurrentes y seguridad social', () => {
  it.each(ROUTES)('%s %s está disponible con sesión y no sin ella', async (_id, _route, name) => {
    mockStatus = 'active';
    const view = await render(<RootLayout />);
    expect(screen.getByText(name)).toBeOnTheScreen();
    await view.unmount();

    mockStatus = 'signed-out';
    await render(<RootLayout />);
    expect(screen.queryByText(name)).toBeNull();
    expect(screen.getByText('pantalla login')).toBeOnTheScreen();
  });
});
