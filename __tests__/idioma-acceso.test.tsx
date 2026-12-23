import Home from '@/app/index';
import Login from '@/app/login';
import NotFound from '@/app/+not-found';
import { registerSessionHandler } from '@/lib/api/authenticated';
import { ApiError, NetworkError } from '@/lib/api/client';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK_EN, SPANISH_MARKS } from './helpers/english';
import { homeQueryReply } from './helpers/generation-fetch';
import { textOfScreen } from './helpers/cards';

// Pantalla no encontrada, inicio de sesión e inicio en inglés (criteria/08-idiomas.md). El idioma es inglés salvo
// que una prueba cambie el del dispositivo con la app ya abierta (CA-RF47-04).
jest.mock('expo-localization', () => ({
  getLocales: () => [
    { languageCode: (globalThis as { testLanguage?: string }).testLanguage ?? 'en' },
  ],
}));

const mockGo = jest.fn();
const mockSignIn = jest.fn();
const mockDevSignIn = jest.fn();
let mockName = 'Ana';

jest.mock('expo-router', () => {
  const { cloneElement } = require('react');
  const { Text } = require('react-native');
  return {
    Link: ({ children, href }: { children: React.ReactElement<any>; href: unknown }) =>
      cloneElement(children, { onPress: () => mockGo(href) }),
    useRouter: () => ({ push: mockGo }),
    usePathname: () => '/',
    useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
    Stack: {
      Screen: ({ options }: { options: { title: string } }) => <Text>título: {options.title}</Text>,
    },
  };
});
jest.mock('@/lib/session/dev-session', () => ({ devSessionAvailable: jest.fn() }));
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({
    signIn: mockSignIn,
    signInWithDevSession: mockDevSignIn,
    session: { user: { name: mockName } },
  }),
}));

beforeEach(() => {
  mockName = 'Ana';
  mockGo.mockClear();
  mockSignIn.mockReset();
  mockDevSignIn.mockReset();
  jest.mocked(devSessionAvailable).mockReturnValue(false);
  // El Inicio pide sus consultas al abrir (con una sesión vigente): sin movimientos muestra su estado vacío
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt', expiresAt: Date.now() + 60_000 }),
    onSessionRejected: jest.fn(),
  });
  globalThis.fetch = jest.fn(async (url, init) =>
    homeQueryReply(url, init),
  ) as unknown as typeof fetch;
});

afterEach(() => {
  registerSessionHandler(null);
  delete (globalThis as { testLanguage?: string }).testLanguage;
});

describe('Pantalla no encontrada en inglés', () => {
  it('CA-RF47-08 el mensaje, el enlace y el título de la pantalla están en inglés', async () => {
    await render(<NotFound />);

    expect(screen.getByText("This screen doesn't exist.")).toBeOnTheScreen();
    expect(screen.getByText('Back to home')).toBeOnTheScreen();
    expect(textOfScreen()).toContain('Screen not found');
    expect(textOfScreen()).not.toContain('Pantalla no encontrada');
  });
});

describe('Inicio de sesión en inglés', () => {
  it('CA-RF47-23 muestra la presentación, el botón de Google (también para el lector de pantalla) y el aviso de datos', async () => {
    await render(<Login />);

    expect(screen.getByText('Aequo')).toBeOnTheScreen();
    expect(screen.getByText('Your money made clear, no spreadsheets.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Continue with Google')).toBeOnTheScreen();
    expect(screen.getByText('Continue with Google')).toBeOnTheScreen();
    expect(
      screen.getByText('By continuing, you agree to how we handle your data.'),
    ).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(SPANISH_MARKS);
  });

  it.each([
    ['una falla de conexión', new NetworkError(), NETWORK_EN],
    [
      'un 401',
      new ApiError(401, 'ID Token inválido o vencido'),
      "We couldn't verify your account. Please try again.",
    ],
    [
      'cualquier otra causa',
      new Error('boom'),
      "We couldn't sign you in. Please try again in a few minutes.",
    ],
  ])('CA-RF47-24 ante %s avisa en inglés y deja reintentar', async (_case, failure, notice) => {
    mockSignIn.mockRejectedValue(failure);
    await render(<Login />);

    await fireEvent.press(screen.getByText('Continue with Google'));

    expect(await screen.findByRole('alert')).toHaveTextContent(notice);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(mockSignIn).toHaveBeenCalledTimes(2);
  });

  it('CA-RF47-25 la sesión de prueba que responde 404 muestra el aviso de desarrollo en inglés', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockDevSignIn.mockRejectedValue(new ApiError(404, 'Not Found'));
    await render(<Login />);

    await fireEvent.press(screen.getByRole('button', { name: 'Use test session' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "The test session isn't available. In the backend, check NODE_ENV=development and DEV_SESSION_ENABLED=true.",
    );
  });

  it('CA-RF47-19 sin conexión la sesión de prueba avisa en inglés', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockDevSignIn.mockRejectedValue(new NetworkError());
    await render(<Login />);

    await fireEvent.press(screen.getByRole('button', { name: 'Use test session' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK_EN);
  });
});

describe('Inicio en inglés', () => {
  // Desde el paquete 3.3.4 los botones de navegación (registrar, movimientos, reportes...) están en la barra inferior y
  // en la hoja «Más» (navigation-english.test.tsx, CA-RNF05-47 y CA-RF47-26, con la app real); el resumen del Inicio en
  // inglés se prueba en home-english.test.tsx (3.3.5). Aquí, con el Inicio sin movimientos (su estado vacío), se
  // comprueba el saludo y que no quede ningún texto en español.
  it('CA-RF47-26 saluda con el nombre en inglés', async () => {
    await render(<Home />);

    expect(screen.getByText('Hi, Ana')).toBeOnTheScreen();
    expect(await screen.findByText('You have no transactions yet')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(SPANISH_MARKS);
  });

  it('CA-RF47-09 el nombre del usuario se muestra como es, sin traducir', async () => {
    mockName = 'María Peña';

    await render(<Home />);

    expect(screen.getByText('Hi, María Peña')).toBeOnTheScreen();
  });

  it('CA-RF47-04 no hay ninguna opción para cambiar el idioma', async () => {
    await render(
      <>
        <Home />
        <Login />
      </>,
    );

    expect(textOfScreen()).not.toMatch(/idioma|language|english|español|spanish/i);
    expect(screen.queryByLabelText(/idioma|language|english|español|spanish/i)).toBeNull();
  });

  it('CA-RF47-04 el idioma se decide al abrir la app: cambiarlo con ella abierta no la repinta en otro idioma', async () => {
    const view = await render(<Home />);
    expect(screen.getByText('Hi, Ana')).toBeOnTheScreen();

    (globalThis as { testLanguage?: string }).testLanguage = 'es';
    await view.rerender(<Home />);

    expect(screen.getByText('Hi, Ana')).toBeOnTheScreen();
  });
});
