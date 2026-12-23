import Cards from '@/app/cards';
import { registerSessionHandler } from '@/lib/api/authenticated';
import {
  createCard,
  deleteCard,
  getCard,
  getProjection,
  listCards,
  type Card,
} from '@/lib/api/cards';
import { ApiError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { AMEX, createServerOfCards, VISA } from './helpers/cards-data';
import { button, pending, textOfScreen, textsInOrder } from './helpers/cards';
import { returnOnFocus } from './helpers/router-mock';

// «Deuda total en tarjetas» arriba de «Mis tarjetas» (criteria/05-card-debt.md, CA-RF48-F16 a F21). Las tarjetas se
// simulan en el borde del adaptador de tarjetas; el resumen de deuda llega por `fetch` (GET /debt-summary), con una
// sesión activa, como en las pruebas de los adaptadores.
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
const fetchMock = jest.fn();
const onSessionRejected = jest.fn();

const LABEL = 'Deuda total en tarjetas';
const LOADING = 'Cargando la deuda de tus tarjetas';
const FAILED = 'No pudimos cargar tu deuda en tarjetas.';
const SUMMARY = { cards: 2428233.68186937, loans: 2820000, total: 5248233.68186937 };

function response(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body };
}
const failure = (status: number) =>
  response(status, {
    message: 'Error interno del servidor',
    code: 'INTERNAL_ERROR',
    statusCode: status,
  });

type Reply = () => unknown | Promise<unknown>;
/** El backend del resumen de deuda: cada pedido a /debt-summary responde lo que diga `reply` en ese momento. */
function serveDebt(reply: Reply) {
  fetchMock.mockImplementation(async (url: string) => {
    if (new URL(url).pathname !== '/debt-summary') return response(404, { message: 'no simulado' });
    return reply();
  });
}
const debtRequests = () =>
  fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === '/debt-summary');

async function show(cards: Card[] = [VISA, AMEX]) {
  const server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(async (data) => server.createMock(data));
  await render(<Cards />);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
  return server;
}
/** El texto que sigue al título «Deuda total en tarjetas» (su monto). */
const amountOfTotal = () => {
  const texts = textsInOrder();
  return texts[texts.indexOf(LABEL) + 1];
};

const setWidth = (width: number) => {
  const metrics = { width, height: 900, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

beforeEach(() => {
  mockPush.mockClear();
  listMock.mockReset().mockResolvedValue([]);
  createMock.mockReset();
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  jest.mocked(deleteCard).mockReset();
  fetchMock.mockReset();
  onSessionRejected.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  registerSessionHandler({
    getSession: () => ({ accessToken: 'jwt-vigente', expiresAt: Date.now() + 60_000 }),
    onSessionRejected,
  });
  serveDebt(() => response(200, SUMMARY));
  setWidth(360);
});
afterAll(() => {
  registerSessionHandler(null);
  setWidth(360);
});

describe('Mis tarjetas: el total de la deuda', () => {
  it('CA-RF48-F16 muestra «Deuda total en tarjetas» con solo las tarjetas, redondeado al peso, arriba de la primera fila, y lo pide una vez', async () => {
    await show();

    expect(await screen.findByText(LABEL)).toBeOnTheScreen();
    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    const texts = textsInOrder();
    expect(texts.indexOf(LABEL)).toBeLessThan(texts.indexOf('Amex'));
    expect(screen.queryByText('$ 2.820.000')).toBeNull();
    expect(screen.queryByText('$ 5.248.234')).toBeNull();
    expect(debtRequests()).toHaveLength(1);
    const [, init] = debtRequests()[0];
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-vigente');
    expect(init.headers).not.toHaveProperty('Idempotency-Key');
  });

  it('CA-RF48-F16 con cero pesos muestra «$ 0»', async () => {
    serveDebt(() => response(200, { cards: 0, loans: 0, total: 0 }));
    await show();

    await screen.findByText(LABEL);

    await waitFor(() => expect(amountOfTotal()).toBe('$ 0'));
  });

  it('CA-RF48-F16 en escritorio va en la cabecera, después del título y antes de «+ Agregar tarjeta»', async () => {
    setWidth(1280);
    await show();

    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    const text = textOfScreen();
    const add = text.search(/Agregar tarjeta/);
    expect(add).toBeGreaterThan(-1);
    expect(text.indexOf('Mis tarjetas')).toBeLessThan(text.indexOf(LABEL));
    expect(text.indexOf(LABEL)).toBeLessThan(add);
    expect(add).toBeLessThan(text.indexOf('Amex'));
  });

  it.each([
    ['móvil', 360],
    ['escritorio', 1280],
  ])('CA-RF48-F16 en %s el botón de agregar lleva un solo «+» (D14)', async (_screen, width) => {
    setWidth(width);
    await show();

    expect(button('+ Agregar tarjeta')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(/\+\s*\+/);
  });

  it('CA-RF48-F17 mientras el total tarda, las filas ya se ven y el lugar del total muestra un indicador', async () => {
    const wait = pending<unknown>();
    serveDebt(() => wait.promise);
    await show();

    expect(await screen.findByText('Amex')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(await screen.findByLabelText(LOADING)).toBeOnTheScreen();
    expect(screen.queryByText('$ 2.428.234')).toBeNull();

    await act(async () => wait.resolvePromise(response(200, SUMMARY)));

    expect(screen.queryByLabelText(LOADING)).toBeNull();
    expect(amountOfTotal()).toBe('$ 2.428.234');
  });

  it.each([
    ['un error del servidor (500)', () => failure(500)],
    ['un rechazo del backend (400)', () => failure(400)],
    [
      'sin conexión',
      () => {
        throw new TypeError('Network request failed');
      },
    ],
  ])(
    'CA-RF48-F18 si el total falla por %s deja las filas, avisa en su lugar y «Reintentar» lo pide otra vez',
    async (_case, broken) => {
      serveDebt(broken as Reply);
      await show();

      expect(await screen.findByText(FAILED)).toBeOnTheScreen();
      expect(screen.getByText('Amex')).toBeOnTheScreen();
      expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
      expect(screen.queryByText(/Error interno|INTERNAL_ERROR|Network request/)).toBeNull();
      expect(
        screen.queryByText('Todavía no tienes tarjetas. Agrega la primera para empezar.'),
      ).toBeNull();
      expect(screen.getAllByRole('button', { name: 'Reintentar' })).toHaveLength(1);
      const cardsRequested = listMock.mock.calls.length;
      serveDebt(() => response(200, SUMMARY));

      await fireEvent.press(button('Reintentar'));

      await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
      expect(debtRequests()).toHaveLength(2);
      expect(listMock).toHaveBeenCalledTimes(cardsRequested);
      expect(screen.queryByText(FAILED)).toBeNull();
    },
  );

  it('CA-RF48-F18 un 401 en el total no tiene aviso propio (ni alerta ni «Reintentar») y no oculta las filas', async () => {
    serveDebt(() => response(401, { message: 'x', code: 'INVALID_SESSION', statusCode: 401 }));
    await show();

    await waitFor(() => expect(onSessionRejected).toHaveBeenCalled());
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
  });

  it('CA-RF48-F19 al volver a la pantalla se pide el total otra vez y se ve el monto nuevo, sin el viejo', async () => {
    await show();
    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    serveDebt(() => response(200, { cards: 1500000, loans: 0, total: 1500000 }));

    await returnOnFocus();

    await waitFor(() => expect(amountOfTotal()).toBe('$ 1.500.000'));
    expect(debtRequests()).toHaveLength(2);
    expect(screen.queryByText('$ 2.428.234')).toBeNull();
  });

  it('CA-RF48-F19 mientras se vuelve a pedir el total se sigue viendo el anterior, sin indicador, y se reemplaza al llegar', async () => {
    await show();
    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    const second = pending<unknown>();
    serveDebt(() => second.promise);

    await returnOnFocus();

    expect(debtRequests()).toHaveLength(2);
    expect(amountOfTotal()).toBe('$ 2.428.234');
    expect(screen.queryByLabelText(LOADING)).toBeNull();

    await act(async () =>
      second.resolvePromise(response(200, { cards: 1500000, loans: 0, total: 1500000 })),
    );

    expect(amountOfTotal()).toBe('$ 1.500.000');
    expect(screen.queryByText('$ 2.428.234')).toBeNull();
  });

  it('CA-RF48-F19 una respuesta atrasada del total no pisa la más nueva', async () => {
    const first = pending<unknown>();
    serveDebt(() => first.promise);
    await show();
    serveDebt(() => response(200, { cards: 1500000, loans: 0, total: 1500000 }));
    await returnOnFocus();
    await waitFor(() => expect(amountOfTotal()).toBe('$ 1.500.000'));

    await act(async () => first.resolvePromise(response(200, SUMMARY)));

    expect(amountOfTotal()).toBe('$ 1.500.000');
    expect(screen.queryByText('$ 2.428.234')).toBeNull();
    expect(debtRequests()).toHaveLength(2);
  });

  it('CA-RF48-F19 al crear la primera tarjeta desde la lista vacía, se pide el total y se muestra', async () => {
    await show([]);
    expect(debtRequests()).toHaveLength(0);
    await fireEvent.press(button('+ Agregar tarjeta'));
    await screen.findByText('Nueva tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');

    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    expect(debtRequests()).toHaveLength(1);
  });

  it('CA-RF48-F19 al crear una tarjeta se pide el total otra vez y se ve el monto nuevo', async () => {
    await show([AMEX]);
    await waitFor(() => expect(amountOfTotal()).toBe('$ 2.428.234'));
    await fireEvent.press(button('+ Agregar tarjeta'));
    await screen.findByText('Nueva tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');
    serveDebt(() => response(200, { cards: 3000000, loans: 0, total: 3000000 }));

    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(amountOfTotal()).toBe('$ 3.000.000'));
    expect(debtRequests()).toHaveLength(2);
  });

  it.each([
    ['sin tarjetas', () => listMock.mockResolvedValue([])],
    [
      'con un fallo al pedir las tarjetas',
      () => listMock.mockRejectedValue(new ApiError(500, 'x')),
    ],
  ])('CA-RF48-F20 %s no muestra el total y no lo pide', async (_case, setUp) => {
    setUp();
    await render(<Cards />);
    await waitFor(() => expect(listMock).toHaveBeenCalled());
    await act(async () => {});

    expect(screen.queryByText(LABEL)).toBeNull();
    expect(screen.queryByLabelText(LOADING)).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(debtRequests()).toHaveLength(0);
  });

  it('CA-RF48-F21 mientras el total tarda, tocar una fila abre su detalle y «Avance en efectivo» sigue ahí', async () => {
    const wait = pending<unknown>();
    serveDebt(() => wait.promise);
    await show();
    await screen.findByLabelText(LOADING);

    await fireEvent.press(button('Amex, Tasa 24,21 % E.A., Deuda $ 650.000'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/cards/[id]',
      params: { id: AMEX.id, name: 'Amex' },
    });
    expect(button('Avance en efectivo')).toBeOnTheScreen();
    await act(async () => wait.resolvePromise(response(200, SUMMARY)));
  });

  it('CA-RF48-F21 si el total falla, el único aviso es el del total y el resto funciona', async () => {
    serveDebt(() => failure(500));
    await show();

    await screen.findByText(FAILED);

    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(button('Avance en efectivo')).toBeOnTheScreen();
    await fireEvent.press(button('Visa Bancolombia, Tasa 29,21 % E.A., Deuda $ 1.234.568'));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});
