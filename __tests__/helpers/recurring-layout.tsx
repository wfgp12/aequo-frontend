import { cloneElement, type ReactElement, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { expoRouterMock, router } from './router-mock';

// `expo-router` simulado para probar la generación de ingresos recurrentes desde `RootLayout`
// (criteria/07-income-contributions.md): como el de las pantallas de presupuesto, y además la pila pinta las
// pantallas reales que se le pidan, para ver cómo reaccionan a lo que pasa en el layout. No son pruebas.
//   jest.mock('expo-router', () => require('./helpers/recurring-layout').layoutWith('transactions'));

// La barra inferior lee los márgenes seguros: estas pruebas los simulan igual que las del layout
//   jest.mock('react-native-safe-area-context', () => require('./helpers/recurring-layout').safeAreaMock());
export { safeAreaMock } from './layout-mocks';

type Name = 'transactions' | 'recurring-incomes';

export function layoutWith(...names: Name[]) {
  const { Text } = require('react-native');
  const screens: Record<Name, () => () => ReactNode> = {
    transactions: () => require('@/app/transactions').default,
    'recurring-incomes': () => require('@/app/recurring-incomes').default,
  };
  const Stack = ({ children }: { children: ReactNode }) => (
    <>
      <Text>pila</Text>
      {children}
      {names.map((name) => {
        const Screen = screens[name]();
        return <Screen key={name} />;
      })}
    </>
  );
  Stack.Protected = ({ guard, children }: { guard: boolean; children: ReactNode }) =>
    guard ? children : null;
  Stack.Screen = ({ name }: { name: string }) => <Text>pantalla {name}</Text>;
  return {
    ...expoRouterMock(),
    // El layout con la navegación (paquete 3.3.4) lee la ruta actual
    usePathname: () => '/',
    useSegments: () => [],
    ErrorBoundary: () => null,
    Stack,
    Link: ({
      children,
      href,
    }: {
      children: ReactElement<{ onPress?: () => void }>;
      href: unknown;
    }) => cloneElement(children, { onPress: () => router.push(href) }),
  };
}

// --- La app pasa a segundo plano y vuelve a primer plano ---

type Listener = (state: string) => void;
const listeners = new Set<Listener>();
const appState = AppState as unknown as { currentState: string };

/** Anota quién escucha los cambios de estado de la app; se llama una vez en `beforeEach`. */
export function watchAppState() {
  listeners.clear();
  appState.currentState = 'active';
  const addEventListener = AppState.addEventListener as unknown as jest.Mock;
  addEventListener.mockReset();
  addEventListener.mockImplementation((type: string, listener: Listener) => {
    if (type === 'change') listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  });
}

/** La app pasa a segundo plano y vuelve a primer plano. */
export function backToForeground() {
  for (const state of ['background', 'active']) {
    appState.currentState = state;
    [...listeners].forEach((listener) => listener(state));
  }
}
