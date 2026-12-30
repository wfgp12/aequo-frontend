import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  getProjection,
  getCard,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AMEX, createServerOfCards, VISA, VISA_ID } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import {
  CODES_AND_JARGON,
  withCode,
  unknown,
  httpError,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import {
  button,
  gestureBack,
  pending,
  NETWORK,
  TECHNICAL,
  textOfScreen,
  VIEW_ALL,
} from './helpers/cards';

// Eliminar una tarjeta con confirmación (criteria/05-tarjetas-pantallas.md, CA-RF24-F40 a F47), desde el detalle
// de la tarjeta: al terminar, la app regresa a "Mis tarjetas" (criteria/05-detalle-de-tarjeta.md, CA-RF30-F26).
// Mientras el diálogo está abierto, la hoja y el detalle quedan detrás: se miran con VER_TODO, igual que en la
// eliminación de movimientos.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => require('./helpers/router-mock').params,
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
  listCardPayments: jest.fn(),
  createCardPayment: jest.fn(),
  deleteCardPayment: jest.fn(),
}));

const listMock = jest.mocked(listCards);
const createMock = jest.mocked(createCard);
const updateMock = jest.mocked(updateCard);
const deleteMock = jest.mocked(deleteCard);

const TEXT = {
  dialog: '¿Eliminar esta tarjeta?',
  details:
    'Visa Bancolombia. Se eliminarán también sus cargos fijos. Esta acción no se puede deshacer.',
  withPayments:
    'Esta tarjeta ya tiene compras o pagos registrados. Elimínalos primero para poder eliminarla.',
  errorDelete: 'No pudimos eliminar tu tarjeta. Inténtalo de nuevo en unos minutos.',
};

let server: ReturnType<typeof createServerOfCards>;

const dialogOpen = () => screen.queryByText(TEXT.dialog) !== null;
// El campo "Alias" solo está en la hoja: el título "Editar tarjeta" también lo dice el botón del detalle
const sheetOpen = () => screen.queryByLabelText('Alias', VIEW_ALL) !== null;
const hasVisa = () => screen.queryByText('Visa Bancolombia', VIEW_ALL) !== null;

async function openDialog(cards: Card[] = [VISA, AMEX]) {
  server = createServerOfCards(cards);
  deleteMock.mockImplementation(async (id) => server.deleteMock(id));
  await showDetail({ server });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
  await fireEvent.press(button('Eliminar tarjeta'));
  await screen.findByText(TEXT.dialog);
}
const withoutDialog = () => waitFor(() => expect(dialogOpen()).toBe(false));
const withoutSheet = () => waitFor(() => expect(sheetOpen()).toBe(false));

beforeEach(() => {
  mockBack.mockReset();
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Eliminar una tarjeta: confirmación', () => {
  it('CA-RF24-F40 "Eliminar tarjeta" pide confirmar con su texto y todavía no elimina nada', async () => {
    await openDialog();

    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.details)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F41 "Cancelar" cierra el diálogo sin eliminar y la hoja sigue abierta con sus datos', async () => {
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await withoutDialog();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Alias')).toHaveDisplayValue('Visa Bancolombia');
  });

  it('CA-RF24-F41 el gesto "atrás" también cierra el diálogo sin eliminar', async () => {
    await openDialog();

    await gestureBack();

    await withoutDialog();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Alias')).toHaveDisplayValue('Visa Bancolombia');
  });
});

describe('Eliminar una tarjeta: confirmar', () => {
  it('CA-RF24-F42 confirmar elimina una sola vez, cierra diálogo y hoja y regresa a "Mis tarjetas" sin volver a pedir nada', async () => {
    await openDialog();

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(deleteMock).toHaveBeenCalledWith(VISA_ID);
    await withoutDialog();
    await withoutSheet();
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(getCard).toHaveBeenCalledTimes(1);
    expect(getProjection).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Esta tarjeta ya no existe.')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF24-F43 mientras elimina, "Eliminar" muestra un indicador, los dos botones no se pueden tocar y un doble toque no repite', async () => {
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

describe('Eliminar una tarjeta: cuando algo falla', () => {
  it('CA-RF24-F44 si la tarjeta tiene pagos registrados (409) lo explica dentro del diálogo y la tarjeta sigue', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'No se puede eliminar una tarjeta que ya tiene compras registradas'),
    );

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByText(TEXT.withPayments)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.withPayments);
    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(
      screen.queryByText('No se puede eliminar una tarjeta que ya tiene compras registradas'),
    ).toBeNull();

    await fireEvent.press(button('Cancelar'));

    await withoutDialog();
    expect(hasVisa()).toBe(true);
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF24-F45 si la tarjeta ya estaba eliminada (404) cierra diálogo y hoja y regresa a "Mis tarjetas", sin aviso de error', async () => {
    await openDialog();
    deleteMock.mockImplementationOnce(async () => {
      server.items = server.items.filter((t) => t.id !== VISA_ID);
      throw new ApiError(404, 'Tarjeta no encontrada');
    });

    await fireEvent.press(button('Eliminar'));

    await withoutDialog();
    await withoutSheet();
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(getCard).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorDelete)).toBeNull();
    expect(screen.queryByText('Esta tarjeta ya no existe.')).toBeNull();
  });

  it('CA-RF24-F46 sin conexión avisa dentro del diálogo, "Eliminar" vuelve a estar disponible y la tarjeta sigue', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Eliminar')).toBeEnabled();
    expect(button('Cancelar')).toBeEnabled();
    expect(hasVisa()).toBe(true);
  });

  it.each([400, 500])(
    'CA-RF24-F46 ante un %s avisa dentro del diálogo, deja reintentar y la tarjeta sigue',
    async (status) => {
      await openDialog();
      deleteMock.mockRejectedValueOnce(new ApiError(status, 'x'));

      await fireEvent.press(button('Eliminar'));

      expect(await screen.findByText(TEXT.errorDelete)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorDelete);
      expect(screen.getByText(TEXT.dialog)).toBeOnTheScreen();
      expect(button('Eliminar')).toBeEnabled();
      expect(hasVisa()).toBe(true);

      await fireEvent.press(button('Eliminar'));

      await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
      await withoutDialog();
      await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    },
  );

  it('CA-RF24-F47 ante un 401 el diálogo no muestra un aviso de error propio', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Eliminar')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorDelete)).toBeNull();
  });
});

describe('Eliminar una tarjeta: accesibilidad y lenguaje (RNF-04, RNF-06)', () => {
  it('CA-RF24-F49 el diálogo se anuncia con su nombre y sus botones "Cancelar" y "Eliminar"', async () => {
    await openDialog();

    expect(screen.getByLabelText(TEXT.dialog)).toBeOnTheScreen();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(button('Eliminar')).toBeOnTheScreen();
  });

  it('CA-RF24-F50 el diálogo y sus avisos no usan términos técnicos ni contables', async () => {
    await openDialog();
    deleteMock.mockRejectedValueOnce(
      new ApiError(409, 'No se puede eliminar una tarjeta que ya tiene compras registradas'),
    );
    await fireEvent.press(button('Eliminar'));
    await screen.findByText(TEXT.withPayments);

    expect(textOfScreen()).not.toMatch(TECHNICAL);
  });
});

// criteria/08-codigos-de-error.md
describe('Eliminar una tarjeta: códigos de error', () => {
  async function fail(failure: Error) {
    await openDialog();
    deleteMock.mockRejectedValueOnce(failure);
    await fireEvent.press(button('Eliminar'));
  }
  const staysThere = () => {
    expect(dialogOpen()).toBe(true);
    expect(hasVisa()).toBe(true);
    expect(mockBack).not.toHaveBeenCalled();
  };

  it.each(['CARD_HAS_PURCHASES', 'CARD_HAS_PAYMENTS'])(
    'CA-RNF04-10 con %s explica que tiene compras o pagos y la tarjeta sigue',
    async (code) => {
      await fail(withCode(409, code, 'mensaje del servidor', 'acción del servidor'));

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.withPayments);
      expect(textOfScreen()).not.toContain('del servidor');
      expect(textOfScreen()).not.toMatch(CODES_AND_JARGON);
      staysThere();
    },
  );

  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA el diálogo se cierra sin aviso', async () => {
    await openDialog();
    deleteMock.mockImplementationOnce(async () => {
      server.items = server.items.filter((t) => t.id !== VISA_ID);
      throw withCode(404, 'CARD_NOT_FOUND');
    });

    await fireEvent.press(button('Eliminar'));

    await withoutDialog();
    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RNF04-15 una dirección que no existe no da la tarjeta por eliminada', async () => {
    await fail(routeNotFound());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    staysThere();
  });

  it('CA-RNF04-17 con ERROR_HTTP muestra el texto general y la tarjeta sigue', async () => {
    await fail(httpError());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorDelete);
    staysThere();
  });

  it('CA-RNF04-18 con un 409 sin texto propio muestra el message y el action, no que tiene compras', async () => {
    await fail(unknown());

    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGE_AND_ACTION);
    staysThere();
    expect(button('Eliminar')).toBeEnabled();
  });
});
