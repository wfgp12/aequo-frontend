import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { button, pending } from './helpers/cards';
import { createServerOfCards } from './helpers/cards-data';
import {
  cardRequested,
  EMPTY,
  flat,
  hasButton,
  leaveToday,
  monthsOfPaymentsRequested,
  monthsRequested,
  next,
  projectionOf,
  renderDetail,
  serveDetail,
  setToday,
  showDetail,
  VISA,
  VISA_ID,
} from './helpers/card-detail';
import { resetRouter, returnOnFocus, router } from './helpers/router-mock';
import { ApiError } from '@/lib/api/client';

// «Ver compras» en el detalle de la tarjeta (criteria/19-compras-con-tarjeta.md, CA-RF33-01 y 27). Hoy es el 19 de
// noviembre de 2026; el backend se simula en el borde del adaptador.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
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

const VIEW = 'Ver compras';
const ROUTE = {
  pathname: '/cards/[id]/purchases',
  params: { id: VISA_ID, name: 'Visa Bancolombia' },
};

beforeEach(() => {
  setToday();
  resetRouter();
  serveDetail();
});
afterEach(() => leaveToday());

describe('Detalle de la tarjeta: «Ver compras»', () => {
  it('CA-RF33-01 lleva a las compras de la tarjeta, una sola vez aunque se toque dos veces', async () => {
    await showDetail();
    const view = button(VIEW);

    await fireEvent.press(view);
    await fireEvent.press(view);

    expect(router.push.mock.calls).toEqual([[ROUTE]]);
  });

  it('CA-RF33-01 al volver de la lista, «Ver compras» navega otra vez', async () => {
    await showDetail();
    await fireEvent.press(button(VIEW));

    await returnOnFocus();
    // Pasado el margen que protege del doble toque
    await act(() => new Promise((resolve) => setTimeout(resolve, 1100)));
    await fireEvent.press(button(VIEW));

    expect(router.push.mock.calls).toEqual([[ROUTE], [ROUTE]]);
  });

  it('CA-RF33-01 está aunque la tarjeta no tenga compras', async () => {
    await showDetail({ projection: () => EMPTY });

    expect(button(VIEW)).toBeOnTheScreen();
  });

  it('CA-RF33-01 no se ve mientras cargan los datos de la tarjeta y aparece al llegar', async () => {
    const answer = pending<typeof VISA>();
    cardRequested().mockReturnValue(answer.promise);
    await renderDetail();

    expect(hasButton(VIEW)).toBe(false);
    await act(async () => answer.resolvePromise(VISA));

    expect(button(VIEW)).toBeOnTheScreen();
  });

  it('CA-RF33-01 no se ve si la tarjeta ya no existe', async () => {
    // Primero existe, para que la prueba no pase solo porque el botón todavía no está
    await showDetail();
    expect(button(VIEW)).toBeOnTheScreen();
    cardRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));

    await returnOnFocus();

    await screen.findByText('Esta tarjeta ya no existe.');
    expect(hasButton(VIEW)).toBe(false);
  });

  it('CA-RF33-27 al volver de la lista se piden de nuevo la tarjeta, el mes visto y sus pagos, y se ve lo nuevo', async () => {
    const server = createServerOfCards([VISA]);
    let total = 346270;
    await showDetail({ server, projection: (period) => projectionOf(period, { total }) });
    await fireEvent.press(next());
    await screen.findByText('Pagas en diciembre 2026');
    await fireEvent.press(button(VIEW));

    // Lo que cambió en la lista: la deuda, el próximo pago y las cifras del mes
    server.items[0] = {
      ...server.items[0],
      totalDebt: 500000,
      nextPayment: { amount: 90000, date: '2026-12-05' },
    };
    total = 90000;
    await returnOnFocus();

    await waitFor(() => expect(flat()).toContain('$ 500.000'));
    expect(flat()).toContain('5 de diciembre');
    expect(flat()).toContain('$ 90.000');
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(monthsRequested()).toEqual(['2026-11', '2026-12', '2026-12']);
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-12', '2026-12']);
  });
});
