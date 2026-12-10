import Login from '@/app/login';
import { ApiError, NetworkError } from '@/lib/api/client';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { withCode } from './helpers/errors';

const mockStartSession = jest.fn();
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signIn: mockStartSession }) }));

describe('Login', () => {
  beforeEach(() => mockStartSession.mockReset());

  it('muestra los textos del diseño: lema y aviso de datos', async () => {
    await render(<Login />);
    expect(screen.getByText('Aequo')).toBeOnTheScreen();
    expect(screen.getByText('Tus finanzas claras, sin hojas de cálculo.')).toBeOnTheScreen();
    expect(screen.getByText('Al continuar aceptas el tratamiento de tus datos.')).toBeOnTheScreen();
  });

  it('ofrece continuar con Google y llama a iniciarSesion', async () => {
    mockStartSession.mockResolvedValue(true);
    await render(<Login />);
    await fireEvent.press(screen.getByText('Continuar con Google'));
    expect(mockStartSession).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('avisa en lenguaje sencillo si no se pudo verificar la cuenta (401)', async () => {
    mockStartSession.mockRejectedValue(new ApiError(401, 'ID Token inválido o vencido'));
    await render(<Login />);
    await fireEvent.press(screen.getByText('Continuar con Google'));
    expect(
      await screen.findByText('No pudimos verificar tu cuenta. Inténtalo de nuevo.'),
    ).toBeOnTheScreen();
  });

  it('avisa si no hay conexión con el servidor', async () => {
    mockStartSession.mockRejectedValue(new NetworkError());
    await render(<Login />);
    await fireEvent.press(screen.getByText('Continuar con Google'));
    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
  });

  it('muestra un mensaje general ante cualquier otro fallo', async () => {
    mockStartSession.mockRejectedValue(new Error('boom'));
    await render(<Login />);
    await fireEvent.press(screen.getByText('Continuar con Google'));
    expect(await screen.findByText(/No pudimos iniciar tu sesión/)).toBeOnTheScreen();
  });

  // criterios/08-codigos-de-error.md
  it('CA-RNF04-06 con TOKEN_GOOGLE_INVALIDO sigue en la pantalla, avisa y deja volver a intentar', async () => {
    mockStartSession.mockRejectedValue(
      withCode(401, 'INVALID_GOOGLE_TOKEN', 'ID Token inválido', 'Intenta iniciar sesión de nuevo'),
    );
    await render(<Login />);

    await fireEvent.press(screen.getByText('Continuar con Google'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos verificar tu cuenta. Inténtalo de nuevo.',
    );
    expect(screen.queryByText(/ID Token|TOKEN_GOOGLE/)).toBeNull();

    await fireEvent.press(screen.getByText('Continuar con Google'));

    expect(mockStartSession).toHaveBeenCalledTimes(2);
  });
});
