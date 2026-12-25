import NewTransaction from '@/app/new-transaction';
import { SessionProvider, useSession } from '@/lib/session/session';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { writeValue } from './card-purchase';
import { saveStoredSession } from './device-storage';
import { openModals } from './sheets';

// Ayudas de las pruebas del borrador del registro (criteria/14-borrador-registro.md). Se usa la sesión real para saber
// de quién es el borrador. Cada archivo simula `@/lib/session/{firebase,google-sign-in,session-storage}`:
//   jest.mock('@/lib/session/session-storage', () => require('./helpers/device-storage').sessionStorageMock());

export const ANA = { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null };
export const BETO = { id: 'u2', name: 'Beto Prueba', email: 'beto@correo.com', photoUrl: null };

export const RECOVERED = 'Recuperamos lo que estabas escribiendo.';
export const RESTART = 'Empezar de nuevo';
export const WARNING = /Puede que ya se haya guardado/;

export const settle = async () => {
  await act(async () => {});
  await act(async () => {});
  await act(async () => {});
};

function Gate({ Screen }: { Screen: typeof NewTransaction }) {
  return useSession().status === 'active' ? <Screen /> : null;
}

/**
 * Abre el registro con la sesión de `user`. `close()` desmonta todo sin cancelar: lo mismo que una recarga o el cierre
 * de la app; volver a abrir es llamar otra vez a `openRegister`.
 */
export async function openRegister(user = ANA) {
  // Los adaptadores que cada prueba no simula (el último método de pago) no salen a la red
  globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('sin red'));
  saveStoredSession({ accessToken: 'jwt', user, expiresAt: Date.now() + 72 * 3600_000 });
  const view = await render(
    <SessionProvider>
      <Gate Screen={NewTransaction} />
    </SessionProvider>,
  );
  await settle();
  return {
    close: async () => {
      await view.unmount();
      await settle();
    },
  };
}

export const button = (name: string | RegExp) => screen.getByRole('button', { name });
export const press = async (name: string | RegExp) => {
  await fireEvent.press(await screen.findByRole('button', { name }));
  await settle();
};
/** Un botón del diálogo que está encima. */
export const inDialog = (name: string) =>
  within(openModals().at(-1)!).getByRole('button', { name });

/** Móvil: un egreso completo hasta el resumen. */
export async function toMobileSummary() {
  await writeValue('45000');
  await press('Alimentación');
  await press('Tarjeta débito');
  await press('Hoy');
  await screen.findByText('5 de 5');
}
