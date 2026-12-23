import { getCard, getProjection, listCardPayments } from '@/lib/api/cards';
import { ApiError } from '@/lib/api/client';
import { useCardDetail } from '@/lib/hooks/use-card-detail';
import { currentMonth } from '@/lib/utils/dates';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { EMPTY } from './helpers/card-detail';
import { VISA, VISA_ID } from './helpers/cards-data';
import { returnOnFocus } from './helpers/router-mock';
import { pending } from './helpers/cards';

// El detalle de una tarjeta, directo sobre el hook (criteria/05-card-debt.md, CA-RF48-F26, F27, F31 y F32): qué pide
// y cuándo lo repite. El backend se simula en el borde del adaptador; `returnOnFocus` hace volver a la pantalla.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  getCard: jest.fn(),
  getProjection: jest.fn(),
  listCardPayments: jest.fn(),
}));

const cardMock = jest.mocked(getCard);
const projectionMock = jest.mocked(getProjection);
const paymentsMock = jest.mocked(listCardPayments);
const MONTH = currentMonth();
const NEXT_MONTH = '2099-01';
const NEW_DEBT = { ...VISA, totalDebt: 934567.89 };

const show = async () => {
  const hook = await renderHook(() => useCardDetail(VISA_ID));
  await waitFor(() => expect(hook.result.current.card).not.toBeNull());
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
};
const callsOf = () =>
  [cardMock, projectionMock, paymentsMock].map((mock) => mock.mock.calls.length);

beforeEach(() => {
  cardMock.mockReset().mockResolvedValue({ ...VISA });
  projectionMock.mockReset().mockImplementation(async (_id, month) => ({ ...EMPTY, month }));
  paymentsMock.mockReset().mockResolvedValue([]);
});

describe('useCardDetail', () => {
  it('CA-RF48-F22 al montar pide la tarjeta, la proyección y los pagos del mes de hoy, una vez cada uno', async () => {
    const { result } = await show();

    expect(cardMock).toHaveBeenCalledWith(VISA_ID);
    expect(projectionMock).toHaveBeenCalledWith(VISA_ID, MONTH);
    expect(paymentsMock).toHaveBeenCalledWith(VISA_ID, MONTH);
    expect(callsOf()).toEqual([1, 1, 1]);
    expect(result.current.month).toBe(MONTH);
    expect(result.current.card).toEqual(VISA);
    expect(result.current.failure).toBeNull();
  });

  it('CA-RF48-F26 «reloadAfterPayment» vuelve a pedir la tarjeta, la proyección y los pagos, y muestra la deuda nueva', async () => {
    const { result } = await show();
    cardMock.mockResolvedValue({ ...NEW_DEBT });

    await act(async () => result.current.reloadAfterPayment());

    await waitFor(() => expect(result.current.card?.totalDebt).toBe(934567.89));
    expect(callsOf()).toEqual([2, 2, 2]);
    expect(projectionMock).toHaveBeenLastCalledWith(VISA_ID, MONTH);
    expect(paymentsMock).toHaveBeenLastCalledWith(VISA_ID, MONTH);
  });

  it('CA-RF48-F27 «reloadCard» vuelve a pedir solo la tarjeta', async () => {
    const { result } = await show();
    cardMock.mockResolvedValue({ ...NEW_DEBT });

    await act(async () => result.current.reloadCard());

    await waitFor(() => expect(result.current.card?.totalDebt).toBe(934567.89));
    expect(callsOf()).toEqual([2, 1, 1]);
  });

  it('CA-RF48-F31 al recuperar el foco vuelve a pedir también la tarjeta, mantiene la anterior mientras llega y la reemplaza', async () => {
    const { result } = await show();
    const second = pending<typeof VISA>();
    cardMock.mockReturnValueOnce(second.promise);

    await returnOnFocus();

    expect(callsOf()).toEqual([2, 2, 2]);
    expect(result.current.card).toEqual(VISA);
    expect(result.current.loading).toBe(false);

    await act(async () => second.resolvePromise({ ...NEW_DEBT }));

    expect(result.current.card?.totalDebt).toBe(934567.89);
  });

  it('CA-RF48-F31 si la tarjeta falla al volver, no deja la vieja: da el aviso con reintento', async () => {
    const { result } = await show();
    cardMock.mockRejectedValue(new ApiError(500, 'Error interno del servidor'));

    await returnOnFocus();

    await waitFor(() =>
      expect(result.current.failure).toEqual(expect.objectContaining({ retry: true })),
    );
    expect(result.current.card).toBeNull();
  });

  it('CA-RF48-F32 una respuesta atrasada de la tarjeta no pisa la más nueva', async () => {
    const first = pending<typeof VISA>();
    cardMock.mockReturnValueOnce(first.promise);
    const { result } = await renderHook(() => useCardDetail(VISA_ID));
    cardMock.mockResolvedValue({ ...NEW_DEBT });
    await returnOnFocus();
    await waitFor(() => expect(result.current.card?.totalDebt).toBe(934567.89));

    await act(async () => first.resolvePromise({ ...VISA }));

    expect(result.current.card?.totalDebt).toBe(934567.89);
  });

  it('CA-RF30-F13 al cambiar de mes pide la proyección y los pagos de ese mes, y no la tarjeta', async () => {
    const { result } = await show();

    await act(async () => result.current.changeMonth(NEXT_MONTH));

    await waitFor(() => expect(projectionMock).toHaveBeenLastCalledWith(VISA_ID, NEXT_MONTH));
    expect(paymentsMock).toHaveBeenLastCalledWith(VISA_ID, NEXT_MONTH);
    expect(callsOf()).toEqual([1, 2, 2]);
    expect(result.current.month).toBe(NEXT_MONTH);
  });

  it('CA-RF30-F20 «retry» repite solo la consulta que falló', async () => {
    projectionMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    const { result } = await renderHook(() => useCardDetail(VISA_ID));
    await waitFor(() => expect(result.current.failure).not.toBeNull());

    await act(async () => result.current.retry());

    await waitFor(() => expect(result.current.failure).toBeNull());
    expect(callsOf()).toEqual([1, 2, 1]);
    expect(result.current.projection).not.toBeNull();
  });

  it('CA-RF30-F19 si la tarjeta ya no existe (404) ese fallo pesa más que los demás y no ofrece reintento', async () => {
    cardMock.mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada', 'CARD_NOT_FOUND'));
    projectionMock.mockRejectedValue(new ApiError(500, 'x'));

    const { result } = await renderHook(() => useCardDetail(VISA_ID));

    await waitFor(() => expect(result.current.failure).not.toBeNull());
    expect(result.current.failure?.retry).toBe(false);
  });
});
