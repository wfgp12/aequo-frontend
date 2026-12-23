import { ApiError, NetworkError } from '@/lib/api/client';
import { getDebtSummary, type DebtSummary } from '@/lib/api/debt-summary';
import { useDebtSummary } from '@/lib/hooks/use-debt-summary';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { pending } from './helpers/cards';
import { DEBT, TEXT_DEBT } from './helpers/debt-summary';
import { returnOnFocus } from './helpers/router-mock';

// La deuda total del Inicio y de Reportes, directo sobre el hook (criteria/11-deuda-inicio-reportes.md, CA-RF48-G01 a
// G04): qué pide, cuándo lo repite y cómo falla. El backend se simula en el borde del adaptador; `returnOnFocus` hace
// volver a la pantalla.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: jest.fn() }));

const debtMock = jest.mocked(getDebtSummary);
const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const OTHER: DebtSummary = { cards: 1500000, loans: 0, total: 1500000 };
const show = () => renderHook(() => useDebtSummary());

beforeEach(() => debtMock.mockReset().mockResolvedValue(DEBT));

describe('useDebtSummary', () => {
  it('CA-RF48-G01 al montar pide el resumen una vez, carga y entrega las tres cifras tal cual', async () => {
    const odd = { cards: 1000000.4, loans: 2000000.4, total: 3000001 };
    const answer = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(answer.promise);

    const { result } = await show();

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    expect(result.current.failure).toBeNull();
    await act(async () => answer.resolvePromise(odd));
    expect(result.current.data).toEqual(odd);
    expect(result.current.loading).toBe(false);
    expect(result.current.failure).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(1);
    expect(debtMock).toHaveBeenCalledWith();
  });

  it('CA-RF48-G01 no depende de nada que cambie: volver a dibujar no lo vuelve a pedir', async () => {
    const { result, rerender } = await renderHook(() => useDebtSummary());
    await waitFor(() => expect(result.current.data).toEqual(DEBT));

    await rerender({});
    await rerender({});

    expect(debtMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-G02 al recuperar el foco lo pide otra vez, mantiene lo anterior sin indicador y lo reemplaza al llegar', async () => {
    const { result } = await show();
    await waitFor(() => expect(result.current.data).toEqual(DEBT));
    const second = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(second.promise);

    await returnOnFocus();

    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual(DEBT);
    expect(result.current.loading).toBe(false);

    await act(async () => second.resolvePromise(OTHER));

    expect(result.current.data).toEqual(OTHER);
  });

  it('CA-RF48-G02 una respuesta atrasada no pisa la más nueva', async () => {
    const first = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(first.promise);
    const { result } = await show();
    debtMock.mockResolvedValue(OTHER);
    await returnOnFocus();
    await waitFor(() => expect(result.current.data).toEqual(OTHER));

    await act(async () => first.resolvePromise({ cards: 9, loans: 9, total: 18 }));

    expect(result.current.data).toEqual(OTHER);
    expect(debtMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['un error del servidor (500)', new ApiError(500, 'Error interno del servidor 8841')],
    [
      'un rechazo del backend (400)',
      new ApiError(400, 'cards must be a number', 'VALIDATION_ERROR'),
    ],
    ['un 404', new ApiError(404, 'no existe', 'NOT_FOUND')],
    ['un error cualquiera', new TypeError('boom')],
  ])(
    'CA-RF48-G03 si falla por %s da el aviso general con reintento, sin texto técnico',
    async (_case, error) => {
      debtMock.mockRejectedValue(error);

      const { result } = await show();

      await waitFor(() =>
        expect(result.current.failure).toEqual({ message: TEXT_DEBT.failed, retry: true }),
      );
      expect(result.current.data).toBeNull();
      expect(result.current.loading).toBe(false);
    },
  );

  it('CA-RF48-G03 sin conexión da el aviso de sin conexión, con reintento', async () => {
    debtMock.mockRejectedValue(new NetworkError());

    const { result } = await show();

    await waitFor(() => expect(result.current.failure).toEqual({ message: NETWORK, retry: true }));
  });

  it('CA-RF48-G03 un 401 no da aviso propio (la sesión ya se cerró)', async () => {
    debtMock.mockRejectedValue(new ApiError(401, 'Sesión inválida', 'INVALID_SESSION'));

    const { result } = await show();
    await act(async () => {});

    expect(result.current.failure).toBeNull();
    expect(result.current.data).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF48-G03 si falla al volver al foco, no deja las cifras viejas: da el aviso', async () => {
    const { result } = await show();
    await waitFor(() => expect(result.current.data).toEqual(DEBT));
    debtMock.mockRejectedValue(new ApiError(500, 'x'));

    await returnOnFocus();

    await waitFor(() =>
      expect(result.current.failure).toEqual({ message: TEXT_DEBT.failed, retry: true }),
    );
    expect(result.current.data).toBeNull();
  });

  it('CA-RF48-G04 «reload» tras un fallo pide una sola vez más y vuelve a cargar hasta tener las cifras', async () => {
    debtMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    const { result } = await show();
    await waitFor(() => expect(result.current.failure).not.toBeNull());

    await act(async () => result.current.reload());

    await waitFor(() => expect(result.current.data).toEqual(DEBT));
    expect(result.current.failure).toBeNull();
    expect(debtMock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF48-G04 «reload» con cifras a la vista las mantiene, sin indicador, mientras llega lo nuevo', async () => {
    const { result } = await show();
    await waitFor(() => expect(result.current.data).toEqual(DEBT));
    const second = pending<DebtSummary>();
    debtMock.mockReturnValueOnce(second.promise);

    await act(async () => result.current.reload());

    expect(debtMock).toHaveBeenCalledTimes(2);
    expect(result.current.data).toEqual(DEBT);
    expect(result.current.loading).toBe(false);
    await act(async () => second.resolvePromise(OTHER));
    expect(result.current.data).toEqual(OTHER);
  });
});
