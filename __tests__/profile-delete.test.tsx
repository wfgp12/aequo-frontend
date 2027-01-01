import Profile from '@/app/profile';
import { ApiError } from '@/lib/api/client';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { withCode, unknown, httpError, MESSAGE_AND_ACTION } from './helpers/errors';
import { expectInWindow } from './helpers/feedback';

const mockCloseSession = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signOut: mockCloseSession }) }));
jest.mock('@/lib/api/users', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));

const ana = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
const FIELD = 'Escribe ELIMINAR para confirmar';

async function openDialog() {
  await render(<Profile />);
  await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
}

async function confirm() {
  await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
  await fireEvent.press(screen.getByText('Eliminar cuenta'));
}

describe('Perfil: eliminar la cuenta', () => {
  beforeEach(() => {
    mockCloseSession.mockReset().mockResolvedValue(undefined);
    jest.mocked(getProfile).mockReset().mockResolvedValue(ana);
    jest.mocked(deleteAccount).mockReset();
  });

  it('muestra la zona de peligro y no pide confirmar hasta tocar el botón', async () => {
    await render(<Profile />);

    expect(await screen.findByText('Zona de peligro')).toBeOnTheScreen();
    expect(screen.getByText('Eliminar mi cuenta')).toBeOnTheScreen();
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
  });

  it('el botón abre el diálogo de confirmación sin eliminar nada', async () => {
    await openDialog();

    expect(screen.getByText('¿Eliminar tu cuenta?')).toBeOnTheScreen();
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('cancelar cierra el diálogo sin eliminar ni cerrar la sesión', async () => {
    await openDialog();

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(mockCloseSession).not.toHaveBeenCalled();
  });

  it('al confirmar elimina la cuenta y después cierra la sesión local', async () => {
    jest.mocked(deleteAccount).mockResolvedValue(undefined);
    await openDialog();

    await confirm();

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(mockCloseSession).toHaveBeenCalledTimes(1);
  });

  it('si la eliminación falla avisa en la ventana, cierra la confirmación y NO cierra la sesión', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(new ApiError(500, 'error'));
    await openDialog();

    await confirm();

    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(mockCloseSession).not.toHaveBeenCalled();
  });

  it('tras un fallo se puede reintentar la misma petición', async () => {
    jest.mocked(deleteAccount).mockRejectedValueOnce(new ApiError(500, 'error'));
    jest.mocked(deleteAccount).mockResolvedValueOnce(undefined);
    await openDialog();
    await confirm();
    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');

    await fireEvent.press(screen.getByText('Eliminar mi cuenta'));
    await confirm();

    expect(deleteAccount).toHaveBeenCalledTimes(2);
    expect(mockCloseSession).toHaveBeenCalledTimes(1);
  });

  it('si el backend responde 401 no muestra error: la sesión ya se cerró', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(new ApiError(401, 'Sesión inválida o vencida'));
    await openDialog();

    await confirm();

    expect(screen.queryByText(/No pudimos eliminar tu cuenta\./)).toBeNull();
  });

  // criteria/08-codigos-de-error.md
  it('CA-RNF04-17 con ERROR_INTERNO muestra el texto general, sin el message ni el action', async () => {
    jest
      .mocked(deleteAccount)
      .mockRejectedValue(withCode(500, 'INTERNAL_ERROR', 'Internal server error', 'Reintenta'));
    await openDialog();

    await confirm();

    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');
    expect(screen.queryByText(/Internal server error|Reintenta/)).toBeNull();
  });

  it('CA-RNF04-17 con ERROR_HTTP muestra el texto general, sin el message', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(httpError());
    await openDialog();

    await confirm();

    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');
    expect(screen.queryByText(/Throttler/)).toBeNull();
  });

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y el action y NO cierra la sesión', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(unknown());
    await openDialog();

    await confirm();

    await expectInWindow(MESSAGE_AND_ACTION);
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(mockCloseSession).not.toHaveBeenCalled();
  });
});
