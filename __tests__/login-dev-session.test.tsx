import Login from '@/app/login';
import { ApiError, NetworkError } from '@/lib/api/client';
import { devSessionAvailable } from '@/lib/session/dev-session';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { routeNotFound } from './helpers/errors';

const mockStartSession = jest.fn();
const mockStartSessionOfTest = jest.fn();
jest.mock('@/lib/session/dev-session', () => ({ devSessionAvailable: jest.fn() }));
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({
    signIn: mockStartSession,
    signInWithDevSession: mockStartSessionOfTest,
  }),
}));

const BUTTON = 'Entrar con sesión de prueba';

describe('Login: sesión de prueba', () => {
  beforeEach(() => {
    mockStartSession.mockReset();
    mockStartSessionOfTest.mockReset();
  });

  it('en desarrollo muestra el botón y entra con el usuario de prueba', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockStartSessionOfTest.mockResolvedValue(undefined);
    await render(<Login />);

    await fireEvent.press(screen.getByText(BUTTON));

    expect(mockStartSessionOfTest).toHaveBeenCalledTimes(1);
    expect(mockStartSession).not.toHaveBeenCalled();
  });

  it('en producción NO muestra el botón', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(false);
    await render(<Login />);

    expect(screen.queryByText(BUTTON)).toBeNull();
    expect(screen.getByText('Continuar con Google')).toBeOnTheScreen();
  });

  it('explica qué revisar en el backend cuando responde 404', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockStartSessionOfTest.mockRejectedValue(new ApiError(404, 'Not Found'));
    await render(<Login />);

    await fireEvent.press(screen.getByText(BUTTON));

    expect(await screen.findByText(/DEV_SESSION_ENABLED=true/)).toBeOnTheScreen();
  });

  it('avisa si no hay conexión con el servidor', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockStartSessionOfTest.mockRejectedValue(new NetworkError());
    await render(<Login />);

    await fireEvent.press(screen.getByText(BUTTON));

    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
  });

  it('muestra el mensaje general ante cualquier otro fallo', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockStartSessionOfTest.mockRejectedValue(new Error('boom'));
    await render(<Login />);

    await fireEvent.press(screen.getByText(BUTTON));

    expect(await screen.findByText(/No pudimos iniciar tu sesión/)).toBeOnTheScreen();
  });

  // criterios/08-codigos-de-error.md (el caso sin code es la prueba del 404 de arriba)
  it('CA-RNF04-06 un 404 con code en la sesión de prueba sigue mostrando el aviso de desarrollo', async () => {
    jest.mocked(devSessionAvailable).mockReturnValue(true);
    mockStartSessionOfTest.mockRejectedValue(routeNotFound());
    await render(<Login />);

    await fireEvent.press(screen.getByText(BUTTON));

    expect(await screen.findByText(/DEV_SESSION_ENABLED=true/)).toBeOnTheScreen();
  });
});
