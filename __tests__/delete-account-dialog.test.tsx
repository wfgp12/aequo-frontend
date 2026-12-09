import { DeleteAccountDialog } from '@/components/profile/delete-account-dialog';
import { fireEvent, render, screen } from '@testing-library/react-native';

const onCancel = jest.fn();
const onConfirm = jest.fn();

async function open(props: { deleting?: boolean; error?: string | null } = {}) {
  await render(
    <DeleteAccountDialog
      deleting={props.deleting ?? false}
      error={props.error ?? null}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );
}

const FIELD = 'Escribe ELIMINAR para confirmar';

describe('DialogoEliminarCuenta', () => {
  beforeEach(() => {
    onCancel.mockReset();
    onConfirm.mockReset();
  });

  it('advierte que se borra todo para siempre y que no se puede deshacer', async () => {
    await open();

    expect(screen.getByText('¿Eliminar tu cuenta?')).toBeOnTheScreen();
    expect(screen.getByText(/Esta acción no se puede deshacer/)).toBeOnTheScreen();
    expect(screen.getByText(/movimientos, tarjetas, préstamos, presupuesto/)).toBeOnTheScreen();
  });

  it('el botón de eliminar empieza deshabilitado y no confirma', async () => {
    await open();

    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it.each(['eliminar', 'ELIMINA', 'ELIMINAR ', 'Eliminar'])(
    'con "%s" el botón sigue deshabilitado: la palabra debe ser exacta',
    async (text) => {
      await open();
      await fireEvent.changeText(screen.getByLabelText(FIELD), text);

      await fireEvent.press(screen.getByText('Eliminar cuenta'));

      expect(onConfirm).not.toHaveBeenCalled();
    },
  );

  it('al escribir ELIMINAR se habilita y confirma', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');

    await fireEvent.press(screen.getByText('Eliminar cuenta'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('Cancelar cierra sin confirmar', async () => {
    await open();

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('mientras elimina no deja confirmar de nuevo ni cancelar', async () => {
    await open({ deleting: true });
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');

    await fireEvent.press(screen.getByText('Cancelar'));

    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('muestra el error cuando falla la eliminación', async () => {
    await open({ error: 'No pudimos eliminar tu cuenta. Inténtalo de nuevo en unos minutos.' });

    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.getByText(/No pudimos eliminar tu cuenta/)).toBeOnTheScreen();
  });
});
