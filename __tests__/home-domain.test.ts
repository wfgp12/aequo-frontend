import { ApiError, NetworkError } from '@/lib/api/client';
import { NETWORK_ERROR_MESSAGE } from '@/lib/domain/errors';
import {
  failureText,
  homeView,
  LATEST_COUNT,
  RANGE_OPTIONS,
  rangeOf,
  sourceFailure,
} from '@/lib/domain/home';

// Reglas de presentación del Inicio (criteria/03-inicio.md, CA-RF20-69 a 72): qué periodo se pide, cómo se nombra, qué
// aviso lleva cada tarjeta y qué se dibuja según los movimientos. Pruebas directas de `lib/domain/home.ts`: no
// calculan dinero (RNF-11).

describe('Inicio: el periodo del Rango (rangeOf)', () => {
  const september = new Date(2026, 8, 17, 12);

  it.each([
    [3, '2026-07-01', 'Julio – Septiembre 2026'],
    [6, '2026-04-01', 'Abril – Septiembre 2026'],
    [12, '2025-10-01', 'Octubre 2025 – Septiembre 2026'],
  ] as const)(
    'CA-RF20-69 con hoy el 17 de septiembre de 2026, %s meses empiezan el %s y terminan hoy («%s»)',
    (months, from, label) => {
      expect(rangeOf(months, september)).toEqual({ from, to: '2026-09-17', label });
    },
  );

  it.each([
    [3, '2025-12-01', 'Diciembre 2025 – Febrero 2026'],
    [6, '2025-09-01', 'Septiembre 2025 – Febrero 2026'],
    [12, '2025-03-01', 'Marzo 2025 – Febrero 2026'],
  ] as const)(
    'CA-RF20-69 si el periodo cruza de año (hoy el 3 de febrero de 2026), %s meses ponen el año en cada extremo',
    (months, from, label) => {
      expect(rangeOf(months, new Date(2026, 1, 3, 12))).toEqual({
        from,
        to: '2026-02-03',
        label,
      });
    },
  );

  it.each([
    [3, '2026-10-01', 'Octubre – Diciembre 2026'],
    [6, '2026-07-01', 'Julio – Diciembre 2026'],
    [12, '2026-01-01', 'Enero – Diciembre 2026'],
  ] as const)(
    'CA-RF20-69 si todo el periodo cae en un año (hoy el 31 de diciembre de 2026), %s meses llevan el año una sola vez',
    (months, from, label) => {
      expect(rangeOf(months, new Date(2026, 11, 31, 12))).toEqual({
        from,
        to: '2026-12-31',
        label,
      });
    },
  );

  it('CA-RF20-69 en enero, 12 meses llegan a febrero del año anterior', () => {
    expect(rangeOf(12, new Date(2026, 0, 5, 12))).toEqual({
      from: '2025-02-01',
      to: '2026-01-05',
      label: 'Febrero 2025 – Enero 2026',
    });
  });

  it('CA-RF20-69 sin indicar el día, el periodo termina hoy', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2027, 4, 9, 12));
    try {
      expect(rangeOf(3)).toEqual({
        from: '2027-03-01',
        to: '2027-05-09',
        label: 'Marzo – Mayo 2027',
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('CA-RF20-69 las opciones del Rango son 3, 6 y 12 meses y se ven los 5 últimos movimientos', () => {
    expect([...RANGE_OPTIONS]).toEqual([3, 6, 12]);
    expect(LATEST_COUNT).toBe(5);
  });
});

describe('Inicio: el aviso de cada tarjeta (sourceFailure y failureText)', () => {
  it('CA-RF20-70 sin conexión guarda el aviso de conexión y permite reintentar', () => {
    expect(sourceFailure(new NetworkError())).toEqual({
      message: NETWORK_ERROR_MESSAGE,
      retry: true,
    });
    expect(NETWORK_ERROR_MESSAGE).not.toBe('');
  });

  it.each([
    ['un error del servidor (500)', new ApiError(500, 'Fallo interno 8841 en ownIncome')],
    ['un error cualquiera', new Error('boom')],
    ['algo que no es un error', 'texto'],
  ])(
    'CA-RF20-70 con %s no guarda ningún texto (cada tarjeta pone el suyo) y permite reintentar',
    (_case, error) => {
      expect(sourceFailure(error)).toEqual({ message: '', retry: true });
    },
  );

  it('CA-RF20-71 el aviso de una tarjeta es el de conexión si lo hay', () => {
    const offline = sourceFailure(new NetworkError());

    expect(failureText(offline, 'No pudimos cargar tu balance.')).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('CA-RF20-71 sin aviso de conexión, la tarjeta usa el suyo', () => {
    const failure = sourceFailure(new ApiError(500, 'x'));

    expect(failureText(failure, 'No pudimos cargar tu balance.')).toBe(
      'No pudimos cargar tu balance.',
    );
  });

  it('CA-RF20-71 un aviso ya guardado gana sobre el de la tarjeta, y uno vacío no', () => {
    expect(failureText({ message: 'Propio', retry: false }, 'General')).toBe('Propio');
    expect(failureText({ message: '', retry: false }, 'General')).toBe('General');
    expect(failureText({ message: '', retry: true }, '')).toBe('');
  });
});

describe('Inicio: qué se dibuja según los movimientos (homeView)', () => {
  const some = { items: [{ id: 't1' }] };
  const none = { items: [] };

  it.each([
    ['cargando por primera vez, sin dato', { loading: true, retrying: false, data: null }],
    ['cargando por primera vez, con un dato viejo', { loading: true, retrying: false, data: some }],
    ['cargando por primera vez, con un dato vacío', { loading: true, retrying: false, data: none }],
  ])('CA-RF20-72 %s: esqueleto', (_case, latest) => {
    expect(homeView(latest)).toBe('skeleton');
  });

  it.each([
    ['sin movimientos', { loading: false, retrying: false, data: none }, 'empty'],
    ['con movimientos', { loading: false, retrying: false, data: some }, 'full'],
    ['con un fallo (sin dato)', { loading: false, retrying: false, data: null }, 'full'],
  ] as const)('CA-RF20-72 ya respondió, %s', (_case, latest, view) => {
    expect(homeView(latest)).toBe(view);
  });

  it.each([
    ['tras un fallo (sin dato)', { loading: true, retrying: true, data: null }, 'full'],
    ['con movimientos', { loading: true, retrying: true, data: some }, 'full'],
    ['con un dato vacío', { loading: true, retrying: true, data: none }, 'empty'],
  ] as const)('CA-RF20-72 al reintentar %s: nunca vuelve al esqueleto', (_case, latest, view) => {
    expect(homeView(latest)).toBe(view);
  });

  it('CA-RF20-72 un solo movimiento ya es la vista completa, no el vacío', () => {
    expect(homeView({ loading: false, retrying: false, data: { items: [1] } })).toBe('full');
  });
});
