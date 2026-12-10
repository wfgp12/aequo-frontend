import Charges from '@/app/cards/[id]/charges';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateFixedCharge,
  createFixedCharge,
  deleteFixedCharge,
  listFixedCharges,
  type FixedCharge,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createServerOfCharges, GYM, NETFLIX, SPOTIFY, VISA_ID } from './helpers/cards-data';
import { withCode, unknown, httpError, MESSAGE_AND_ACTION, routeNotFound } from './helpers/errors';
import {
  button,
  gestureBack,
  pending,
  NETWORK,
  TECHNICAL,
  textOfScreen,
  VIEW_ALL,
} from './helpers/cards';

// Eliminar un cargo fijo con confirmación (criterios/05-tarjetas-pantallas.md, CA-RF29-F32 a F38). Mientras el
// diálogo está abierto, la hoja y la lista quedan detrás: se miran con VER_TODO.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({ id: '66a0b3c4d5e6f70012ab34cd', name: 'Visa Bancolombia' }),
}));
jest.mock('@/lib/api/cards', () => ({
  listFixedCharges: jest.fn(),
  createFixedCharge: jest.fn(),
  updateFixedCharge: jest.fn(),
  deleteFixedCharge: jest.fn(),
}));

const listMock = jest.mocked(listFixedCharges);
const createMock = jest.mocked(createFixedCharge);
const updateMock = jest.mocked(updateFixedCharge);
const deleteMock = jest.mocked(deleteFixedCharge);

const TEXT = {
  dialog: '¿Eliminar este cargo fijo?',
  details: 'Netflix · $ 45.000 al mes. Esta acción no se puede deshacer.',
  errorDelete: 'No pudimos eliminar el cargo fijo. Inténtalo de nuevo en unos minutos.',
};

let server: ReturnType<typeof createServerOfCharges>;

const dialogOpen = () => screen.queryByText(TEXT.dialog) !== null;
const sheetOpen = () => screen.queryByText('Editar cargo fijo', VIEW_ALL) !== null;
const hasNetflix = () =>
  screen.queryByRole('button', { name: 'Netflix, $ 45.000 al mes', ...VIEW_ALL }) !== null;

async function openDialog(charges: FixedCharge[] = [NETFLIX, SPOTIFY, GYM]) {
  server = createServerOfCharges(charges);
  listMock.mockImplementation(async () => server.listMock());
  deleteMock.mockImplementation(async (cardId, id) => server.deleteMock(cardId, id));
  await render(<Charges />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Netflix, $ 45.000 al mes' }));
  await screen.findByText('Editar cargo fijo');
  await fireEvent.press(button('Eliminar cargo fijo'));
  await screen.findByText(TEXT.dialog);
}
const withoutDialog = () => waitFor(() => expect(dialogOpen()).toBe(false));
const withoutSheet = () => waitFor(() => expect(sheetOpen()).toBe(false));

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Eliminar un cargo fijo: confirmación', () => {
  it('CA-RF29-F32 "Eliminar cargo fijo" pide confirmar con su texto y todavía no elimina nada', async () => {
    await openDialog();

    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.details)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F33 "Cancelar" cierra el diálogo sin eliminar y la hoja sigue abierta con sus datos', async () => {
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await withoutDialog();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByText('Editar cargo fijo')).toBeOnTheScreen();
    expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Netflix');
  });

  it('CA-RF29-F33 el gesto "atrás" también cierra el diálogo sin eliminar', async () => {
    await openDialog();

    await gestureBack();

    await withoutDialog();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByText('Editar cargo fijo')).toBeOnTheScreen();
    expect(screen.getByLabelText('Descripción')).toHaveDisplayValue('Netflix');
  });
});

describe('Eliminar un cargo fijo: confirmar', () => {
  it('CA-RF29-F34 confirmar elimina una sola vez, cierra diálogo y hoja, vuelve a pedir la lista y el cargo ya no aparece', async () => {
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(deleteMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id);
    await withoutDialog();
    await withoutSheet();
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(hasNetflix()).toBe(false));
    expect(screen.getByText(/Spotify/)).toBeOnTheScreen();
  });

  it('CA-RF29-F34 si era el último cargo, la lista muestra el aviso de vacío', async () => {
    await openDialog([NETFLIX]);

    await fireEvent.press(button('Eliminar'));

    expect(
      await screen.findByText(
        'Esta tarjeta no tiene cargos fijos. Agrega los que te cobran cada mes, como una suscripción.',
      ),
    ).toBeOnTheScreen();
    expect(hasNetflix()).toBe(false);
  });

  it('CA-RF29-F35 mientras elimina, "Eliminar" muestra un indicador, los dos botones no se pueden tocar y un doble toque no repite', async () => {
    const response = pending<void>();
    await openDialog();
    deleteMock.mockReturnValueOnce(response.promise);
    const confirm = button('Eliminar');
    const cancel = button('Cancelar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Eliminar')).toBeNull();
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    await act(async () => response.resolvePromise());
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });
});

describe('Eliminar un cargo fijo: cuando algo falla', () => {
  it('CA-RF29-F36 si el cargo ya estaba eliminado (404) cierra diálogo y hoja y deja de mostrarlo, sin aviso de error', async () => {
    await openDialog();
    deleteMock.mockImplementationOnce(async () => {
      server.items = server.items.filter((c) => c.id !== NETFLIX.id);
      throw new ApiError(404, 'Cargo fijo no encontrado');
    });

    await fireEvent.press(button('Eliminar'));

    await withoutDialog();
    await withoutSheet();
    await waitFor(() => expect(hasNetflix()).toBe(false));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorDelete)).toBeNull();
  });

  it('CA-RF29-F37 sin conexión avisa dentro del diálogo, "Eliminar" vuelve a estar disponible y el cargo sigue', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK);
    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Eliminar')).toBeEnabled();
    expect(button('Cancelar')).toBeEnabled();
    expect(hasNetflix()).toBe(true);
  });

  it.each([400, 500])(
    'CA-RF29-F37 ante un %s avisa dentro del diálogo, deja reintentar y el cargo sigue',
    async (status) => {
      await openDialog();
      deleteMock.mockRejectedValueOnce(new ApiError(status, 'x'));

      await fireEvent.press(button('Eliminar'));

      expect(await screen.findByText(TEXT.errorDelete)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorDelete);
      expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
      expect(button('Eliminar')).toBeEnabled();
      expect(hasNetflix()).toBe(true);

      await fireEvent.press(button('Eliminar'));

      await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
      await withoutDialog();
      await waitFor(() => expect(hasNetflix()).toBe(false));
    },
  );

  it('CA-RF29-F38 ante un 401 el diálogo no muestra un aviso de error propio', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Eliminar')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorDelete)).toBeNull();
  });
});

describe('Eliminar un cargo fijo: accesibilidad y lenguaje (RNF-04, RNF-06)', () => {
  it('CA-RF29-F39 el diálogo se anuncia con su nombre y sus botones "Cancelar" y "Eliminar"', async () => {
    await openDialog();

    expect(screen.getByLabelText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
  });

  it('CA-RF29-F40 el diálogo y sus avisos no usan términos técnicos ni contables', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new ApiError(500, 'Internal server error'));
    await fireEvent.press(button('Eliminar'));
    await screen.findByText(TEXT.errorDelete);

    const text = textOfScreen();
    expect(text).not.toMatch(TECHNICAL);
    expect(text).not.toMatch(/recurrente/i);
  });
});

// criterios/08-codigos-de-error.md
describe('Eliminar un cargo fijo: códigos de error', () => {
  it.each(['CHARGE_NOT_FOUND', 'CARD_NOT_FOUND'])(
    'CA-RNF04-11 con %s el diálogo se cierra sin aviso y la lista ya no lo muestra',
    async (code) => {
      await openDialog();
      deleteMock.mockImplementationOnce(async () => {
        server.items = server.items.filter((c) => c.id !== NETFLIX.id);
        throw withCode(404, code);
      });

      await fireEvent.press(button('Eliminar'));

      await withoutDialog();
      await withoutSheet();
      await waitFor(() => expect(hasNetflix()).toBe(false));
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('CA-RNF04-15 una dirección que no existe no da el cargo por eliminado', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(routeNotFound());

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    expect(dialogOpen()).toBe(true);
    expect(hasNetflix()).toBe(true);
  });

  it('CA-RNF04-17 con ERROR_HTTP muestra el texto general y el cargo sigue', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(httpError());

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    expect(hasNetflix()).toBe(true);
  });

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y el action y el cargo sigue', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(unknown());

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(dialogOpen()).toBe(true);
    expect(hasNetflix()).toBe(true);
  });
});
