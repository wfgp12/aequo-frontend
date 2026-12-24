import Cards from '@/app/cards';
import {
  createCard,
  deleteCard,
  getCard,
  getProjection,
  listCards,
  updateCard,
} from '@/lib/api/cards';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AMEX, createServerOfCards, VISA } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import { button, VIEW_ALL } from './helpers/cards';
import { animations, hasBackdrop, openModals, settle, tapBackdrop } from './helpers/sheets';

// El fondo de las hojas de tarjetas (criteria/12-ajustes-iphone.md, CA-RF49-12, CA-RF49-16 y CA-RF49-17, issue #138):
// tocarlo cierra «Nueva tarjeta» y «Editar tarjeta»; el diálogo de confirmar la eliminación no se cierra tocando fuera.
// El backend se simula en el borde del adaptador de tarjetas.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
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

const DIALOG = '¿Eliminar esta tarjeta?';
const sheetOpen = () => screen.queryByLabelText('Alias', VIEW_ALL) !== null;

async function openNew() {
  jest.mocked(listCards).mockResolvedValue([AMEX]);
  await render(<Cards />);
  await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar tarjeta' }));
  await screen.findByText('Nueva tarjeta');
}

async function openEdit() {
  const server = createServerOfCards([VISA, AMEX]);
  jest.mocked(deleteCard).mockImplementation(async (id) => server.deleteMock(id));
  await showDetail({ server });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}

beforeEach(() => {
  [listCards, getCard, getProjection, createCard, updateCard, deleteCard].forEach((mock) =>
    jest.mocked(mock).mockReset(),
  );
});

describe('El fondo de las hojas de tarjetas', () => {
  it('CA-RF49-12 tocar el fondo de «Nueva tarjeta» la cierra sin guardar nada', async () => {
    await openNew();

    await tapBackdrop();

    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    expect(createCard).not.toHaveBeenCalled();
    expect(openModals()).toHaveLength(0);
  });

  it('CA-RF49-12 tocar el fondo de «Editar tarjeta» la cierra sin guardar y el detalle sigue ahí', async () => {
    await openEdit();

    await tapBackdrop();

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateCard).not.toHaveBeenCalled();
    expect(button('Editar tarjeta')).toBeOnTheScreen();
  });

  it('CA-RF49-17 la hoja «Nueva tarjeta» entra con la animación «fade»', async () => {
    await openNew();
    expect(animations()).toEqual(['fade']);
  });

  it('CA-RF49-17 la hoja «Editar tarjeta» entra con la animación «fade»', async () => {
    await openEdit();
    expect(animations()).toEqual(['fade']);
  });

  it('CA-RF49-16 el diálogo de eliminar la tarjeta no tiene fondo que lo cierre: sigue abierto y no elimina nada', async () => {
    await openEdit();
    await fireEvent.press(button('Eliminar tarjeta'));
    await screen.findByText(DIALOG);

    expect(hasBackdrop()).toBe(false);
    await settle();

    expect(screen.getByText(DIALOG)).toBeOnTheScreen();
    expect(deleteCard).not.toHaveBeenCalled();
  });
});
