import Cards from '@/app/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createCard, listCards, type Card } from '@/lib/api/cards';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { AMEX, createServerOfCards, VISA } from './helpers/cards-data';
import { button, NETWORK, pending, switchItem, textOfScreen, UUID } from './helpers/cards';
import { expectInWindow } from './helpers/feedback';

// Escritorio de «Mis tarjetas»: lista + panel de agregar (criteria/05-tarjetas-escritorio.md, CA-RNF05-83 a 91, issue
// #112). Como en cards-list.test.tsx y cards-save.test.tsx, con el backend simulado en el borde del adaptador; el
// ancho de la ventana se cambia con `Dimensions`. No se prueban medidas ni colores.
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush }),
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

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

/** Hay una ventana modal en pantalla (la hoja de «Nueva tarjeta»). */
type Rendered = { type: string; children?: (Rendered | string)[] | null };
const hasModal = () => {
  const visit = (node: Rendered | string | null | undefined): boolean =>
    typeof node === 'object' && node !== null
      ? node.type === 'Modal' || (node.children ?? []).some(visit)
      : false;
  const tree = screen.toJSON() as Rendered | Rendered[] | null;
  return [tree].flat().some(visit);
};

const TEXT = {
  loading: 'Cargando tus tarjetas',
  errorLoad: 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
  empty: 'Todavía no tienes tarjetas. Agrega la primera para empezar.',
};
const ADD = '+ Agregar tarjeta';
const fieldAlias = () => screen.getByLabelText('Alias');
const fieldRate = () => screen.getByLabelText('Tasa de interés E.A.');
const panelNew = () => screen.queryByText('Nueva tarjeta');

let server: ReturnType<typeof createServerOfCards>;

async function show(cards: Card[] = [VISA, AMEX]) {
  server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(async (data) => server.createMock(data));
  await render(<Cards />);
  await screen.findByRole('button', { name: ADD });
}

async function openPanel() {
  await fireEvent.press(button(ADD));
  await screen.findByText('Nueva tarjeta');
  // En escritorio el panel no es una ventana modal (D3)
  expect(hasModal()).toBe(false);
}

beforeEach(() => {
  setWidth(DESKTOP);
  mockPush.mockClear();
  listMock.mockReset().mockResolvedValue([]);
  createMock.mockReset();
});
afterAll(() => setWidth(MOBILE));

describe('Tarjetas en escritorio: lista', () => {
  it('CA-RNF05-83 sin panel se ve la cabecera y la lista; «+ Agregar tarjeta» una sola vez y antes de las tarjetas', async () => {
    await show();

    expect(screen.getByText('Mis tarjetas')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: ADD })).toHaveLength(1);
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 24,21 % E.A.')).toBeOnTheScreen();
    const text = textOfScreen();
    expect(text.indexOf('Mis tarjetas')).toBeLessThan(text.indexOf(ADD));
    expect(text.indexOf(ADD)).toBeLessThan(text.indexOf('Visa Bancolombia'));
    expect(text.indexOf(ADD)).toBeLessThan(text.indexOf('Amex'));
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf('Avance en efectivo'));
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('Avance en efectivo'));
    expect(button('Avance en efectivo')).toBeOnTheScreen();
    expect(panelNew()).toBeNull();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-84 sin tarjetas invita a agregar la primera y no hay «Avance en efectivo»', async () => {
    await show([]);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: ADD })).toHaveLength(1);
    expect(screen.queryByText(/^Tasa /)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Avance en efectivo' })).toBeNull();
  });

  it('CA-RNF05-85 tocar una tarjeta abre su detalle y «Avance en efectivo» navega a su pantalla', async () => {
    await show();

    // CAMBIA con el paquete #131 (D11): el nombre de la fila suma la deuda de la tarjeta.
    await fireEvent.press(button('Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 1.234.568'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/cards/[id]',
      params: { id: VISA.id, name: VISA.name },
    });
    expect(panelNew()).toBeNull();
    expect(hasModal()).toBe(false);

    mockPush.mockClear();
    await fireEvent.press(button('Avance en efectivo'));

    expect(mockPush).toHaveBeenCalledWith('/cash-advance');
  });
});

describe('Tarjetas en escritorio: panel «Nueva tarjeta»', () => {
  it('CA-RNF05-86 «+ Agregar tarjeta» abre el panel con los campos vacíos, sin ventana modal', async () => {
    await show();

    await openPanel();

    expect(fieldAlias()).toHaveDisplayValue('');
    expect(fieldRate()).toHaveDisplayValue('');
    expect(switchItem('Compras a 1 cuota sin intereses')).not.toBeChecked();
    expect(button('Guardar tarjeta')).toBeOnTheScreen();
    expect(button('Cerrar')).toBeOnTheScreen();
    // La lista sigue a la vista
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-87 «Cerrar» oculta el panel sin crear nada y al abrirlo de nuevo está vacío', async () => {
    await show();
    await openPanel();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');
    await fireEvent.changeText(fieldRate(), '29,21');

    await fireEvent.press(button('Cerrar'));

    await waitFor(() => expect(panelNew()).toBeNull());
    expect(createMock).not.toHaveBeenCalled();
    await openPanel();
    expect(fieldAlias()).toHaveDisplayValue('');
    expect(fieldRate()).toHaveDisplayValue('');
  });

  it('CA-RNF05-88 crear envía el cuerpo de siempre con una clave, cierra el panel y la lista muestra la tarjeta una sola vez', async () => {
    await show([AMEX]);
    await openPanel();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');
    await fireEvent.changeText(fieldRate(), '29,21');

    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      { name: 'Visa Oro', effectiveAnnualRate: 0.2921, interestFreeSingleInstallment: false },
      expect.stringMatching(UUID),
    );
    await waitFor(() => expect(panelNew()).toBeNull());
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText('Visa Oro')).toHaveLength(1);
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-89 con el alias vacío avisa, deja el panel abierto y no llama al backend', async () => {
    await show();
    await openPanel();
    await fireEvent.changeText(fieldRate(), '29,21');

    await fireEvent.press(button('Guardar tarjeta'));

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(panelNew()).toBeOnTheScreen();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RNF05-89 si no hay conexión al crear, el panel sigue abierto con el aviso y lo escrito', async () => {
    await show();
    await openPanel();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');
    await fireEvent.changeText(fieldRate(), '29,21');
    createMock.mockReset().mockRejectedValue(new NetworkError());

    await fireEvent.press(button('Guardar tarjeta'));

    await expectInWindow(NETWORK);
    expect(panelNew()).toBeOnTheScreen();
    expect(fieldAlias()).toHaveDisplayValue('Visa Oro');
    expect(fieldRate()).toHaveDisplayValue('29,21');
  });
});

describe('Tarjetas en escritorio: estados de la lista', () => {
  it('CA-RNF05-90 mientras carga se ve el indicador y ningún panel', async () => {
    const load = pending<Card[]>();
    listMock.mockReturnValueOnce(load.promise);

    await render(<Cards />);

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(panelNew()).toBeNull();
    await act(async () => load.resolvePromise([VISA]));
    expect(await screen.findByText('Visa Bancolombia')).toBeOnTheScreen();
  });

  it('CA-RNF05-90 si la consulta falla se ve el aviso y «Reintentar» vuelve a consultar y muestra la lista', async () => {
    listMock.mockRejectedValueOnce(new ApiError(500, 'x')).mockResolvedValueOnce([VISA]);
    await render(<Cards />);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(panelNew()).toBeNull();
    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(2);
  });
});

describe('Tarjetas en móvil: no cambia', () => {
  it('CA-RNF05-91 el botón punteado está una sola vez después de las tarjetas y abre la hoja modal', async () => {
    setWidth(MOBILE);
    await show();

    expect(screen.getAllByRole('button', { name: ADD })).toHaveLength(1);
    const text = textOfScreen();
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf(ADD));
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf(ADD));
    expect(text.indexOf(ADD)).toBeLessThan(text.indexOf('Avance en efectivo'));

    await fireEvent.press(button(ADD));

    expect(await screen.findByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(hasModal()).toBe(true);
  });
});
