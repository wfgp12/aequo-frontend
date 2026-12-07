import {
  consultarDeudas,
  eliminarAbono,
  eliminarPrestamo,
  listarAbonos,
  listarDeudas,
  registrarAbono,
  registrarPrestamo,
  type Abono,
  type AbonoRegistrado,
  type DeudaConPrestamos,
  type Prestamo,
  type PrestamoRegistrado,
  type ResumenDeDeudas,
} from '@/lib/api/deudas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, usarParametros } from './router-simulado';
import { boton, textosEnOrden, VER_TODO, volverDeLaHoja } from './tarjetas';

// Ayudas de las pruebas de préstamos y abonos (criterios/06-prestamos.md y criterios/06-abonos.md). No son pruebas:
// Jest solo corre los archivos *.test.ts(x). Cada archivo de prueba simula `expo-router` y `@/lib/api/deudas` (los
// `jest.mock` no se comparten) con las siete funciones del adaptador:
//   jest.mock('@/lib/api/deudas', () => ({ listarDeudas: jest.fn(), consultarDeudas: jest.fn(),
//     registrarPrestamo: jest.fn(), eliminarPrestamo: jest.fn(), listarAbonos: jest.fn(),
//     registrarAbono: jest.fn(), eliminarAbono: jest.fn() }));
// Las pantallas se piden con `require` dentro de cada ayuda, para que cada archivo dependa solo de la que usa.

export const TEXTO = {
  cargando: 'Cargando tus préstamos',
  cargandoDetalle: 'Cargando el préstamo',
  errorCarga: 'No pudimos cargar tus préstamos. Inténtalo de nuevo en unos minutos.',
  vacio: 'Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.',
  nota: 'El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.',
  yaNoExiste: 'Este préstamo ya no existe.',
  dineroRecibido: 'Este dinero entra como dinero recibido: no cuenta como ingreso propio.',
  errorGuardar: 'No pudimos guardar tu préstamo. Revisa los datos e inténtalo de nuevo.',
  enProceso: 'Tu préstamo todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  interesDistinto:
    'Ya le debes a esta persona con otro interés. Vuelve atrás y elígela en la lista para conservarlo.',
  simultaneo: 'Se estaba guardando otro préstamo de esta persona. Inténtalo de nuevo.',
  tituloDialogo: '¿Eliminar este préstamo?',
  conAbonos:
    'Esta deuda ya tiene abonos, así que no se puede eliminar ninguno de sus préstamos. Elimina primero sus abonos.',
  errorEliminar: 'No pudimos eliminar el préstamo. Inténtalo de nuevo en unos minutos.',
};

/** Los textos nuevos de los abonos (criterios/06-abonos.md, decisión D10). */
export const TEXTO_ABONO = {
  historial: 'HISTORIAL DE ABONOS',
  prestados: 'LO QUE TE HAN PRESTADO',
  sinAbonos: 'Todavía no has registrado abonos.',
  yaPagada: 'Esta deuda ya está pagada: no necesita más abonos.',
  valorVacio: 'Escribe un valor mayor que cero.',
  errorGuardar: 'No pudimos guardar tu abono. Revisa los datos e inténtalo de nuevo.',
  enProceso: 'Tu abono todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  excede: 'Ese abono es más de lo que debes. Revisa el valor e inténtalo con uno menor.',
  tituloDialogo: '¿Eliminar este abono?',
  errorEliminar: 'No pudimos eliminar el abono. Inténtalo de nuevo en unos minutos.',
  activaExistente:
    'Ya tienes otra deuda activa con esta persona, así que no se puede volver a abrir esta. Salda o elimina primero la otra.',
};

// --- Hoy es el 28 de noviembre de 2026 ---

const HOY = new Date(2026, 10, 28, 12);
export const fijarHoy = () =>
  jest.useFakeTimers({
    now: HOY,
    doNotFake: [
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
    ],
  });
export const dejarHoy = () => jest.useRealTimers();

// --- Lo que responde GET /deudas ---

const CREADA = '2026-09-20T15:00:00.000Z';

const prestamo = (id: string, monto: number, fecha: string, descripcion: string): Prestamo => ({
  id,
  monto,
  fecha,
  descripcion,
  creadaEn: CREADA,
});

export const BANCOLOMBIA: DeudaConPrestamos = {
  id: 'deuda-banco',
  acreedor: 'Bancolombia',
  tipoInteres: 'TASA',
  valorInteres: 0.02,
  saldada: false,
  creadaEn: CREADA,
  prestado: 1000000,
  intereses: 20000,
  abonado: 0,
  saldo: 1020000,
  prestamos: [prestamo('p-banco', 1000000, '2026-10-01', 'Préstamo recibido')],
};

export const PRESTAMO_ARRIENDO = prestamo('p-arriendo', 200000, '2026-09-20', 'Para el arriendo');
export const PRESTAMO_AGOSTO = prestamo('p-agosto', 500000, '2026-08-15', 'Préstamo recibido');

export const PAPA: DeudaConPrestamos = {
  id: 'deuda-papa',
  acreedor: 'Papá',
  tipoInteres: 'SIN_INTERES',
  valorInteres: 0,
  saldada: false,
  creadaEn: CREADA,
  prestado: 700000,
  intereses: 0,
  abonado: 150000,
  saldo: 550000,
  prestamos: [PRESTAMO_ARRIENDO, PRESTAMO_AGOSTO],
};

export const PAPA_PAGADA: DeudaConPrestamos = {
  id: 'deuda-papa-pagada',
  acreedor: 'Papá',
  tipoInteres: 'SIN_INTERES',
  valorInteres: 0,
  saldada: true,
  creadaEn: '2026-01-10T15:00:00.000Z',
  prestado: 80000,
  intereses: 0,
  abonado: 80000,
  saldo: 0,
  prestamos: [prestamo('p-viejo', 80000, '2026-01-10', 'Mercado')],
};

export const JUAN: DeudaConPrestamos = {
  id: 'deuda-juan',
  acreedor: 'Juan',
  tipoInteres: 'SIN_INTERES',
  valorInteres: 0,
  saldada: false,
  creadaEn: CREADA,
  prestado: 300000,
  intereses: 0,
  abonado: 0,
  saldo: 300000,
  prestamos: [prestamo('p-juan', 300000, '2026-07-05', 'Préstamo recibido')],
};

/** Una deuda con saldo a favor: se abonó de más. */
export const ZOE: DeudaConPrestamos = {
  id: 'deuda-zoe',
  acreedor: 'Zoe',
  tipoInteres: 'SIN_INTERES',
  valorInteres: 0,
  saldada: true,
  creadaEn: '2026-01-10T15:00:00.000Z',
  prestado: 1000000,
  intereses: 20000,
  abonado: 1100000,
  saldo: -80000,
  prestamos: [prestamo('p-zoe', 1000000, '2026-01-10', 'Préstamo recibido')],
};

/** La misma deuda con otro saldo (y las demás cifras como estaban). */
export const conSaldo = (deuda: DeudaConPrestamos, saldo: number, saldada = deuda.saldada) => ({
  ...deuda,
  saldo,
  saldada,
});

/** Lo que responde el 201 de POST /deudas/prestamos. */
export const registrado = (
  acreedor = 'Juan',
  monto = 500000,
  deudaCreada = true,
): PrestamoRegistrado => ({
  deudaCreada,
  deuda: {
    id: 'deuda-nueva',
    acreedor,
    tipoInteres: 'SIN_INTERES',
    valorInteres: 0,
    saldada: false,
    creadaEn: CREADA,
  },
  prestamo: prestamo('p-nuevo', monto, '2026-11-28', 'Préstamo recibido'),
});

// --- Lo que responde GET /deudas/:id/abonos ---

export const abonoDe = (
  id: string,
  monto: number,
  fecha: string,
  descripcion = 'Abono a deuda',
): Abono => ({ id, monto, fecha, descripcion, creadaEn: CREADA });

export const ABONO_NOV = abonoDe('abono-nov', 100000, '2026-11-15', 'Cuota de noviembre');
export const ABONO_OCT = abonoDe('abono-oct', 50000, '2026-10-20');
export const ABONO_MERCADO = abonoDe('abono-mercado', 80000, '2026-02-01');
export const ABONO_ZOE = abonoDe('abono-zoe', 1100000, '2026-02-10');
export const ABONO_HOY = abonoDe('abono-hoy', 20000, '2026-11-28');
export const ABONO_AYER = abonoDe('abono-ayer', 30000, '2026-11-27', 'Para el mercado');

/** Los abonos de cada deuda de prueba (cada una tiene los suyos). */
export const ABONOS_DE: Record<string, Abono[]> = {
  'deuda-papa': [ABONO_NOV, ABONO_OCT],
  'deuda-papa-pagada': [ABONO_MERCADO],
  'deuda-zoe': [ABONO_ZOE],
  'deuda-banco': [],
  'deuda-juan': [],
};

/** Lo que responde el 201 de POST /deudas/:id/abonos: el abono y la deuda de Papá con las cifras nuevas (sin `prestamos`). */
export const abonoRegistrado = (
  monto = 100000,
  deuda: Partial<AbonoRegistrado['deuda']> = {},
): AbonoRegistrado => ({
  abono: abonoDe('abono-nuevo', monto, '2026-11-28'),
  deuda: {
    id: 'deuda-papa',
    acreedor: 'Papá',
    tipoInteres: 'SIN_INTERES',
    valorInteres: 0,
    saldada: false,
    creadaEn: CREADA,
    prestado: 700000,
    intereses: 0,
    abonado: 250000,
    saldo: 450000,
    ...deuda,
  },
});

// --- El adaptador simulado ---

export const listar = () => jest.mocked(listarDeudas);
export const consultar = () => jest.mocked(consultarDeudas);
export const registrar = () => jest.mocked(registrarPrestamo);
export const eliminar = () => jest.mocked(eliminarPrestamo);
export const abonos = () => jest.mocked(listarAbonos);
export const abonar = () => jest.mocked(registrarAbono);
export const quitarAbono = () => jest.mocked(eliminarAbono);

/** Lo que responde GET /deudas con ese total (por defecto, el de Bancolombia y Papá). */
export const resumen = (items: DeudaConPrestamos[], totalAdeudado = 1570000): ResumenDeDeudas => ({
  totalAdeudado,
  items,
});

/** `listarAbonos` entrega los abonos de la deuda que se pide, según ABONOS_DE (`[]` si no se conoce). */
export const servirAbonos = () =>
  abonos()
    .mockReset()
    .mockImplementation(async (id) => ABONOS_DE[id] ?? []);

export const datosEnviados = (n = 0) =>
  // Lo que de verdad viaja: un campo en `undefined` no se envía
  JSON.parse(JSON.stringify(registrar().mock.calls[n][0]));
export const claveEnviada = (n = 0) => registrar().mock.calls[n][1];

/** Lo que viaja en la n-ésima llamada a `registrarAbono`, sin campos en `undefined`. */
export const abonoEnviado = (n = 0) => JSON.parse(JSON.stringify(abonar().mock.calls[n][1]));
export const claveDeAbono = (n = 0) => abonar().mock.calls[n][2];
export const clavesDeAbono = () => abonar().mock.calls.map(([, , clave]) => clave);

// --- Lo que se ve ---

/** Todo el texto de la pantalla en una línea. */
export const plano = () => textosEnOrden().join(' ').replace(/\s+/g, ' ');

/** Cuántas veces la app regresó a "Mis préstamos" (volviendo atrás o yendo a la ruta). */
export const vecesQueVolvio = () =>
  router.back.mock.calls.length +
  [...router.replace.mock.calls, ...router.navigate.mock.calls].filter(
    ([ruta]) => ruta === '/prestamos',
  ).length;

// --- Pantallas ---

export async function montarLista() {
  const MisPrestamos = require('@/app/prestamos').default;
  return render(<MisPrestamos />);
}

export async function montarDetalle(deuda: { id: string; acreedor: string } = PAPA) {
  usarParametros({ id: deuda.id, nombre: deuda.acreedor });
  const Detalle = require('@/app/prestamos/[id]').default;
  return render(<Detalle />);
}

export async function montarRegistro() {
  const RegistrarPrestamo = require('@/app/registrar-prestamo').default;
  return render(<RegistrarPrestamo />);
}

// --- Recorrido del registro ---

export const campoValor = () => screen.getByLabelText('Monto en pesos');
export const siguiente = () => boton('Siguiente');
export const atras = () => boton('Atrás');
export const avanzar = () => fireEvent.press(siguiente());

/** Escribe el valor y llega a "¿Quién te prestó?". */
export async function hastaQuien(valor = '500000') {
  const pantalla = await montarRegistro();
  await fireEvent.changeText(campoValor(), valor);
  await avanzar();
  await screen.findByText('¿Quién te prestó?');
  return pantalla;
}

/** En "¿Quién te prestó?", toca "+ Nuevo prestamista", escribe el nombre y toca "Siguiente". */
export async function nuevoPrestamista(nombre: string) {
  await fireEvent.press(await screen.findByRole('button', { name: '+ Nuevo prestamista' }));
  await fireEvent.changeText(screen.getByLabelText('¿Cómo se llama?'), nombre);
  await avanzar();
}

/** Con una persona nueva, llega a "¿Tiene interés?". */
export async function hastaInteres(nombre = 'Juan', valor?: string) {
  const pantalla = await hastaQuien(valor);
  await nuevoPrestamista(nombre);
  await screen.findByText('¿Tiene interés?');
  return pantalla;
}

/** Toca a una persona de la lista a la que ya se le debe y llega a la fecha. */
export async function elegirPersona(nombre: string) {
  await fireEvent.press(await screen.findByRole('button', { name: nombre }));
  await screen.findByText('¿Cuándo fue?');
}

/** Desde el interés, a la fecha. */
export async function aLaFecha() {
  await avanzar();
  await screen.findByText('¿Cuándo fue?');
}

/** Desde la fecha, a la nota y el resumen. */
export async function aLaNota() {
  await avanzar();
  await screen.findByText('¿Quieres agregar una nota?');
}

/** Persona nueva, sin interés, de hoy: queda en el resumen. */
export async function hastaResumen(nombre = 'Juan', valor?: string) {
  const pantalla = await hastaInteres(nombre, valor);
  await aLaFecha();
  await aLaNota();
  return pantalla;
}

export const guardar = () => fireEvent.press(screen.getByText('Guardar'));

/** Desde el interés ya elegido, termina el recorrido y guarda. */
export async function guardarDesdeInteres() {
  await aLaFecha();
  await aLaNota();
  await guardar();
  await screen.findByText('¡Listo!');
}

// --- El detalle de una deuda y la hoja "Pago de deuda" ---

/** El detalle ya cargado: el resumen, el historial y la lista de préstamos. */
export async function mostrarDetalleCompleto(deuda: { id: string; acreedor: string } = PAPA) {
  await montarDetalle(deuda);
  await screen.findByText(TEXTO_ABONO.historial);
}

export const campoMonto = () => screen.getByLabelText('Monto en pesos');
export const campoNotaAbono = () => screen.getByLabelText('Nota');
export const botonGuardarAbono = () => boton('Guardar abono');
export const volverDeLaHojaDeAbono = () => volverDeLaHoja('Pago de deuda');
export const escribirMonto = (monto: string) => fireEvent.changeText(campoMonto(), monto);
export const escribirNotaAbono = (nota: string) => fireEvent.changeText(campoNotaAbono(), nota);

/** La hoja sigue abierta: se ve el formulario ("Pago de deuda") o la confirmación ("¡Listo!"). */
export const hojaAbierta = () =>
  ['Pago de deuda', '¡Listo!'].some((texto) => screen.queryByText(texto, VER_TODO) !== null);
export const esperarHojaCerrada = () => waitFor(() => expect(hojaAbierta()).toBe(false));

/** Del detalle ya cargado a la hoja "Pago de deuda" abierta. */
export async function abrirHojaDeAbono() {
  await fireEvent.press(boton('Registrar abono'));
  await screen.findByText('Pago de deuda');
}

/** El detalle de Papá con la hoja abierta y el monto escrito (por defecto $ 100.000). */
export async function hojaConMonto(monto = '100000', deuda = PAPA) {
  await mostrarDetalleCompleto(deuda);
  await abrirHojaDeAbono();
  await escribirMonto(monto);
}

/** Guarda el abono y espera la confirmación "¡Listo!". */
export async function guardarYVerConfirmacion() {
  await fireEvent.press(botonGuardarAbono());
  await screen.findByText('¡Listo!');
}
