import Cards from '@/app/cards';
import { ApiError } from '@/lib/api/client';
import { listCards, type Card } from '@/lib/api/cards';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AMEX_T, VISA_T } from './helpers/card-purchase';
import { button, pending, textOfScreen } from './helpers/cards';

// El botón "Avance en efectivo" de "Mis tarjetas" (criteria/05-compra-con-tarjeta.md, CA-RF28-F01). El backend se
// simula en el borde del adaptador (lib/api/cards); el recorrido real por el router está en
// integracion-avance-en-efectivo.test.tsx.
const mockPush = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: mockPush, navigate: mockNavigate }),
  // "Mis tarjetas" vuelve a pedir su lista al recuperar el foco (criteria/05-detalle-de-tarjeta.md, CA-RF30-F29)
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
}));

const listMock = jest.mocked(listCards);

const hasCashAdvance = () => screen.queryByRole('button', { name: 'Avance en efectivo' }) !== null;

/** A dónde pidió ir la pantalla, sea con `push` o con `navigate`, con texto o con objeto. */
const destinations = () =>
  [...mockPush.mock.calls, ...mockNavigate.mock.calls].map(([destination]) =>
    typeof destination === 'string' ? destination : (destination as { pathname: string }).pathname,
  );

beforeEach(() => {
  mockPush.mockClear();
  mockNavigate.mockClear();
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
});

describe('Mis tarjetas: avance en efectivo', () => {
  it('CA-RF28-F01 con tarjetas muestra, debajo de "+ Agregar tarjeta", el botón "Avance en efectivo"', async () => {
    await render(<Cards />);
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });

    expect(button('Avance en efectivo')).toBeOnTheScreen();
    const text = textOfScreen();
    expect(text.indexOf('+ Agregar tarjeta')).toBeLessThan(text.indexOf('Avance en efectivo'));
  });

  it('CA-RF28-F01 al tocarlo lleva a /avance-en-efectivo', async () => {
    await render(<Cards />);
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });

    await fireEvent.press(button('Avance en efectivo'));

    expect(destinations()).toEqual(['/cash-advance']);
  });

  it('CA-RF28-F01 mientras la lista carga el botón no se ve', async () => {
    const load = pending<Card[]>();
    listMock.mockReturnValue(load.promise);

    await render(<Cards />);

    expect(hasCashAdvance()).toBe(false);
    expect(screen.getByLabelText('Cargando tus tarjetas')).toBeOnTheScreen();

    await act(async () => load.resolvePromise([VISA_T]));

    expect(await screen.findByRole('button', { name: 'Avance en efectivo' })).toBeOnTheScreen();
  });

  it('CA-RF28-F01 si la lista falla el botón no se ve', async () => {
    listMock.mockRejectedValue(new ApiError(500, 'x'));

    await render(<Cards />);
    await screen.findByText('Reintentar');

    expect(hasCashAdvance()).toBe(false);
  });

  it('CA-RF28-F01 si no hay tarjetas el botón no se ve (sí "+ Agregar tarjeta")', async () => {
    listMock.mockResolvedValue([]);

    await render(<Cards />);
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });

    expect(hasCashAdvance()).toBe(false);
  });

  it('CA-RF28-F01 el botón no cambia lo demás de la lista: una fila por tarjeta y "+ Agregar tarjeta"', async () => {
    await render(<Cards />);
    await screen.findByRole('button', { name: '+ Agregar tarjeta' });

    // CAMBIA con el paquete #131 (D11): el nombre de la fila suma la deuda de la tarjeta (las tarjetas de estas pruebas, AMEX_T y VISA_T, no deben nada).
    expect(
      screen.getByRole('button', { name: 'Amex, Tasa 24,21 % E.A., Deuda $ 0' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 0',
      }),
    ).toBeOnTheScreen();
    expect(destinations()).toEqual([]);
  });
});
