// El idioma del documento web (criteria/08-idiomas.md, CA-RF47-07). No hay entorno web: se pone un `document`
// simulado antes de cargar la app, y cada caso la carga desde cero (como al abrirla).
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: (globalThis as { testLanguage?: string }).testLanguage }],
}));
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () => require('./helpers/layout-mocks').safeAreaMock());
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf('active'),
}));
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  function Stack({ children }: { children: React.ReactNode }) {
    return (
      <>
        <Text>pila</Text>
        {children}
      </>
    );
  }
  Stack.Protected = function Protected(props: { guard: boolean; children: React.ReactNode }) {
    return props.guard ? props.children : null;
  };
  Stack.Screen = function Screen() {
    return null;
  };
  return {
    ErrorBoundary: () => null,
    Stack,
    ...require('./helpers/layout-mocks').routerForLayout(),
  };
});

const world = globalThis as { document?: unknown; testLanguage?: string };

async function openApp(languageCode: string) {
  jest.resetModules();
  world.testLanguage = languageCode;
  const { createElement } = require('react');
  const testing = require('@testing-library/react-native/pure');
  const RootLayout = require('@/app/_layout').default;
  await testing.render(createElement(RootLayout));
  return testing;
}

describe('Idioma del documento web', () => {
  afterEach(() => {
    delete world.document;
  });

  it.each([
    ['en', 'en'],
    ['es', 'es'],
    ['fr', 'es'],
  ])('CA-RF47-07 con el dispositivo en "%s" el documento declara "%s"', async (code, expected) => {
    const document = { documentElement: { lang: '' } };
    world.document = document;

    await openApp(code);

    expect(document.documentElement.lang).toBe(expected);
  });

  it('CA-RF47-07 donde no hay documento (Android e iOS) la app carga igual', async () => {
    expect(world.document).toBeUndefined();

    const { screen } = await openApp('en');

    // La versión "pure" de la librería no añade sus comprobaciones a `expect`: getByText ya falla si no está
    expect(screen.getByText('pila')).toBeTruthy();
  });
});
