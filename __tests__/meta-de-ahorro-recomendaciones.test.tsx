import MetaDeAhorro from '@/app/meta-de-ahorro';
import {
  actualizarMeta,
  crearMeta,
  eliminarMeta,
  guardarAhorroReal,
  obtenerAhorroAcumulado,
  obtenerMetaDelMes,
  obtenerProgresoAhorro,
  type MetaAhorro,
  type ProgresoAhorro,
} from '@/lib/api/ahorro';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  obtenerRecomendaciones,
  type Recomendacion,
  type RecomendacionesAhorro,
} from '@/lib/api/recomendaciones';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  CODIGOS_Y_TECNICISMOS,
  CON_TEXTO_GENERAL,
  conCodigo,
  desconocido,
  rutaNoEncontrada,
} from './ayudas/errores';
import { laHoja, pendiente, textosEnOrden, VER_TODO } from './ayudas/tarjetas';

// Recomendaciones de la pantalla "Meta de ahorro" (criterios/04-recomendaciones.md, CA-RF46-F01 a F29).
// El backend se simula en el borde del adaptador (lib/api/ahorro y lib/api/recomendaciones). Hoy es el 17 de
// septiembre de 2026 (reloj simulado): el mes actual es 2026-09. La pantalla no escribe los textos de las
// recomendaciones: muestra los `mensaje` que "responde" el backend simulado.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/lib/api/ahorro', () => ({
  obtenerMetaDelMes: jest.fn(),
  obtenerProgresoAhorro: jest.fn(),
  crearMeta: jest.fn(),
  actualizarMeta: jest.fn(),
  eliminarMeta: jest.fn(),
  obtenerAhorroAcumulado: jest.fn(),
  guardarAhorroReal: jest.fn(),
}));
jest.mock('@/lib/api/recomendaciones', () => ({ obtenerRecomendaciones: jest.fn() }));

const obtener = jest.mocked(obtenerMetaDelMes);
const progreso = jest.mocked(obtenerProgresoAhorro);
const crear = jest.mocked(crearMeta);
const actualizar = jest.mocked(actualizarMeta);
const eliminar = jest.mocked(eliminarMeta);
const acumulado = jest.mocked(obtenerAhorroAcumulado);
const guardarAnotado = jest.mocked(guardarAhorroReal);
const recomendaciones = jest.mocked(obtenerRecomendaciones);

// --- Datos de ejemplo ---

const BASE = {
  periodo: '2026-09',
  ahorroReal: 0,
  creadaEn: '2026-09-01T10:00:00.000Z',
  actualizadaEn: '2026-09-01T10:00:00.000Z',
};
const META_MONTO: MetaAhorro = { ...BASE, id: 'm1', tipoMeta: 'MONTO_FIJO', valorObjetivo: 1500000 };
const META_DEL_PROGRESO = {
  id: 'm1',
  tipoMeta: 'MONTO_FIJO' as const,
  valorObjetivo: 1500000,
  montoMeta: 1500000,
};
const PROGRESO_SIN_META: ProgresoAhorro = {
  periodo: '2026-09',
  ingresoPropio: 300000,
  egresos: 0,
  ahorroDelMes: 300000,
  meta: null,
  disponible: 300000,
  porcentajeAvance: null,
};
const PROGRESO_CON_META: ProgresoAhorro = {
  periodo: '2026-09',
  ingresoPropio: 4500000,
  egresos: 3250000,
  ahorroDelMes: 1250000,
  meta: META_DEL_PROGRESO,
  disponible: -250000,
  porcentajeAvance: 83.3333,
};

const REC = {
  SIN_META: {
    codigo: 'SIN_META',
    mensaje: 'Todavía no defines tu meta de ahorro de este mes. Con una meta sabrás cuánto te falta.',
    datos: { ahorroDelMes: 300000 },
  },
  GASTOS_SUPERAN_INGRESO: {
    codigo: 'GASTOS_SUPERAN_INGRESO',
    mensaje: 'Este mes gastaste $ 150.000 más de lo que ganaste.',
    datos: { ingresoPropio: 2200000, egresos: 2350000, exceso: 150000 },
  },
  META_EN_RIESGO: {
    codigo: 'META_EN_RIESGO',
    mensaje: 'Para llegar a tu meta de ahorro aún te hacen falta $ 250.000. Revisa tus gastos.',
    datos: { montoMeta: 1500000, ahorroDelMes: 1250000, faltante: 250000 },
  },
  CATEGORIA_DISPARADA: {
    codigo: 'CATEGORIA_DISPARADA',
    mensaje: 'En Comida gastaste $ 120.000 más que el mes pasado.',
    datos: {
      categoriaId: 'c1',
      nombre: 'Comida',
      gastoMes: 320000,
      gastoMesAnterior: 200000,
      aumento: 120000,
      porcentajeAumento: 60,
    },
  },
  META_CUBIERTA: {
    codigo: 'META_CUBIERTA',
    mensaje: '¡Vas muy bien! Ya cubriste tu meta de ahorro y te sobran $ 100.000.',
    datos: { montoMeta: 200000, ahorroDelMes: 300000, excedente: 100000 },
  },
} satisfies Record<string, Recomendacion>;
const CODIGOS = Object.keys(REC) as (keyof typeof REC)[];

const lista = (...items: Recomendacion[]): RecomendacionesAhorro => ({
  periodo: '2026-09',
  recomendaciones: items,
});

const TEXTO = {
  titulo: 'Recomendaciones para tu ahorro',
  cargando: 'Cargando tus recomendaciones',
  cargandoProgreso: 'Cargando tu progreso de ahorro',
  cargandoMeta: 'Cargando tu meta de ahorro',
  error: 'No pudimos cargar tus recomendaciones. Inténtalo de nuevo en unos minutos.',
  errorProgreso: 'No pudimos cargar tu progreso de ahorro. Inténtalo de nuevo en unos minutos.',
  errorMeta: 'No pudimos cargar tu meta de ahorro. Inténtalo de nuevo en unos minutos.',
  red: 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
  reintentar: 'Reintentar recomendaciones',
  reintentarProgreso: 'Reintentar progreso de ahorro',
  guardada: 'Meta guardada.',
  quitada: 'Meta quitada.',
  invitacion: 'Todavía no fijaste tu meta de este mes. Hazlo más abajo y verás tu avance aquí.',
  montoVacio: 'Escribe un monto mayor que cero.',
  porcentajeVacio: 'Escribe un porcentaje mayor que 0.',
  porcentajeAlto: 'El porcentaje no puede pasar de 100.',
  errorGuardar: 'No pudimos guardar tu meta. Revisa el valor e inténtalo de nuevo.',
  conAhorro:
    'Ya anotaste ahorro en este mes, así que la meta no se puede quitar. Borra primero lo anotado.',
  errorQuitar: 'No pudimos quitar tu meta. Inténtalo de nuevo en unos minutos.',
  dialogo: '¿Quitar tu meta de ahorro?',
  dialogoBorrar: '¿Borrar lo anotado?',
};

// --- Ayudas ---

const boton = (nombre: string) => screen.getByRole('button', { name: nombre });
const hayBoton = (nombre: string) => screen.queryByRole('button', { name: nombre }) !== null;
const hayTexto = (texto: string | RegExp) => screen.queryByText(texto) !== null;
const hayTitulo = () => hayTexto(TEXTO.titulo);
const hayIndicador = () => screen.queryByLabelText(TEXTO.cargando) !== null;
const campoMonto = () => screen.getByLabelText('Monto en pesos');
const textoDeLaPantalla = () => textosEnOrden().join(' | ');
const escribirMonto = (texto: string) => fireEvent.changeText(campoMonto(), texto);
const tocarGuardar = () => fireEvent.press(boton('Guardar meta'));
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Un resultado simulado: si es un error, la llamada falla; si no, responde con eso. */
function devolver<T>(simulado: { mockReset: () => { mockResolvedValue: (v: T) => unknown; mockRejectedValue: (e: unknown) => unknown } }, valor: T | Error) {
  const reiniciado = simulado.mockReset();
  if (valor instanceof Error) reiniciado.mockRejectedValue(valor);
  else reiniciado.mockResolvedValue(valor);
}

type Escenario = {
  meta?: MetaAhorro | null | Error;
  progreso?: ProgresoAhorro | Error;
  recs?: Recomendacion[] | Error;
};

function preparar({ meta = null, progreso: p = PROGRESO_SIN_META, recs = [] }: Escenario = {}) {
  devolver(obtener, meta);
  devolver(progreso, p);
  devolver(recomendaciones, recs instanceof Error ? recs : lista(...recs));
}

/** Abre la pantalla y espera a que la meta, el progreso y las recomendaciones terminen de cargar (bien o con aviso). */
async function mostrar(escenario: Escenario = {}) {
  preparar(escenario);
  await render(<MetaDeAhorro />);
  await esperarCarga();
}
async function esperarCarga() {
  // La meta termina de cargar con el formulario o con su aviso de error
  await waitFor(() => expect(screen.queryByLabelText(TEXTO.cargandoMeta)).toBeNull());
  await waitFor(() => expect(screen.queryByLabelText(TEXTO.cargandoProgreso)).toBeNull());
  await waitFor(() => expect(hayIndicador()).toBe(false));
}
async function abrirDialogo(recs: Recomendacion[] = [REC.META_EN_RIESGO]) {
  await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs });
  await fireEvent.press(boton('Quitar meta'));
  await screen.findByText(TEXTO.dialogo);
}
/** Deja que termine todo lo que está en vuelo (una llamada de más se vería aquí). */
async function esperarQueAsiente() {
  await act(async () => {});
  await act(async () => {});
}

// El ahorro anotado de meses anteriores (CA-RF23): su propia pantalla tiene sus pruebas; aquí solo importa que
// anotarlo no vuelve a pedir las recomendaciones.
const metaDe = (id: string, periodo: string, ahorroReal: number): MetaAhorro => ({
  ...BASE,
  id,
  periodo,
  ahorroReal,
  tipoMeta: 'MONTO_FIJO',
  valorObjetivo: 1500000,
});
const JUNIO = metaDe('meta-junio', '2026-06', 250000);
const AGOSTO = metaDe('meta-agosto', '2026-08', 0);

async function mostrarConAhorroAnotado() {
  preparar({ recs: [REC.SIN_META] });
  obtener.mockReset().mockImplementation(async (mes) => (mes === '2026-06' ? JUNIO : mes === '2026-08' ? AGOSTO : null));
  acumulado.mockReset().mockResolvedValue({
    total: 250000,
    meses: [
      { periodo: '2026-06', ahorroReal: 250000, acumulado: 250000 },
      { periodo: '2026-08', ahorroReal: 0, acumulado: 250000 },
    ],
  });
  guardarAnotado.mockReset().mockImplementation(async (id, ahorroReal) => ({
    ...(id === 'meta-junio' ? JUNIO : AGOSTO),
    ahorroReal,
  }));
  await render(<MetaDeAhorro />);
  await esperarCarga();
  await screen.findByRole('button', { name: 'Anotar el ahorro de agosto 2026' });
}
const enLaHoja = (nombre: string) => laHoja().getByRole('button', { name: nombre });

// Solo se congela la fecha, con una fecha local (no depende de la zona de la máquina)
const NO_FALSEAR = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
] as const;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 8, 17, 12), doNotFake: [...NO_FALSEAR] });
  mockBack.mockClear();
  preparar();
  crear
    .mockReset()
    .mockImplementation(async (datos) => ({ ...BASE, id: 'creada-1', ...datos }) as MetaAhorro);
  actualizar
    .mockReset()
    .mockImplementation(async (id, datos) => ({ ...BASE, id, ...datos }) as MetaAhorro);
  eliminar.mockReset().mockResolvedValue(undefined);
  // El ahorro anotado tiene sus propias pruebas: aquí se queda cargando
  acumulado.mockReset().mockReturnValue(new Promise(() => {}));
  guardarAnotado.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Recomendaciones: consulta', () => {
  it('CA-RF46-F01 al entrar pide las recomendaciones del mes actual, una vez y a la vez que lo demás', async () => {
    const deRecs = pendiente<RecomendacionesAhorro>();
    const delProgreso = pendiente<ProgresoAhorro>();
    const delaMeta = pendiente<MetaAhorro | null>();
    recomendaciones.mockReset().mockReturnValueOnce(deRecs.promesa);
    progreso.mockReset().mockReturnValueOnce(delProgreso.promesa);
    obtener.mockReset().mockReturnValueOnce(delaMeta.promesa);

    await render(<MetaDeAhorro />);

    // Todas salieron sin que ninguna haya respondido: ninguna espera a las otras
    expect(recomendaciones).toHaveBeenCalledTimes(1);
    expect(recomendaciones).toHaveBeenCalledWith('2026-09');
    expect(progreso).toHaveBeenCalledTimes(1);
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(acumulado).toHaveBeenCalledTimes(1);

    await act(async () => {
      deRecs.resolver(lista(REC.SIN_META));
      delProgreso.resolver(PROGRESO_SIN_META);
      delaMeta.resolver(null);
    });
    await esperarCarga();

    expect(recomendaciones).toHaveBeenCalledTimes(1);
    expect(recomendaciones).not.toHaveBeenCalledWith('2026-08');
    expect(recomendaciones).not.toHaveBeenCalledWith('2026-10');
  });

  it('CA-RF46-F02 de arriba abajo se ve el título, la tarjeta, las recomendaciones y el formulario', async () => {
    await mostrar({ recs: [REC.SIN_META] });

    const textos = textosEnOrden();
    const titulo = textos.indexOf('Meta de ahorro');
    const mes = textos.indexOf('Septiembre 2026');
    const seccion = textos.indexOf(TEXTO.titulo);
    const mensaje = textos.indexOf(REC.SIN_META.mensaje);
    const formulario = textos.indexOf('Meta mensual');
    const guardar = textos.indexOf('Guardar meta');
    expect(titulo).toBeGreaterThanOrEqual(0);
    expect(mes).toBeGreaterThan(titulo);
    expect(seccion).toBeGreaterThan(mes);
    expect(mensaje).toBeGreaterThan(seccion);
    expect(formulario).toBeGreaterThan(mensaje);
    expect(guardar).toBeGreaterThan(formulario);
  });
});

describe('Recomendaciones: lo que ve el usuario', () => {
  it.each(CODIGOS)('CA-RF46-F03 muestra el texto del backend de %s', async (codigo) => {
    await mostrar({ recs: [REC[codigo]] });

    expect(screen.getByText(TEXTO.titulo)).toBeOnTheScreen();
    expect(screen.getByText(REC[codigo].mensaje)).toBeOnTheScreen();
    expect(hayIndicador()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hayBoton(TEXTO.reintentar)).toBe(false);
  });

  it('CA-RF46-F03 el texto es el que manda el backend, no uno de la app', async () => {
    const otro = { ...REC.META_CUBIERTA, mensaje: 'Texto cualquiera que mandó el servidor, sin números.' };

    await mostrar({ recs: [otro] });

    expect(screen.getByText(otro.mensaje)).toBeOnTheScreen();
    expect(hayTexto(REC.META_CUBIERTA.mensaje)).toBe(false);
  });

  it.each([
    ['en el orden del contrato', [REC.GASTOS_SUPERAN_INGRESO, REC.CATEGORIA_DISPARADA]],
    ['en un orden distinto al del contrato', [REC.META_CUBIERTA, REC.CATEGORIA_DISPARADA, REC.SIN_META]],
  ])('CA-RF46-F04 con varias, todas y en el orden en que llegan (%s)', async (_caso, recs) => {
    await mostrar({ recs });

    const textos = textosEnOrden();
    const posiciones = recs.map((r) => textos.indexOf(r.mensaje));
    posiciones.forEach((p) => expect(p).toBeGreaterThanOrEqual(0));
    expect(posiciones).toEqual([...posiciones].sort((a, b) => a - b));
    recs.forEach((r) => expect(screen.getAllByText(r.mensaje)).toHaveLength(1));
    expect(screen.getAllByText(TEXTO.titulo)).toHaveLength(1);
  });

  it('CA-RF46-F05 muestra el texto, no las cifras de "datos" ni los códigos', async () => {
    const dispar = {
      ...REC.GASTOS_SUPERAN_INGRESO,
      datos: { ingresoPropio: 1, egresos: 2, exceso: 987654.32 },
    };

    await mostrar({ recs: [dispar, REC.CATEGORIA_DISPARADA] });

    expect(screen.getByText(dispar.mensaje)).toBeOnTheScreen();
    const todo = textoDeLaPantalla();
    expect(todo).toContain('$ 150.000');
    expect(todo).not.toMatch(/987\.?654/);
    expect(todo).not.toMatch(/GASTOS_SUPERAN_INGRESO|CATEGORIA_DISPARADA/);
    expect(todo).not.toMatch(/exceso|categoriaId|porcentajeAumento|gastoMesAnterior|ingresoPropio/);
    expect(todo).not.toMatch(/\bnull\b|undefined|\[object Object\]/);
  });

  it('CA-RF46-F06 un código que la app no conoce se ignora y la pantalla sigue funcionando', async () => {
    const nueva = { codigo: 'META_NUEVA', mensaje: 'Un aviso de un código nuevo.', datos: { x: 1 } };

    await mostrar({ recs: [REC.GASTOS_SUPERAN_INGRESO, nueva, REC.META_CUBIERTA] });

    expect(screen.getByText(REC.GASTOS_SUPERAN_INGRESO.mensaje)).toBeOnTheScreen();
    expect(screen.getByText(REC.META_CUBIERTA.mensaje)).toBeOnTheScreen();
    expect(hayTexto(nueva.mensaje)).toBe(false);
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(boton('Guardar meta')).toBeOnTheScreen();
    expect(textoDeLaPantalla()).not.toMatch(/META_NUEVA/);
  });

  it('CA-RF46-F06 si todas son desconocidas es como una lista vacía', async () => {
    const nueva = { codigo: 'META_NUEVA', mensaje: 'Un aviso de un código nuevo.', datos: {} };

    await mostrar({ recs: [nueva] });

    expect(hayTexto(nueva.mensaje)).toBe(false);
    expect(hayTitulo()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(boton('Guardar meta')).toBeOnTheScreen();
  });

  it('CA-RF46-F07 sin recomendaciones no se ve nada de la sección y lo demás sigue igual', async () => {
    await mostrar({ progreso: PROGRESO_CON_META, meta: META_MONTO, recs: [] });

    expect(hayTitulo()).toBe(false);
    expect(textoDeLaPantalla()).not.toMatch(/recomendaci/i);
    expect(hayIndicador()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hayBoton(TEXTO.reintentar)).toBe(false);
    // La tarjeta y el formulario se ven con normalidad
    expect(screen.getByText('83%')).toBeOnTheScreen();
    expect(boton('Guardar meta')).toBeOnTheScreen();
    expect(boton('Quitar meta')).toBeOnTheScreen();
  });
});

describe('Recomendaciones: cargando y errores', () => {
  it('CA-RF46-F08 mientras carga solo se ve el indicador, sin título, textos ni avisos', async () => {
    const deRecs = pendiente<RecomendacionesAhorro>();
    preparar({ progreso: PROGRESO_CON_META, meta: META_MONTO });
    recomendaciones.mockReset().mockReturnValueOnce(deRecs.promesa);

    await render(<MetaDeAhorro />);
    await screen.findByRole('button', { name: 'Guardar meta' });

    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
    expect(hayTitulo()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hayBoton(TEXTO.reintentar)).toBe(false);
    CODIGOS.forEach((c) => expect(hayTexto(REC[c].mensaje)).toBe(false));

    await act(async () => deRecs.resolver(lista(REC.META_EN_RIESGO)));

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(hayIndicador()).toBe(false);
  });

  it('CA-RF46-F09 si las recomendaciones llegan primero ve sus textos con la tarjeta y el formulario todavía cargando', async () => {
    const deRecs = pendiente<RecomendacionesAhorro>();
    recomendaciones.mockReset().mockReturnValueOnce(deRecs.promesa);
    progreso.mockReset().mockReturnValueOnce(new Promise(() => {}));
    obtener.mockReset().mockReturnValueOnce(new Promise(() => {}));
    await render(<MetaDeAhorro />);

    await act(async () => deRecs.resolver(lista(REC.META_EN_RIESGO)));

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(hayIndicador()).toBe(false);
    expect(screen.getByLabelText(TEXTO.cargandoProgreso)).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXTO.cargandoMeta)).toBeOnTheScreen();
  });

  it('CA-RF46-F09 si el progreso y la meta llegan primero ve la tarjeta y el formulario con las recomendaciones todavía cargando', async () => {
    const deRecs = pendiente<RecomendacionesAhorro>();
    preparar({ progreso: PROGRESO_CON_META, meta: META_MONTO });
    recomendaciones.mockReset().mockReturnValueOnce(deRecs.promesa);
    await render(<MetaDeAhorro />);

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Guardar meta' })).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXTO.cargandoProgreso)).toBeNull();
    expect(screen.queryByLabelText(TEXTO.cargandoMeta)).toBeNull();

    await act(async () => deRecs.resolver(lista(REC.META_EN_RIESGO)));

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(hayIndicador()).toBe(false);
  });

  const FALLOS: [string, Error][] = [
    ['un 500', new ApiError(500, 'Internal server error')],
    ['un 400', new ApiError(400, 'mes must be valid')],
    ...CON_TEXTO_GENERAL.map(([, code, error]): [string, Error] => [`un ${code}`, error]),
    ['un código que la app no conoce', desconocido(422)],
    ['una dirección que no existe', rutaNoEncontrada()],
    ['un código con action', conCodigo(500, 'ERROR_INTERNO', 'Internal server error', 'Llama a soporte')],
  ];

  it.each(FALLOS)('CA-RF46-F10 si falla (%s) avisa con el texto de la app y permite reintentar', async (_caso, error) => {
    await mostrar({ recs: error });

    expect(screen.getByText(TEXTO.error)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(new RegExp(`^${escapar(TEXTO.error)}$`));
    expect(boton(TEXTO.reintentar)).toBeOnTheScreen();
    expect(hayTitulo()).toBe(false);
    CODIGOS.forEach((c) => expect(hayTexto(REC[c].mensaje)).toBe(false));
    // Nunca el message, el action ni el code del servidor, ni números de estado
    const todo = textoDeLaPantalla();
    expect(todo).not.toMatch(
      /Internal server|must be valid|Revisa los datos marcados|Too Many Requests|Esa deuda|Elimina primero|Llama a soporte|Cannot DELETE/,
    );
    expect(todo).not.toMatch(CODIGOS_Y_TECNICISMOS);
  });

  it('CA-RF46-F11 sin conexión avisa y deja ver el título y "Volver"', async () => {
    await mostrar({ recs: new NetworkError() });

    expect(screen.getByText(TEXTO.red)).toBeOnTheScreen();
    expect(boton(TEXTO.reintentar)).toBeOnTheScreen();
    expect(screen.getByText('Meta de ahorro')).toBeOnTheScreen();
    expect(boton('Volver')).toBeOnTheScreen();
  });

  it('CA-RF46-F12 "Reintentar" vuelve a pedir el mismo mes, una sola vez, aunque se toque dos veces', async () => {
    await mostrar({ progreso: PROGRESO_CON_META, meta: META_MONTO, recs: new ApiError(500, 'x') });
    const nueva = pendiente<RecomendacionesAhorro>();
    recomendaciones.mockReturnValueOnce(nueva.promesa);

    await fireEvent.press(boton(TEXTO.reintentar));
    const otra = screen.queryByRole('button', { name: TEXTO.reintentar });
    if (otra) await fireEvent.press(otra);

    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
    expect(hayTexto(TEXTO.error)).toBe(false);
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenLastCalledWith('2026-09');
    // Solo las recomendaciones: lo demás no se vuelve a pedir
    expect(progreso).toHaveBeenCalledTimes(1);
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(acumulado).toHaveBeenCalledTimes(1);

    await act(async () => nueva.resolver(lista(REC.META_EN_RIESGO)));

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F12 si al reintentar vuelve a fallar ve de nuevo el aviso', async () => {
    await mostrar({ recs: new ApiError(500, 'x') });

    await fireEvent.press(boton(TEXTO.reintentar));

    expect(await screen.findByText(TEXTO.error)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
  });

  it('CA-RF46-F12 si al reintentar responde una lista vacía, la sección desaparece', async () => {
    await mostrar({ recs: new ApiError(500, 'x') });
    recomendaciones.mockResolvedValueOnce(lista());

    await fireEvent.press(boton(TEXTO.reintentar));

    await waitFor(() => expect(hayTexto(TEXTO.error)).toBe(false));
    expect(hayTitulo()).toBe(false);
    expect(hayIndicador()).toBe(false);
  });

  it.each([
    ['500', new ApiError(500, 'x')],
    ['sin conexión', new NetworkError()],
  ])('CA-RF46-F13 si las recomendaciones fallan (%s) la tarjeta y el formulario siguen funcionando', async (_caso, error) => {
    await mostrar({ progreso: PROGRESO_CON_META, meta: META_MONTO, recs: error });

    expect(screen.getByText('83%')).toBeOnTheScreen();
    await escribirMonto('1800000');
    await tocarGuardar();

    await waitFor(() => expect(actualizar).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(TEXTO.guardada)).toBeOnTheScreen();
  });

  it.each([
    ['SESION_INVALIDA', conCodigo(401, 'SESION_INVALIDA', 'Sesión inválida o vencida')],
    ['sin code', new ApiError(401, 'Sesión inválida o vencida')],
    ['un code desconocido', conCodigo(401, 'ALGO_NUEVO', 'x', 'y')],
  ])('CA-RF46-F14 con un 401 (%s) no hay aviso propio de las recomendaciones', async (_caso, error) => {
    preparar({ recs: error });
    await render(<MetaDeAhorro />);
    await screen.findByRole('button', { name: 'Guardar meta' });
    await esperarQueAsiente();

    expect(recomendaciones).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(hayTexto(TEXTO.error)).toBe(false);
    expect(hayTexto(TEXTO.red)).toBe(false);
    expect(hayBoton(TEXTO.reintentar)).toBe(false);
    expect(hayTitulo()).toBe(false);
  });

  it('CA-RF46-F15 si el progreso falla, las recomendaciones se ven y su "Reintentar" no vuelve a pedir lo otro', async () => {
    await mostrar({ progreso: new ApiError(500, 'x'), meta: META_MONTO, recs: [REC.GASTOS_SUPERAN_INGRESO] });

    expect(screen.getByText(REC.GASTOS_SUPERAN_INGRESO.mensaje)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO.errorProgreso)).toBeOnTheScreen();
    expect(boton(TEXTO.reintentarProgreso)).toBeOnTheScreen();

    progreso.mockResolvedValueOnce(PROGRESO_CON_META);
    await fireEvent.press(boton(TEXTO.reintentarProgreso));
    await esperarQueAsiente();

    expect(await screen.findByText('83%')).toBeOnTheScreen();
    expect(progreso).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenCalledTimes(1);
    expect(screen.getByText(REC.GASTOS_SUPERAN_INGRESO.mensaje)).toBeOnTheScreen();
  });

  it('CA-RF46-F15 si la meta del mes falla, las recomendaciones se ven y los "Reintentar" no se tocan entre sí', async () => {
    await mostrar({ meta: new ApiError(500, 'x'), progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });

    expect(screen.getByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO.errorMeta)).toBeOnTheScreen();

    obtener.mockResolvedValueOnce(META_MONTO);
    await fireEvent.press(boton('Reintentar'));
    await esperarQueAsiente();

    expect(obtener).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenCalledTimes(1);
    expect(progreso).toHaveBeenCalledTimes(1);
    expect(screen.getByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
  });

  it('CA-RF46-F15 el "Reintentar" de las recomendaciones no vuelve a pedir el progreso ni la meta', async () => {
    await mostrar({ meta: new ApiError(500, 'x'), progreso: new ApiError(500, 'x'), recs: new ApiError(500, 'x') });
    expect(screen.getByText(TEXTO.error)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO.errorProgreso)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO.errorMeta)).toBeOnTheScreen();

    await fireEvent.press(boton(TEXTO.reintentar));
    await esperarQueAsiente();

    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(progreso).toHaveBeenCalledTimes(1);
    expect(obtener).toHaveBeenCalledTimes(1);
  });
});

describe('Recomendaciones: se actualizan al guardar, cambiar o quitar la meta', () => {
  it('CA-RF46-F16 al crear la meta, la sección pasa de "sin meta" a "en riesgo"', async () => {
    await mostrar({ meta: null, progreso: PROGRESO_SIN_META, recs: [REC.SIN_META] });
    recomendaciones.mockResolvedValueOnce(lista(REC.META_EN_RIESGO));
    expect(screen.getByText(REC.SIN_META.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(1);
    await escribirMonto('600000');

    await tocarGuardar();

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenLastCalledWith('2026-09');
    expect(hayTexto(REC.SIN_META.mensaje)).toBe(false);
    expect(screen.getByText(TEXTO.guardada)).toBeOnTheScreen();
    expect(obtener).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F17 al cambiar la meta, la sección muestra lo nuevo', async () => {
    await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });
    recomendaciones.mockResolvedValueOnce(lista(REC.META_CUBIERTA));
    await escribirMonto('200000');

    await tocarGuardar();

    expect(await screen.findByText(REC.META_CUBIERTA.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(hayTexto(REC.META_EN_RIESGO.mensaje)).toBe(false);
    expect(screen.getByText(TEXTO.guardada)).toBeOnTheScreen();
    expect(obtener).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F17 al quitar la meta, la sección muestra lo que responda el backend, sin lo de la meta que ya no existe', async () => {
    await abrirDialogo([REC.META_EN_RIESGO]);
    recomendaciones.mockResolvedValueOnce(lista(REC.SIN_META));

    await fireEvent.press(boton('Quitar'));

    expect(await screen.findByText(REC.SIN_META.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenLastCalledWith('2026-09');
    expect(hayTexto(REC.META_EN_RIESGO.mensaje)).toBe(false);
    expect(screen.getByText(TEXTO.quitada)).toBeOnTheScreen();
    expect(obtener).toHaveBeenCalledTimes(1);
  });

  it('CA-RF46-F18 si la meta ya existía en el servidor (409 al crear) también se actualiza', async () => {
    preparar({ recs: [REC.SIN_META] });
    obtener.mockReset().mockResolvedValueOnce(null).mockResolvedValueOnce(META_MONTO);
    recomendaciones.mockReset().mockResolvedValueOnce(lista(REC.SIN_META)).mockResolvedValueOnce(lista(REC.META_EN_RIESGO));
    crear.mockRejectedValueOnce(new ApiError(409, 'Ya existe una meta de ahorro para ese mes'));
    await render(<MetaDeAhorro />);
    await esperarCarga();
    await escribirMonto('900000');

    await tocarGuardar();

    expect(await screen.findByText(REC.META_EN_RIESGO.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(recomendaciones).toHaveBeenLastCalledWith('2026-09');
  });

  it('CA-RF46-F18 si la meta ya no existía en el servidor (404 al editar) también se actualiza', async () => {
    await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });
    recomendaciones.mockResolvedValueOnce(lista(REC.SIN_META));
    actualizar.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await escribirMonto('1800000');

    await tocarGuardar();

    expect(await screen.findByText(REC.SIN_META.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
    expect(
      screen.getByText('Esta meta ya no existe. Vuelve a guardarla para crearla de nuevo.'),
    ).toBeOnTheScreen();
  });

  it('CA-RF46-F18 si la meta ya estaba quitada (404 al quitar) también se actualiza', async () => {
    eliminar.mockRejectedValueOnce(new ApiError(404, 'Meta de ahorro no encontrada'));
    await abrirDialogo([REC.META_EN_RIESGO]);
    recomendaciones.mockResolvedValueOnce(lista(REC.SIN_META));

    await fireEvent.press(boton('Quitar'));

    expect(await screen.findByText(REC.SIN_META.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(2);
  });

  const SIN_CAMBIO: [string, () => Promise<void>][] = [
    [
      'un monto vacío',
      async () => {
        await mostrar({ recs: [REC.SIN_META] });
        await tocarGuardar();
        await screen.findByText(TEXTO.montoVacio);
      },
    ],
    [
      'un porcentaje en cero',
      async () => {
        await mostrar({ recs: [REC.SIN_META] });
        await fireEvent.press(boton('Porcentaje'));
        await fireEvent.changeText(screen.getByLabelText('Porcentaje de tus ingresos'), '0');
        await tocarGuardar();
        await screen.findByText(TEXTO.porcentajeVacio);
      },
    ],
    [
      'un porcentaje de 150',
      async () => {
        await mostrar({ recs: [REC.SIN_META] });
        await fireEvent.press(boton('Porcentaje'));
        await fireEvent.changeText(screen.getByLabelText('Porcentaje de tus ingresos'), '150');
        await tocarGuardar();
        await screen.findByText(TEXTO.porcentajeAlto);
      },
    ],
    ...(
      [
        ['sin conexión', new NetworkError(), TEXTO.red],
        ['un 400', new ApiError(400, 'x'), TEXTO.errorGuardar],
        ['un 422', new ApiError(422, 'x'), TEXTO.errorGuardar],
        ['un 500', new ApiError(500, 'x'), TEXTO.errorGuardar],
      ] as const
    ).map(([caso, error, aviso]): [string, () => Promise<void>] => [
      `guardar falla (${caso})`,
      async () => {
        crear.mockRejectedValueOnce(error);
        await mostrar({ recs: [REC.SIN_META] });
        await escribirMonto('1500000');
        await tocarGuardar();
        await screen.findByText(aviso);
      },
    ]),
    [
      'guardar recibe un 401',
      async () => {
        crear.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
        await mostrar({ recs: [REC.SIN_META] });
        await escribirMonto('1500000');
        await tocarGuardar();
        await waitFor(() => expect(crear).toHaveBeenCalledTimes(1));
      },
    ],
    [
      'se toca "Cancelar" al quitar',
      async () => {
        await abrirDialogo();
        await fireEvent.press(boton('Cancelar'));
        await waitFor(() => expect(hayTexto(TEXTO.dialogo)).toBe(false));
      },
    ],
    ...(
      [
        ['409 con ahorro', new ApiError(409, 'x'), TEXTO.conAhorro],
        ['sin conexión', new NetworkError(), TEXTO.red],
        ['500', new ApiError(500, 'x'), TEXTO.errorQuitar],
      ] as const
    ).map(([caso, error, aviso]): [string, () => Promise<void>] => [
      `quitar falla (${caso})`,
      async () => {
        eliminar.mockRejectedValueOnce(error);
        await abrirDialogo();
        await fireEvent.press(boton('Quitar'));
        await screen.findByText(aviso);
      },
    ]),
    [
      'quitar recibe un 401',
      async () => {
        eliminar.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
        await abrirDialogo();
        await fireEvent.press(boton('Quitar'));
        await waitFor(() => expect(eliminar).toHaveBeenCalledTimes(1));
      },
    ],
    [
      'se anota el ahorro de un mes',
      async () => {
        await mostrarConAhorroAnotado();
        await fireEvent.press(screen.getByRole('button', { name: 'Anotar el ahorro de agosto 2026' }));
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.changeText(laHoja().getByLabelText('Monto en pesos'), '320000');
        await fireEvent.press(enLaHoja('Guardar ahorro'));
        await waitFor(() => expect(guardarAnotado).toHaveBeenCalledWith('meta-agosto', 320000));
      },
    ],
    [
      'se cambia el ahorro anotado de un mes',
      async () => {
        await mostrarConAhorroAnotado();
        await fireEvent.press(screen.getByRole('button', { name: 'Cambiar el ahorro de junio 2026' }));
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.changeText(laHoja().getByLabelText('Monto en pesos'), '300000');
        await fireEvent.press(enLaHoja('Guardar ahorro'));
        await waitFor(() => expect(guardarAnotado).toHaveBeenCalledWith('meta-junio', 300000));
      },
    ],
    [
      'se borra el ahorro anotado de un mes',
      async () => {
        await mostrarConAhorroAnotado();
        await fireEvent.press(screen.getByRole('button', { name: 'Cambiar el ahorro de junio 2026' }));
        await screen.findByRole('button', { name: 'Guardar ahorro' });
        await fireEvent.press(enLaHoja('Borrar lo anotado'));
        await screen.findByText(TEXTO.dialogoBorrar, VER_TODO);
        await fireEvent.press(enLaHoja('Eliminar'));
        await waitFor(() => expect(guardarAnotado).toHaveBeenCalledWith('meta-junio', 0));
      },
    ],
  ];

  it.each(SIN_CAMBIO)(
    'CA-RF46-F19 si la meta no cambió (%s) las recomendaciones no se vuelven a pedir',
    async (_caso, accion) => {
      await accion();
      await esperarQueAsiente();

      expect(recomendaciones).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF46-F20 mientras se actualiza la sección carga, sin textos viejos, y el formulario ya muestra "Meta guardada."', async () => {
    await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });
    const nuevas = pendiente<RecomendacionesAhorro>();
    recomendaciones.mockReturnValueOnce(nuevas.promesa);
    await escribirMonto('200000');

    await tocarGuardar();

    expect(await screen.findByText(TEXTO.guardada)).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
    expect(hayTexto(REC.META_EN_RIESGO.mensaje)).toBe(false);
    expect(hayTitulo()).toBe(false);
    // El formulario no espera: se puede seguir usando
    expect(boton('Guardar meta')).toBeEnabled();
    await escribirMonto('250000');
    expect(campoMonto()).toHaveDisplayValue('$ 250.000');

    await act(async () => nuevas.resolver(lista(REC.META_CUBIERTA)));

    expect(await screen.findByText(REC.META_CUBIERTA.mensaje)).toBeOnTheScreen();
    expect(hayIndicador()).toBe(false);
  });

  it('CA-RF46-F20 un doble toque en "Guardar meta" produce una sola actualización de las recomendaciones', async () => {
    await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });
    const respuestaDeLaMeta = pendiente<MetaAhorro>();
    actualizar.mockReturnValueOnce(respuestaDeLaMeta.promesa);
    recomendaciones.mockResolvedValueOnce(lista(REC.META_CUBIERTA));
    await escribirMonto('200000');
    const guardar = boton('Guardar meta');

    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    await act(async () => respuestaDeLaMeta.resolver({ ...META_MONTO, valorObjetivo: 200000 }));
    await screen.findByText(REC.META_CUBIERTA.mensaje);
    await esperarQueAsiente();

    expect(actualizar).toHaveBeenCalledTimes(1);
    expect(recomendaciones).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['500', new ApiError(500, 'x'), TEXTO.error],
    ['sin conexión', new NetworkError(), TEXTO.red],
  ])('CA-RF46-F21 si la actualización falla (%s) la sección avisa y el formulario queda intacto', async (_caso, error, aviso) => {
    await mostrar({ meta: META_MONTO, progreso: PROGRESO_CON_META, recs: [REC.META_EN_RIESGO] });
    recomendaciones.mockRejectedValueOnce(error).mockResolvedValueOnce(lista(REC.META_CUBIERTA));
    await escribirMonto('200000');

    await tocarGuardar();

    expect(await screen.findByText(aviso)).toBeOnTheScreen();
    expect(boton(TEXTO.reintentar)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO.guardada)).toBeOnTheScreen();
    // El único aviso de error es el de las recomendaciones
    expect(screen.getAllByText(aviso)).toHaveLength(1);
    expect(hayTexto(TEXTO.errorGuardar)).toBe(false);
    expect(hayTexto(TEXTO.errorMeta)).toBe(false);
    expect(campoMonto()).toHaveDisplayValue('$ 200.000');

    await fireEvent.press(boton(TEXTO.reintentar));

    expect(await screen.findByText(REC.META_CUBIERTA.mensaje)).toBeOnTheScreen();
    expect(recomendaciones).toHaveBeenCalledTimes(3);
    expect(screen.getByText(TEXTO.guardada)).toBeOnTheScreen();
  });

  it('CA-RF46-F22 si dos actualizaciones se cruzan, queda la última', async () => {
    await mostrar({ meta: null, progreso: PROGRESO_SIN_META, recs: [REC.SIN_META] });
    const primera = pendiente<RecomendacionesAhorro>();
    const segunda = pendiente<RecomendacionesAhorro>();
    recomendaciones.mockReturnValueOnce(primera.promesa).mockReturnValueOnce(segunda.promesa);
    await escribirMonto('600000');
    await tocarGuardar();
    await screen.findByText(TEXTO.guardada);
    await waitFor(() => expect(recomendaciones).toHaveBeenCalledTimes(2));

    // Enseguida la quita: la actualización 2
    await fireEvent.press(boton('Quitar meta'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(recomendaciones).toHaveBeenCalledTimes(3));

    const delFinal = { ...REC.SIN_META, mensaje: 'Sin meta otra vez: este texto es el de la última respuesta.' };
    await act(async () => segunda.resolver(lista(delFinal)));
    expect(await screen.findByText(delFinal.mensaje)).toBeOnTheScreen();
    // La respuesta tardía de la 1 (con meta) no pisa a la última
    await act(async () => primera.resolver(lista(REC.META_EN_RIESGO)));
    await esperarQueAsiente();

    expect(screen.getByText(delFinal.mensaje)).toBeOnTheScreen();
    expect(hayTexto(REC.META_EN_RIESGO.mensaje)).toBe(false);
  });
});

describe('Recomendaciones: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF46-F28 el indicador de carga se anuncia como "Cargando tus recomendaciones"', async () => {
    recomendaciones.mockReset().mockReturnValueOnce(pendiente<RecomendacionesAhorro>().promesa);

    await render(<MetaDeAhorro />);

    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
  });

  it('CA-RF46-F28 el título es un encabezado y cada recomendación es un texto legible, sin nombres de código', async () => {
    await mostrar({ recs: [REC.GASTOS_SUPERAN_INGRESO, REC.CATEGORIA_DISPARADA] });

    const comoEncabezado =
      screen.queryByRole('heading', { name: TEXTO.titulo }) ??
      screen.queryByRole('header', { name: TEXTO.titulo });
    expect(comoEncabezado).toBeOnTheScreen();
    expect(screen.getByText(REC.GASTOS_SUPERAN_INGRESO.mensaje)).toBeOnTheScreen();
    expect(screen.getByText(REC.CATEGORIA_DISPARADA.mensaje)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/GASTOS_SUPERAN_INGRESO|CATEGORIA_DISPARADA/)).toBeNull();
    expect(textoDeLaPantalla()).not.toMatch(/[A-Z]{2,}_[A-Z_]+/);
  });

  it('CA-RF46-F28 el aviso de error se anuncia como alerta y el botón como "Reintentar recomendaciones"', async () => {
    await mostrar({ recs: new ApiError(500, 'x') });

    expect(screen.getByRole('alert')).toHaveTextContent(TEXTO.error);
    expect(screen.getByRole('button', { name: TEXTO.reintentar })).toBeOnTheScreen();
  });

  // Lo que escribe la app (no los `mensaje` del backend) no usa términos técnicos ni nombres de códigos
  const TECNICO = new RegExp(`${CODIGOS_Y_TECNICISMOS.source}|\\b(codigo|código|datos|periodo|NaN)\\b`);

  it.each([
    ['con recomendaciones', [REC.META_CUBIERTA]],
    ['con un error del servidor', new ApiError(500, 'x')],
    ['sin conexión', new NetworkError()],
  ] as [string, Recomendacion[] | Error][])(
    'CA-RF46-F29 los textos propios de la app son cotidianos (%s)',
    async (_caso, recs) => {
      await mostrar({ recs });

      expect(textoDeLaPantalla()).not.toMatch(TECNICO);
    },
  );

  it('CA-RF46-F29 el texto del indicador de carga es cotidiano', async () => {
    recomendaciones.mockReset().mockReturnValueOnce(pendiente<RecomendacionesAhorro>().promesa);

    await render(<MetaDeAhorro />);

    const indicador = screen.getByLabelText(TEXTO.cargando);
    expect(indicador.props.accessibilityLabel).toBe(TEXTO.cargando);
    expect(indicador.props.accessibilityLabel).not.toMatch(TECNICO);
  });
});
