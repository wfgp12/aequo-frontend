import { useSingleTap } from '@/lib/hooks/use-single-tap';
import { act, renderHook } from '@testing-library/react-native';
import { usePathname } from 'expo-router';

// Protección contra el doble toque (criteria/03-navegacion.md, CA-RNF05-12, 22 y 31): la acción se ejecuta una sola
// vez y vuelve a estar disponible al cambiar la ruta o pasado un segundo.
jest.mock('expo-router', () => ({ usePathname: jest.fn() }));

const pathname = jest.mocked(usePathname);

const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

async function setup(initial = '/') {
  pathname.mockReturnValue(initial);
  const view = await renderHook(() => useSingleTap());
  const tap = (action: () => void) => act(async () => view.result.current(action));
  const go = async (path: string) => {
    pathname.mockReturnValue(path);
    await view.rerender({});
  };
  return { view, tap, go };
}

describe('useSingleTap', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('CA-RNF05-12 el primer toque ejecuta la acción en el acto, sin argumentos', async () => {
    const { view } = await setup();
    const action = jest.fn();

    view.result.current(action);

    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith();
  });

  it('CA-RNF05-12 dos toques seguidos ejecutan la acción una sola vez', async () => {
    const { view } = await setup();
    const action = jest.fn();

    await act(async () => {
      view.result.current(action);
      view.result.current(action);
    });

    expect(action).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-12 mientras hay un toque en curso tampoco corre otra acción distinta', async () => {
    const { view } = await setup();
    const first = jest.fn();
    const other = jest.fn();

    await act(async () => {
      view.result.current(first);
      view.result.current(other);
    });

    expect(first).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it('CA-RNF05-12 sigue bloqueada justo antes de un segundo y libre al cumplirse', async () => {
    const { view, tap } = await setup();
    const action = jest.fn();
    await tap(action);

    await advance(900);
    await tap(action);
    expect(action).toHaveBeenCalledTimes(1);

    await advance(99);
    await tap(action);
    expect(action).toHaveBeenCalledTimes(1);

    await advance(1);
    await tap(action);
    expect(action).toHaveBeenCalledTimes(2);
    void view;
  });

  it('CA-RNF05-12 pasado el segundo, un nuevo toque vuelve a bloquear otro seguido', async () => {
    const { tap } = await setup();
    const action = jest.fn();
    await tap(action);
    await advance(1000);
    await tap(action);

    await tap(action);

    expect(action).toHaveBeenCalledTimes(2);
  });

  it('CA-RNF05-12 al cambiar la ruta se libera antes de un segundo', async () => {
    const { tap, go } = await setup('/');
    const action = jest.fn();
    await tap(action);
    await advance(100);

    await go('/new-transaction');
    await tap(action);

    expect(action).toHaveBeenCalledTimes(2);
  });

  it('CA-RNF05-12 si la ruta no cambia, volver a pintar no libera', async () => {
    const { tap, go } = await setup('/');
    const action = jest.fn();
    await tap(action);

    await go('/');
    await advance(500);
    await go('/');
    await tap(action);

    expect(action).toHaveBeenCalledTimes(1);
  });

  it('CA-RNF05-12 un temporizador viejo no libera antes de tiempo si hubo otra liberación', async () => {
    const { tap, go } = await setup('/');
    const action = jest.fn();
    await tap(action); // t = 0: se libera sola a los 1000 ms
    await advance(300);
    await go('/new-transaction'); // t = 300: se libera por el cambio de ruta
    await advance(200);
    await tap(action); // t = 500: toque nuevo, se libera sola a los 1500 ms
    expect(action).toHaveBeenCalledTimes(2);

    await advance(500); // t = 1000: el temporizador del primer toque ya no debe liberar
    await tap(action);
    expect(action).toHaveBeenCalledTimes(2);

    await advance(499); // t = 1499
    await tap(action);
    expect(action).toHaveBeenCalledTimes(2);

    await advance(1); // t = 1500
    await tap(action);
    expect(action).toHaveBeenCalledTimes(3);
  });

  // El número de temporizadores de `jest` incluye los de React y Testing Library, así que se sigue el del hook
  // por su identificador: el que se crea con la espera de un segundo.
  const releaseTimers = (spy: jest.SpyInstance) =>
    spy.mock.calls
      .map((call, i) => ({ delay: call[1], id: spy.mock.results[i].value }))
      .filter(({ delay }) => delay === 1000)
      .map(({ id }) => id);

  it('CA-RNF05-12 al desmontar se cancela el temporizador pendiente', async () => {
    const { view, tap } = await setup();
    const created = jest.spyOn(globalThis, 'setTimeout');
    const cleared = jest.spyOn(globalThis, 'clearTimeout');
    await tap(jest.fn());
    const [id] = releaseTimers(created);
    cleared.mockClear();

    await view.unmount();

    expect(cleared).toHaveBeenCalledWith(id);
    created.mockRestore();
    cleared.mockRestore();
  });

  it('CA-RNF05-12 cada toque nuevo cancela el temporizador del anterior', async () => {
    const { view, tap, go } = await setup('/');
    const created = jest.spyOn(globalThis, 'setTimeout');
    const cleared = jest.spyOn(globalThis, 'clearTimeout');
    await tap(jest.fn());
    await go('/a');
    await tap(jest.fn());
    await go('/b');
    await tap(jest.fn());

    const [first, second] = releaseTimers(created);
    expect(cleared).toHaveBeenCalledWith(first);
    expect(cleared).toHaveBeenCalledWith(second);
    await view.unmount();
    created.mockRestore();
    cleared.mockRestore();
  });
});
