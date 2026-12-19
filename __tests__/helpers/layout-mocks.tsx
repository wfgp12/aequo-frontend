import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';

// Lo que necesita el layout con la navegación (paquete 3.3.4) además de la pila, para las pruebas que simulan
// `expo-router` y la sesión y solo miran qué pantallas están disponibles (criteria/03-navegacion.md). No son pruebas.
//   jest.mock('expo-router', () => { ...; return { ErrorBoundary: () => null, Stack, ...require('./helpers/layout-mocks').routerForLayout() }; });
//   jest.mock('react-native-safe-area-context', () => require('./helpers/layout-mocks').safeAreaMock());
//   jest.mock('@/lib/session/session', () => ({ SessionProvider: ..., useSession: () => require('./helpers/layout-mocks').sessionOf(status) }));

export const layoutUser = { id: 'u1', name: 'Ana', email: 'ana@correo.com', photoUrl: null };

const sessions = new Map<string, unknown>();

/** La sesión simulada: el estado y, si está activa, el usuario que muestran las barras. Es la misma en cada render. */
export function sessionOf(status: string) {
  if (!sessions.has(status)) {
    sessions.set(status, {
      status,
      session:
        status === 'active' ? { accessToken: 'jwt', expiresAt: Infinity, user: layoutUser } : null,
      signIn: jest.fn(),
      signInWithDevSession: jest.fn(),
      signOut: jest.fn().mockResolvedValue(undefined),
    });
  }
  return sessions.get(status);
}

/** (Se arma una sola vez.) Lo que el layout usa de `expo-router` además de la pila: la ruta actual, el router y los enlaces. */
let routerCache: ReturnType<typeof buildRouter> | undefined;

function buildRouter() {
  const router = {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  };
  return {
    router,
    usePathname: () => '/',
    useSegments: () => [],
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    useGlobalSearchParams: () => ({}),
    Redirect: () => null,
    // Como con `asChild`, el enlace le da a su hijo el toque que lleva a la ruta
    Link: ({ children, href }: { children: ReactNode; href: unknown }) =>
      isValidElement(children)
        ? cloneElement(children as ReactElement<{ onPress?: () => void }>, {
            onPress: () => router.push(href),
          })
        : children,
  };
}

export function routerForLayout() {
  routerCache ??= buildRouter();
  return routerCache;
}

/**
 * `react-native-safe-area-context` para las pruebas: la barra inferior lee los márgenes seguros de la pantalla
 * (`useSafeAreaInsets`) y, sin el `SafeAreaProvider` que en la app real aporta Expo Router, falla con «No safe area
 * value available». Es el simulacro oficial del paquete: márgenes en cero.
 */
export const safeAreaMock = () => require('react-native-safe-area-context/jest/mock').default;
