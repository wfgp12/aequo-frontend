import type { Card } from '@/lib/api/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getDebtSummary } from '@/lib/api/debt-summary';
import { useCardDebt } from '@/lib/hooks/use-card-debt';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { VISA, AMEX } from './helpers/cards-data';
import { pending } from './helpers/cards';

// El total de la deuda en tarjetas de «Mis tarjetas», directo sobre el hook (criteria/05-card-debt.md, CA-RF48-F16 a
// F19): qué pide, cuándo lo repite, qué se ve mientras llega lo nuevo y cómo falla. El backend se simula en el borde
// del adaptador.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: jest.fn() }));

const debtMock = jest.mocked(getDebtSummary);
const summary = (cards: number) => ({ cards, loans: 0, total: cards });
const FAILED = 'No pudimos cargar tu deuda en tarjetas.';

const show = (initial: Card[] = [VISA]) =>
  renderHook(({ cards }: { cards: Card[] }) => useCardDebt(cards), {
    initialProps: { cards: initial },
  });

beforeEach(() => debtMock.mockReset().mockResolvedValue(summary(2428233.68)));

describe('useCardDebt', () => {
  it('CA-RF48-F16 al montar pide el resumen una vez, carga y entrega las tres cifras tal cual', async () => {
    const answer = pending<ReturnType<typeof summary>>();
    debtMock.mockReturnValueOnce(answer.promise);
    const { result } = await show();

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    await act(async () => answer.resolvePromise(summary(2428233.68)));
    await waitFor(() => expect(result.current.data).toEqual(summary(2428233.68)));
    expect(result.current.loading).toBe(false);
    expect(result.current.failure).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-F19 con la misma lista (misma referencia) no lo vuelve a pedir', async () => {
    const cards = [VISA, AMEX];
    const { result, rerender } = await show(cards);
    await waitFor(() => expect(result.current.data).not.toBeNull());

    await rerender({ cards });
    await rerender({ cards });

    expect(debtMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-F19 con una lista nueva (otra referencia, aunque igual) lo vuelve a pedir', async () => {
    const { result, rerender } = await show([VISA]);
    await waitFor(() => expect(result.current.data).not.toBeNull());
    debtMock.mockResolvedValue(summary(1500000));

    await rerender({ cards: [VISA] });

    await waitFor(() => expect(result.current.data).toEqual(summary(1500000)));
    expect(debtMock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF48-F19 mientras llega el monto nuevo mantiene el anterior, sin indicador, y lo reemplaza al llegar', async () => {
    const { result, rerender } = await show([VISA]);
    await waitFor(() => expect(result.current.data).toEqual(summary(2428233.68)));
    const second = pending<ReturnType<typeof summary>>();
    debtMock.mockReturnValueOnce(second.promise);

    await rerender({ cards: [VISA, AMEX] });

    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual(summary(2428233.68));
    expect(result.current.loading).toBe(false);

    await act(async () => second.resolvePromise(summary(3000000)));

    expect(result.current.data).toEqual(summary(3000000));
  });

  it('CA-RF48-F19 una respuesta atrasada no pisa la más nueva', async () => {
    const first = pending<ReturnType<typeof summary>>();
    debtMock.mockReturnValueOnce(first.promise);
    const { result, rerender } = await show([VISA]);
    debtMock.mockResolvedValue(summary(1500000));
    await rerender({ cards: [VISA, AMEX] });
    await waitFor(() => expect(result.current.data).toEqual(summary(1500000)));

    await act(async () => first.resolvePromise(summary(9999999)));

    expect(result.current.data).toEqual(summary(1500000));
    expect(debtMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['un error del servidor (500)', new ApiError(500, 'Error interno del servidor')],
    ['un rechazo del backend (400)', new ApiError(400, 'creditLimit must be a number')],
    ['un 404', new ApiError(404, 'no existe', 'NOT_FOUND')],
    ['falta de conexión', new NetworkError()],
    ['un error cualquiera', new TypeError('boom')],
  ])(
    'CA-RF48-F18 si falla por %s da el mismo aviso corto y se puede reintentar, sin texto técnico',
    async (_case, error) => {
      debtMock.mockRejectedValue(error);

      const { result } = await show();

      await waitFor(() => expect(result.current.failure).toEqual({ message: FAILED, retry: true }));
      expect(result.current.data).toBeNull();
      expect(result.current.loading).toBe(false);
    },
  );

  it('CA-RF48-F18 un 401 no da aviso propio (la sesión ya se cerró)', async () => {
    debtMock.mockRejectedValue(new ApiError(401, 'Sesión inválida', 'INVALID_SESSION'));

    const { result } = await show();
    await act(async () => {});

    expect(result.current.failure).toBeNull();
    expect(result.current.data).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-F18 «reload» pide una sola vez más y, tras un fallo, vuelve a cargar hasta tener el monto', async () => {
    debtMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    const { result } = await show();
    await waitFor(() => expect(result.current.failure).not.toBeNull());

    await act(async () => result.current.reload());

    await waitFor(() => expect(result.current.data).toEqual(summary(2428233.68)));
    expect(result.current.failure).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF48-F18 «reload» con datos a la vista los mantiene mientras llega lo nuevo', async () => {
    const { result } = await show();
    await waitFor(() => expect(result.current.data).not.toBeNull());
    const second = pending<ReturnType<typeof summary>>();
    debtMock.mockReturnValueOnce(second.promise);

    await act(async () => result.current.reload());

    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual(summary(2428233.68));
    expect(result.current.loading).toBe(false);
    await act(async () => second.resolvePromise(summary(5)));
    expect(result.current.data).toEqual(summary(5));
  });
});
