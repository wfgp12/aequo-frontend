import Profile from '@/app/profile';
import { NetworkError } from '@/lib/api/client';
import { getProfile } from '@/lib/api/users';
import { fireEvent, render, screen } from '@testing-library/react-native';

const mockCloseSession = jest.fn();
const mockReturn = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockReturn }) }));
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signOut: mockCloseSession }) }));
jest.mock('@/lib/api/users', () => ({ getProfile: jest.fn() }));

const ana = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };

describe('Perfil', () => {
  beforeEach(() => {
    mockCloseSession.mockReset();
    mockReturn.mockReset();
    jest.mocked(getProfile).mockReset();
  });

  it('muestra los datos del usuario que entrega el backend', async () => {
    jest.mocked(getProfile).mockResolvedValue(ana);
    await render(<Profile />);

    expect(await screen.findByText('Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('ana@correo.com')).toBeOnTheScreen();
    expect(screen.getByText('Inicio de sesión')).toBeOnTheScreen();
    expect(screen.getByText('Google')).toBeOnTheScreen();
    expect(screen.getByText('Tu nombre y foto vienen de tu cuenta de Google.')).toBeOnTheScreen();
  });

  it('no muestra los datos que el backend todavía no entrega', async () => {
    jest.mocked(getProfile).mockResolvedValue(ana);
    await render(<Profile />);
    await screen.findByText('Ana Prueba');

    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it('sin foto muestra la inicial del nombre', async () => {
    jest.mocked(getProfile).mockResolvedValue(ana);
    await render(<Profile />);

    expect(await screen.findByText('A')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Tu foto de perfil')).toBeNull();
  });

  it('con foto la muestra', async () => {
    jest.mocked(getProfile).mockResolvedValue({ ...ana, photoUrl: 'https://foto.test/ana.png' });
    await render(<Profile />);

    expect(await screen.findByLabelText('Tu foto de perfil')).toBeOnTheScreen();
  });

  it('mientras carga muestra un indicador', async () => {
    jest.mocked(getProfile).mockReturnValue(new Promise(() => undefined));
    await render(<Profile />);

    expect(screen.getByLabelText('Cargando tu perfil')).toBeOnTheScreen();
  });

  it('si falla la carga avisa en lenguaje sencillo y permite reintentar', async () => {
    jest.mocked(getProfile).mockRejectedValueOnce(new NetworkError());
    jest.mocked(getProfile).mockResolvedValueOnce(ana);
    await render(<Profile />);

    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Reintentar'));

    expect(await screen.findByText('Ana Prueba')).toBeOnTheScreen();
    expect(getProfile).toHaveBeenCalledTimes(2);
  });

  it('ante cualquier otro fallo muestra el mensaje general', async () => {
    jest.mocked(getProfile).mockRejectedValue(new Error('boom'));
    await render(<Profile />);

    expect(await screen.findByText(/No pudimos cargar tu perfil/)).toBeOnTheScreen();
  });

  it('cierra la sesión desde el botón', async () => {
    jest.mocked(getProfile).mockResolvedValue(ana);
    await render(<Profile />);

    await fireEvent.press(await screen.findByText('Cerrar sesión'));

    expect(mockCloseSession).toHaveBeenCalledTimes(1);
  });

  it('vuelve a la pantalla anterior con la flecha', async () => {
    jest.mocked(getProfile).mockResolvedValue(ana);
    await render(<Profile />);

    await fireEvent.press(await screen.findByLabelText('Volver'));

    expect(mockReturn).toHaveBeenCalledTimes(1);
  });
});
