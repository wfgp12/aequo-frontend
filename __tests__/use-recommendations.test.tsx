import { ApiError, NetworkError } from '@/lib/api/client';
import {
  getRecommendations,
  type Recommendation,
  type RecommendationsResponse,
} from '@/lib/api/recommendations';
import { useRecommendations } from '@/lib/hooks/use-recommendations';
import { act, renderHook, waitFor } from '@testing-library/react-native';

// El hook de las recomendaciones (criterios/04-recomendaciones.md, CA-RF46-F23 a F27). El backend se simula en el
// borde del adaptador (lib/api/recommendations).
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));

const getMock = jest.mocked(getRecommendations);

const EXPENSES: Recommendation = {
  code: 'EXPENSES_EXCEED_INCOME',
  message: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
  data: { excess: 150000 },
};
const CATEGORY: Recommendation = {
  code: 'CATEGORY_SPIKE',
  message: 'En Comida gastaste $ 120.000 más que el mes pasado.',
  data: { name: 'Comida' },
};
const COVERED: Recommendation = {
  code: 'GOAL_MET',
  message: '¡Vas muy bien! Ya cubriste tu meta de ahorro.',
  data: { surplus: 100000 },
};
const response = (
  period: string,
  ...recommendations: Recommendation[]
): RecommendationsResponse => ({
  period,
  recommendations,
});

const TEXT_ERROR = 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.';
const TEXT_NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  let rejectPromise!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolvePromise = res;
    rejectPromise = rej;
  });
  return { promise, resolvePromise, rejectPromise };
}

async function mountHook(month = '2026-09') {
  return renderHook(({ month: m }: { month: string }) => useRecommendations(m), {
    initialProps: { month },
  });
}

beforeEach(() => {
  getMock.mockReset();
});

describe('useRecomendaciones', () => {
  it('CA-RF46-F23 primero carga y luego entrega las recomendaciones tal como llegaron', async () => {
    const arrival = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(arrival.promise);

    const hook = await mountHook();

    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);
    expect(hook.result.current.error).toBeNull();

    await act(async () => arrival.resolvePromise(response('2026-09', EXPENSES, CATEGORY)));

    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(hook.result.current.recommendations).toEqual([EXPENSES, CATEGORY]);
    expect(hook.result.current.error).toBeNull();
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith('2026-09');
  });

  it.each([
    ['500', new ApiError(500, 'Internal server error'), TEXT_ERROR],
    ['400', new ApiError(400, 'mes must be valid'), TEXT_ERROR],
    [
      'un error con code',
      Object.assign(new ApiError(500, 'x'), { code: 'INTERNAL_ERROR' }),
      TEXT_ERROR,
    ],
    ['sin conexión', new NetworkError(), TEXT_NETWORK],
  ])(
    'CA-RF46-F24 si falla (%s), "error" trae el texto para el usuario y no hay recomendaciones',
    async (_case, failure, text) => {
      getMock.mockRejectedValueOnce(failure);

      const hook = await mountHook();

      await waitFor(() => expect(hook.result.current.loading).toBe(false));
      expect(hook.result.current.error).toBe(text);
      expect(hook.result.current.recommendations).toEqual([]);
    },
  );

  it('CA-RF46-F24 con un 401 no hay aviso propio: se queda cargando', async () => {
    getMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    const hook = await mountHook();
    await act(async () => {});
    await act(async () => {});

    expect(getMock).toHaveBeenCalledTimes(1);
    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);
  });

  it('CA-RF46-F25 al cambiar de mes no quedan las recomendaciones del mes anterior y se pide solo el nuevo', async () => {
    getMock.mockResolvedValueOnce(response('2026-09', EXPENSES));
    const hook = await mountHook('2026-09');
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([EXPENSES]));
    const ofOctober = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(ofOctober.promise);

    await hook.rerender({ month: '2026-10' });

    // Al instante: cargando y sin lo de septiembre
    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);
    expect(hook.result.current.error).toBeNull();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock).toHaveBeenLastCalledWith('2026-10');

    await act(async () => ofOctober.resolvePromise(response('2026-10', COVERED)));

    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(hook.result.current.recommendations).toEqual([COVERED]);
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F25 al volver a un mes ya visto se vuelve a pedir, sin guardar copias', async () => {
    getMock
      .mockResolvedValueOnce(response('2026-09', EXPENSES))
      .mockResolvedValueOnce(response('2026-10', COVERED));
    const hook = await mountHook('2026-09');
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([EXPENSES]));
    await hook.rerender({ month: '2026-10' });
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
    const otherTimeSeptember = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(otherTimeSeptember.promise);

    await hook.rerender({ month: '2026-09' });

    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);
    expect(getMock).toHaveBeenCalledTimes(3);
    expect(getMock).toHaveBeenLastCalledWith('2026-09');

    await act(async () => otherTimeSeptember.resolvePromise(response('2026-09', CATEGORY)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([CATEGORY]));
  });

  it('CA-RF46-F26 la respuesta tardía de septiembre no se ve en octubre (llega después de la de octubre)', async () => {
    const ofSeptember = pending<RecommendationsResponse>();
    const ofOctober = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(ofSeptember.promise).mockReturnValueOnce(ofOctober.promise);
    const hook = await mountHook('2026-09');
    await hook.rerender({ month: '2026-10' });

    await act(async () => ofOctober.resolvePromise(response('2026-10', COVERED)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
    await act(async () => ofSeptember.resolvePromise(response('2026-09', EXPENSES)));
    await act(async () => {});

    expect(hook.result.current.recommendations).toEqual([COVERED]);
    expect(hook.result.current.loading).toBe(false);
  });

  it('CA-RF46-F26 la respuesta tardía de septiembre tampoco se ve mientras octubre sigue cargando', async () => {
    const ofSeptember = pending<RecommendationsResponse>();
    const ofOctober = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(ofSeptember.promise).mockReturnValueOnce(ofOctober.promise);
    const hook = await mountHook('2026-09');
    await hook.rerender({ month: '2026-10' });

    await act(async () => ofSeptember.resolvePromise(response('2026-09', EXPENSES)));
    await act(async () => {});

    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);

    await act(async () => ofOctober.resolvePromise(response('2026-10', COVERED)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
  });

  it('CA-RF46-F26 un error tardío de septiembre no aparece en octubre', async () => {
    const ofSeptember = pending<RecommendationsResponse>();
    const ofOctober = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(ofSeptember.promise).mockReturnValueOnce(ofOctober.promise);
    const hook = await mountHook('2026-09');
    await hook.rerender({ month: '2026-10' });

    await act(async () => ofSeptember.rejectPromise(new ApiError(500, 'x')));
    await act(async () => {});

    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.loading).toBe(true);

    await act(async () => ofOctober.resolvePromise(response('2026-10', COVERED)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
    expect(hook.result.current.error).toBeNull();
  });

  it('CA-RF46-F27 "recargar" pide el mismo mes de nuevo, sin dejar lo anterior mientras llega', async () => {
    getMock.mockResolvedValueOnce(response('2026-09', EXPENSES));
    const hook = await mountHook();
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([EXPENSES]));
    const newItem = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(newItem.promise);

    await act(async () => hook.result.current.reload());

    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.recommendations).toEqual([]);
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock).toHaveBeenLastCalledWith('2026-09');

    await act(async () => newItem.resolvePromise(response('2026-09', COVERED)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
    expect(hook.result.current.loading).toBe(false);
  });

  it('CA-RF46-F27 "recargar" después de un error quita el aviso y vuelve a pedir', async () => {
    getMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    const hook = await mountHook();
    await waitFor(() => expect(hook.result.current.error).toBe(TEXT_ERROR));
    const newItem = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(newItem.promise);

    await act(async () => hook.result.current.reload());

    expect(hook.result.current.loading).toBe(true);
    expect(hook.result.current.error).toBeNull();
    expect(getMock).toHaveBeenCalledTimes(2);

    await act(async () => newItem.resolvePromise(response('2026-09', EXPENSES)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([EXPENSES]));
    expect(hook.result.current.error).toBeNull();
  });

  it('CA-RF46-F27 si dos recargas se cruzan, queda lo de la última', async () => {
    getMock.mockResolvedValueOnce(response('2026-09', EXPENSES));
    const hook = await mountHook();
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([EXPENSES]));
    const first = pending<RecommendationsResponse>();
    const second = pending<RecommendationsResponse>();
    getMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    await act(async () => hook.result.current.reload());
    await act(async () => hook.result.current.reload());
    await act(async () => second.resolvePromise(response('2026-09', COVERED)));
    await waitFor(() => expect(hook.result.current.recommendations).toEqual([COVERED]));
    await act(async () => first.resolvePromise(response('2026-09', CATEGORY)));
    await act(async () => {});

    expect(hook.result.current.recommendations).toEqual([COVERED]);
    expect(hook.result.current.loading).toBe(false);
  });
});
