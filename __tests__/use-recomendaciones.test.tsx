import { ApiError, NetworkError } from '@/lib/api/client';
import {
  obtenerRecomendaciones,
  type Recomendacion,
  type RecomendacionesAhorro,
} from '@/lib/api/recomendaciones';
import { useRecomendaciones } from '@/lib/hooks/use-recomendaciones';
import { act, renderHook, waitFor } from '@testing-library/react-native';

// El hook de las recomendaciones (criterios/04-recomendaciones.md, CA-RF46-F23 a F27). El backend se simula en el
// borde del adaptador (lib/api/recomendaciones).
jest.mock('@/lib/api/recomendaciones', () => ({ obtenerRecomendaciones: jest.fn() }));

const obtener = jest.mocked(obtenerRecomendaciones);

const GASTOS: Recomendacion = {
  codigo: 'GASTOS_SUPERAN_INGRESO',
  mensaje: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
  datos: { exceso: 150000 },
};
const CATEGORIA: Recomendacion = {
  codigo: 'CATEGORIA_DISPARADA',
  mensaje: 'En Comida gastaste $ 120.000 más que el mes pasado.',
  datos: { nombre: 'Comida' },
};
const CUBIERTA: Recomendacion = {
  codigo: 'META_CUBIERTA',
  mensaje: '¡Vas muy bien! Ya cubriste tu meta de ahorro.',
  datos: { excedente: 100000 },
};
const respuesta = (periodo: string, ...recomendaciones: Recomendacion[]): RecomendacionesAhorro => ({
  periodo,
  recomendaciones,
});

const TEXTO_ERROR =
  'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.';
const TEXTO_RED = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

async function usar(mes = '2026-09') {
  return renderHook(({ mes: m }: { mes: string }) => useRecomendaciones(m), {
    initialProps: { mes },
  });
}

beforeEach(() => {
  obtener.mockReset();
});

describe('useRecomendaciones', () => {
  it('CA-RF46-F23 primero carga y luego entrega las recomendaciones tal como llegaron', async () => {
    const llegada = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(llegada.promesa);

    const hook = await usar();

    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);
    expect(hook.result.current.error).toBeNull();

    await act(async () => llegada.resolver(respuesta('2026-09', GASTOS, CATEGORIA)));

    await waitFor(() => expect(hook.result.current.cargando).toBe(false));
    expect(hook.result.current.recomendaciones).toEqual([GASTOS, CATEGORIA]);
    expect(hook.result.current.error).toBeNull();
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(obtener).toHaveBeenCalledWith('2026-09');
  });

  it.each([
    ['500', new ApiError(500, 'Internal server error'), TEXTO_ERROR],
    ['400', new ApiError(400, 'mes must be valid'), TEXTO_ERROR],
    ['un error con code', Object.assign(new ApiError(500, 'x'), { code: 'ERROR_INTERNO' }), TEXTO_ERROR],
    ['sin conexión', new NetworkError(), TEXTO_RED],
  ])('CA-RF46-F24 si falla (%s), "error" trae el texto para el usuario y no hay recomendaciones', async (_caso, falla, texto) => {
    obtener.mockRejectedValueOnce(falla);

    const hook = await usar();

    await waitFor(() => expect(hook.result.current.cargando).toBe(false));
    expect(hook.result.current.error).toBe(texto);
    expect(hook.result.current.recomendaciones).toEqual([]);
  });

  it('CA-RF46-F24 con un 401 no hay aviso propio: se queda cargando', async () => {
    obtener.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    const hook = await usar();
    await act(async () => {});
    await act(async () => {});

    expect(obtener).toHaveBeenCalledTimes(1);
    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);
  });

  it('CA-RF46-F25 al cambiar de mes no quedan las recomendaciones del mes anterior y se pide solo el nuevo', async () => {
    obtener.mockResolvedValueOnce(respuesta('2026-09', GASTOS));
    const hook = await usar('2026-09');
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([GASTOS]));
    const deOctubre = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(deOctubre.promesa);

    await hook.rerender({ mes: '2026-10' });

    // Al instante: cargando y sin lo de septiembre
    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);
    expect(hook.result.current.error).toBeNull();
    expect(obtener).toHaveBeenCalledTimes(2);
    expect(obtener).toHaveBeenLastCalledWith('2026-10');

    await act(async () => deOctubre.resolver(respuesta('2026-10', CUBIERTA)));

    await waitFor(() => expect(hook.result.current.cargando).toBe(false));
    expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]);
    expect(obtener).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F25 al volver a un mes ya visto se vuelve a pedir, sin guardar copias', async () => {
    obtener
      .mockResolvedValueOnce(respuesta('2026-09', GASTOS))
      .mockResolvedValueOnce(respuesta('2026-10', CUBIERTA));
    const hook = await usar('2026-09');
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([GASTOS]));
    await hook.rerender({ mes: '2026-10' });
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
    const otraVezSeptiembre = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(otraVezSeptiembre.promesa);

    await hook.rerender({ mes: '2026-09' });

    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);
    expect(obtener).toHaveBeenCalledTimes(3);
    expect(obtener).toHaveBeenLastCalledWith('2026-09');

    await act(async () => otraVezSeptiembre.resolver(respuesta('2026-09', CATEGORIA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CATEGORIA]));
  });

  it('CA-RF46-F26 la respuesta tardía de septiembre no se ve en octubre (llega después de la de octubre)', async () => {
    const deSeptiembre = pendiente<RecomendacionesAhorro>();
    const deOctubre = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(deSeptiembre.promesa).mockReturnValueOnce(deOctubre.promesa);
    const hook = await usar('2026-09');
    await hook.rerender({ mes: '2026-10' });

    await act(async () => deOctubre.resolver(respuesta('2026-10', CUBIERTA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
    await act(async () => deSeptiembre.resolver(respuesta('2026-09', GASTOS)));
    await act(async () => {});

    expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]);
    expect(hook.result.current.cargando).toBe(false);
  });

  it('CA-RF46-F26 la respuesta tardía de septiembre tampoco se ve mientras octubre sigue cargando', async () => {
    const deSeptiembre = pendiente<RecomendacionesAhorro>();
    const deOctubre = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(deSeptiembre.promesa).mockReturnValueOnce(deOctubre.promesa);
    const hook = await usar('2026-09');
    await hook.rerender({ mes: '2026-10' });

    await act(async () => deSeptiembre.resolver(respuesta('2026-09', GASTOS)));
    await act(async () => {});

    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);

    await act(async () => deOctubre.resolver(respuesta('2026-10', CUBIERTA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
  });

  it('CA-RF46-F26 un error tardío de septiembre no aparece en octubre', async () => {
    const deSeptiembre = pendiente<RecomendacionesAhorro>();
    const deOctubre = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(deSeptiembre.promesa).mockReturnValueOnce(deOctubre.promesa);
    const hook = await usar('2026-09');
    await hook.rerender({ mes: '2026-10' });

    await act(async () => deSeptiembre.rechazar(new ApiError(500, 'x')));
    await act(async () => {});

    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.cargando).toBe(true);

    await act(async () => deOctubre.resolver(respuesta('2026-10', CUBIERTA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
    expect(hook.result.current.error).toBeNull();
  });

  it('CA-RF46-F27 "recargar" pide el mismo mes de nuevo, sin dejar lo anterior mientras llega', async () => {
    obtener.mockResolvedValueOnce(respuesta('2026-09', GASTOS));
    const hook = await usar();
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([GASTOS]));
    const nueva = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(nueva.promesa);

    await act(async () => hook.result.current.recargar());

    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.recomendaciones).toEqual([]);
    expect(obtener).toHaveBeenCalledTimes(2);
    expect(obtener).toHaveBeenLastCalledWith('2026-09');

    await act(async () => nueva.resolver(respuesta('2026-09', CUBIERTA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
    expect(hook.result.current.cargando).toBe(false);
  });

  it('CA-RF46-F27 "recargar" después de un error quita el aviso y vuelve a pedir', async () => {
    obtener.mockRejectedValueOnce(new ApiError(500, 'x'));
    const hook = await usar();
    await waitFor(() => expect(hook.result.current.error).toBe(TEXTO_ERROR));
    const nueva = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(nueva.promesa);

    await act(async () => hook.result.current.recargar());

    expect(hook.result.current.cargando).toBe(true);
    expect(hook.result.current.error).toBeNull();
    expect(obtener).toHaveBeenCalledTimes(2);

    await act(async () => nueva.resolver(respuesta('2026-09', GASTOS)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([GASTOS]));
    expect(hook.result.current.error).toBeNull();
  });

  it('CA-RF46-F27 si dos recargas se cruzan, queda lo de la última', async () => {
    obtener.mockResolvedValueOnce(respuesta('2026-09', GASTOS));
    const hook = await usar();
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([GASTOS]));
    const primera = pendiente<RecomendacionesAhorro>();
    const segunda = pendiente<RecomendacionesAhorro>();
    obtener.mockReturnValueOnce(primera.promesa).mockReturnValueOnce(segunda.promesa);

    await act(async () => hook.result.current.recargar());
    await act(async () => hook.result.current.recargar());
    await act(async () => segunda.resolver(respuesta('2026-09', CUBIERTA)));
    await waitFor(() => expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]));
    await act(async () => primera.resolver(respuesta('2026-09', CATEGORIA)));
    await act(async () => {});

    expect(hook.result.current.recomendaciones).toEqual([CUBIERTA]);
    expect(hook.result.current.cargando).toBe(false);
  });
});
