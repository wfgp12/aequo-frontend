import Profile from '@/app/profile';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { User } from '@/lib/api/auth';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { inOrder, modals } from './helpers/recurring';
import { expectInWindow } from './helpers/feedback';

// Escritorio de «Perfil»: dos columnas con los datos de la cuenta, la seguridad social y la zona de peligro
// (criteria/10-perfil-escritorio.md, CA-RNF05-119 a 126, issue #120). El backend se simula en el borde de los
// adaptadores, como en profile.test.tsx y profile-delete.test.tsx; el ancho de la ventana se cambia con
// `Dimensions`. «Miembro desde» y «Movimientos registrados» solo salen si GET /users/me trae `memberSince` y
// `transactionCount` (CAMBIA con el paquete #129: antes se pedía `createdAt`, que el backend nunca entrega).
// No se prueban medidas ni colores.
const mockCloseSession = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: mockPush }) }));
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signOut: mockCloseSession }) }));
jest.mock('@/lib/api/users', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const ana: User = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
// Los campos que el backend entrega en GET /users/me desde su issue #108 (`memberSince` y `transactionCount`)
const withStats = (extra: Record<string, unknown>) => ({ ...ana, ...extra }) as User;
const STATS = { memberSince: '2026-09-15T12:00:00.000Z', transactionCount: 128 };

const NOTE = 'Tu nombre y foto vienen de tu cuenta de Google.';
const INTRO = 'Configura tus descuentos de ley para ver tu ingreso neto.';
const DANGER_NOTE =
  'Eliminar tu cuenta borra para siempre todos tus movimientos, tarjetas, préstamos, presupuesto, categorías y metas.';
const FIELD = 'Escribe ELIMINAR para confirmar';

async function show(user: User = withStats(STATS)) {
  jest.mocked(getProfile).mockResolvedValue(user);
  await render(<Profile />);
  await screen.findByText('Ana Prueba');
}
async function openDialog() {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
  await screen.findByText('¿Eliminar tu cuenta?');
}

beforeEach(() => {
  setWidth(DESKTOP);
  mockCloseSession.mockReset().mockResolvedValue(undefined);
  mockPush.mockReset();
  jest.mocked(getProfile).mockReset();
  jest.mocked(deleteAccount).mockReset();
});
afterAll(() => setWidth(MOBILE));

describe('Perfil en escritorio: la pantalla', () => {
  it('CA-RNF05-119 se ven los datos de la cuenta, la seguridad social y la zona de peligro, sin ventana modal', async () => {
    await show();

    const expected = [
      'Perfil',
      'Ana Prueba',
      'ana@correo.com',
      'Inicio de sesión',
      'Google',
      'Miembro desde',
      'Septiembre 2026',
      'Movimientos registrados',
      '128',
      NOTE,
      'Seguridad social',
      INTRO,
      'Configurar',
      'Zona de peligro',
      DANGER_NOTE,
      'Cerrar sesión',
      'Eliminar mi cuenta',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.getAllByText('Perfil')).toHaveLength(1);
    expect(screen.getByText('A')).toBeOnTheScreen();
    expect(modals()).toBe(0);
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
  });

  it('CA-RNF05-119 con foto la muestra en vez de la inicial', async () => {
    await show({ ...withStats(STATS), photoUrl: 'https://foto.test/ana.png' });

    expect(screen.getByLabelText('Tu foto de perfil')).toBeOnTheScreen();
    expect(screen.queryByText('A')).toBeNull();
  });

  it('CA-RNF05-120 sin los datos nuevos del backend no salen «Miembro desde» ni «Movimientos registrados»', async () => {
    await show(ana);

    expect(screen.getByText('Inicio de sesión')).toBeOnTheScreen();
    expect(screen.getByText('Seguridad social')).toBeOnTheScreen();
    expect(screen.getByText('Zona de peligro')).toBeOnTheScreen();
    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it.each([
    ['solo la fecha de alta', { memberSince: STATS.memberSince }],
    ['solo la cantidad de movimientos', { transactionCount: 128 }],
  ])('CA-RNF05-120 con %s no sale ninguna de las dos fichas', async (_case, extra) => {
    await show(withStats(extra));

    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it('CA-RNF05-120 con cero movimientos muestra el 0, no oculta la ficha', async () => {
    await show(withStats({ ...STATS, transactionCount: 0 }));

    expect(screen.getByText('Movimientos registrados')).toBeOnTheScreen();
    expect(screen.getByText('0')).toBeOnTheScreen();
  });

  it('CA-RNF05-127 el dato viejo `createdAt` no cuenta: sin `memberSince` no salen las fichas', async () => {
    await show(withStats({ createdAt: STATS.memberSince, transactionCount: 128 }));

    expect(screen.getByText('Inicio de sesión')).toBeOnTheScreen();
    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it('CA-RNF05-128 una fecha de alta que no se puede leer no muestra las fichas', async () => {
    await show(withStats({ memberSince: 'no es una fecha', transactionCount: 128 }));

    expect(screen.getByText('Inicio de sesión')).toBeOnTheScreen();
    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it('CA-RNF05-121 «Configurar» abre la seguridad social', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Configurar' }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/contributions');
  });

  it('CA-RNF05-122 «Cerrar sesión» cierra la sesión sin eliminar nada', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(mockCloseSession).toHaveBeenCalledTimes(1);
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(modals()).toBe(0);
  });
});

describe('Perfil en escritorio: eliminar la cuenta no cambia', () => {
  it('CA-RNF05-123 «Eliminar mi cuenta» abre el diálogo como ventana modal sin eliminar nada', async () => {
    await openDialog();

    expect(modals()).toBe(1);
    expect(screen.getByText(FIELD)).toBeOnTheScreen();
    expect(deleteAccount).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Cancelar'));
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(mockCloseSession).not.toHaveBeenCalled();
  });

  it('CA-RNF05-123 al escribir ELIMINAR y confirmar elimina la cuenta y después cierra la sesión', async () => {
    jest.mocked(deleteAccount).mockResolvedValue(undefined);
    await openDialog();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(mockCloseSession).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-123 si la eliminación falla avisa en la ventana y no cierra la sesión', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(new ApiError(500, 'error'));
    await openDialog();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    await expectInWindow('No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.');
    expect(screen.queryByText('¿Eliminar tu cuenta?')).toBeNull();
    expect(mockCloseSession).not.toHaveBeenCalled();
  });
});

describe('Perfil en escritorio: estados', () => {
  it('CA-RNF05-124 mientras carga se ve el título y el indicador, sin datos ni tarjetas', async () => {
    jest.mocked(getProfile).mockReturnValue(new Promise(() => undefined));
    await render(<Profile />);

    expect(screen.getByText('Perfil')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tu perfil')).toBeOnTheScreen();
    expect(screen.queryByText('Seguridad social')).toBeNull();
    expect(screen.queryByText('Zona de peligro')).toBeNull();
  });

  it('CA-RNF05-124 si falla la carga avisa y «Reintentar» vuelve a pedir el perfil', async () => {
    jest.mocked(getProfile).mockRejectedValueOnce(new NetworkError());
    jest.mocked(getProfile).mockResolvedValueOnce(withStats(STATS));
    await render(<Profile />);

    expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
    expect(screen.queryByText('Seguridad social')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Ana Prueba')).toBeOnTheScreen();
    expect(screen.getByText('Seguridad social')).toBeOnTheScreen();
    expect(getProfile).toHaveBeenCalledTimes(2);
  });
});

describe('Perfil en móvil: no cambia', () => {
  it('CA-RNF05-125 en móvil sigue la columna de hoy, sin seguridad social ni las fichas nuevas', async () => {
    setWidth(MOBILE);
    await show();

    const expected = [
      'Perfil',
      'Ana Prueba',
      'ana@correo.com',
      'Inicio de sesión',
      'Google',
      NOTE,
      'Cerrar sesión',
      'Zona de peligro',
      'Eliminar mi cuenta',
    ];
    expect(inOrder(expected)).toEqual(expected);
    expect(screen.queryByText('Seguridad social')).toBeNull();
    expect(screen.queryByText('Configurar')).toBeNull();
    expect(screen.queryByText('Miembro desde')).toBeNull();
    expect(screen.queryByText('Movimientos registrados')).toBeNull();
  });

  it('CA-RNF05-126 en móvil el diálogo de eliminar sigue siendo una ventana modal', async () => {
    setWidth(MOBILE);
    await openDialog();

    expect(modals()).toBe(1);
  });
});
