import { ApiError, NetworkError } from '@/lib/api/client';
import type { Abono, DeudaConPrestamos } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { conCodigo } from './ayudas/errores';
import {
  ABONO_AYER,
  ABONO_HOY,
  ABONO_NOV,
  ABONO_OCT,
  abonoDe,
  abonar,
  abonos,
  BANCOLOMBIA,
  conSaldo,
  dejarHoy,
  eliminar,
  fijarHoy,
  JUAN,
  listar,
  mostrarDetalleCompleto,
  montarDetalle,
  PAPA,
  PAPA_PAGADA,
  plano,
  quitarAbono,
  registrar,
  servirAbonos,
  TEXTO,
  TEXTO_ABONO,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter, router } from './ayudas/router-simulado';
import { boton, laHoja, pendiente, RED } from './ayudas/tarjetas';

// El detalle de una deuda con su resumen, el botón de abonar y el historial de abonos (criterios/06-abonos.md,
// CA-RF38-F08 a F15, F17 y CA-RF36-F05). El backend se simula en el borde del adaptador (lib/api/deudas); el detalle
// pide `listarDeudas` y `listarAbonos` a la vez.
jest.mock('expo-router', () => {
  const simulado = require('./ayudas/router-simulado');
  return {
    ...simulado.expoRouterSimulado(),
    useRouter: () => ({ ...simulado.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/deudas', () => ({
  listarDeudas: jest.fn(),
  consultarDeudas: jest.fn(),
  registrarPrestamo: jest.fn(),
  eliminarPrestamo: jest.fn(),
  listarAbonos: jest.fn(),
  registrarAbono: jest.fn(),
  eliminarAbono: jest.fn(),
}));

const TODAS = [BANCOLOMBIA, PAPA, PAPA_PAGADA, ZOE, JUAN];
const BOTON_ABONAR = 'Registrar abono';
const hayBotonAbonar = () => screen.queryByRole('button', { name: BOTON_ABONAR }) !== null;
const hayHistorial = () => screen.queryByText(TEXTO_ABONO.historial) !== null;
const hayResumen = () => screen.queryByText('Saldo pendiente') !== null;
const eliminarAbonoDe = (monto: string, fecha: string) => `Eliminar el abono de ${monto}, ${fecha}`;
const EN_NOVIEMBRE = eliminarAbonoDe('$ 100.000', '15 de noviembre de 2026');
const EN_OCTUBRE = eliminarAbonoDe('$ 50.000', '20 de octubre de 2026');

/** Muestra el detalle de una deuda con lo que responde el backend (la deuda y sus abonos). */
async function mostrar(deuda: DeudaConPrestamos = PAPA, susAbonos?: Abono[]) {
  listar().mockResolvedValue(TODAS.map((d) => (d.id === deuda.id ? deuda : d)));
  if (susAbonos) abonos().mockResolvedValue(susAbonos);
  await mostrarDetalleCompleto(deuda);
}

function tituloYVolver() {
  expect(screen.getByText('Papá')).toBeOnTheScreen();
  expect(boton('Volver')).toBeOnTheScreen();
}

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  listar().mockReset().mockResolvedValue(TODAS);
  servirAbonos();
  abonar().mockReset();
  quitarAbono().mockReset();
  registrar().mockReset();
  eliminar().mockReset();
});
afterEach(() => dejarHoy());

describe('Detalle: la carga de la deuda y sus abonos', () => {
  it('CA-RF38-F08 mientras carga solo ve el título, "Volver" y el indicador, y pide la deuda y sus abonos una vez cada una', async () => {
    const deudas = pendiente<DeudaConPrestamos[]>();
    const susAbonos = pendiente<Abono[]>();
    listar().mockReturnValue(deudas.promesa);
    abonos().mockReturnValue(susAbonos.promesa);

    await montarDetalle();

    tituloYVolver();
    expect(screen.getByLabelText(TEXTO.cargandoDetalle)).toBeOnTheScreen();
    expect(hayResumen()).toBe(false);
    expect(hayBotonAbonar()).toBe(false);
    expect(hayHistorial()).toBe(false);
    expect(screen.queryByText(TEXTO_ABONO.prestados)).toBeNull();
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledWith('deuda-papa');
    expect(abonar()).not.toHaveBeenCalled();
    expect(quitarAbono()).not.toHaveBeenCalled();
    expect(registrar()).not.toHaveBeenCalled();
    expect(eliminar()).not.toHaveBeenCalled();

    await act(async () => {
      deudas.resolver([PAPA]);
      susAbonos.resolver([ABONO_NOV, ABONO_OCT]);
    });

    expect(await screen.findByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(hayResumen()).toBe(true);
    expect(boton(BOTON_ABONAR)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXTO.cargandoDetalle)).toBeNull();
  });

  it('CA-RF38-F08 si solo llegó una de las dos respuestas, todavía solo ve el indicador', async () => {
    const susAbonos = pendiente<Abono[]>();
    abonos().mockReturnValue(susAbonos.promesa);

    await montarDetalle();
    await act(async () => {});

    expect(screen.getByLabelText(TEXTO.cargandoDetalle)).toBeOnTheScreen();
    expect(hayResumen()).toBe(false);
    expect(hayBotonAbonar()).toBe(false);
    expect(screen.queryByText(TEXTO_ABONO.prestados)).toBeNull();

    await act(async () => susAbonos.resolver([ABONO_NOV, ABONO_OCT]));

    expect(await screen.findByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
  });

  it.each([
    ['la deuda falla sin conexión', () => listar().mockRejectedValueOnce(new NetworkError()), RED],
    ['la deuda falla con un 500', () => listar().mockRejectedValueOnce(new ApiError(500, 'x')), TEXTO.errorCarga],
    ['los abonos fallan sin conexión', () => abonos().mockRejectedValueOnce(new NetworkError()), RED],
    ['los abonos fallan con un 500', () => abonos().mockRejectedValueOnce(new ApiError(500, 'x')), TEXTO.errorCarga],
  ])('CA-RF38-F09 si %s: avisa con "Reintentar", sin resumen, historial ni préstamos', async (_caso, fallar, mensaje) => {
    fallar();

    await montarDetalle();

    expect(await screen.findByText(mensaje)).toBeOnTheScreen();
    tituloYVolver();
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(hayResumen()).toBe(false);
    expect(hayHistorial()).toBe(false);
    expect(screen.queryByText(TEXTO_ABONO.prestados)).toBeNull();
    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF38-F09 "Reintentar" vuelve a pedir las dos, una vez cada una aunque se toque dos veces', async () => {
    abonos().mockRejectedValueOnce(new NetworkError());
    await montarDetalle();
    await screen.findByText(RED);
    const deudas = pendiente<DeudaConPrestamos[]>();
    const susAbonos = pendiente<Abono[]>();
    listar().mockReturnValueOnce(deudas.promesa);
    abonos().mockReturnValueOnce(susAbonos.promesa);

    await fireEvent.press(boton('Reintentar'));
    // Si el botón sigue ahí mientras carga, un segundo toque no debe repetir las consultas
    const segundo = screen.queryByRole('button', { name: 'Reintentar' });
    if (segundo) await fireEvent.press(segundo);

    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);

    await act(async () => {
      deudas.resolver([PAPA]);
      susAbonos.resolver([ABONO_NOV, ABONO_OCT]);
    });

    expect(await screen.findByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(screen.queryByText(RED)).toBeNull();
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF38-F09 un 404 DEUDA_NO_ENCONTRADA al pedir los abonos dice que el préstamo ya no existe, sin "Reintentar"', async () => {
    abonos().mockRejectedValue(conCodigo(404, 'DEUDA_NO_ENCONTRADA'));

    await montarDetalle();

    expect(await screen.findByText(TEXTO.yaNoExiste)).toBeOnTheScreen();
    tituloYVolver();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hayResumen()).toBe(false);
    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF38-F09 si la deuda no viene entre las que responde el backend, dice que ya no existe, sin "Reintentar"', async () => {
    listar().mockResolvedValue([BANCOLOMBIA]);

    await montarDetalle();

    expect(await screen.findByText(TEXTO.yaNoExiste)).toBeOnTheScreen();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hayBotonAbonar()).toBe(false);
  });

  it.each([
    ['la deuda', () => listar().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'))],
    ['los abonos', () => abonos().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'))],
  ])('CA-RF38-F09 un 401 al pedir %s no muestra un aviso propio ni "Reintentar"', async (_caso, fallar) => {
    fallar();

    await montarDetalle();
    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(TEXTO.errorCarga)).toBeNull();
    expect(screen.queryByText(TEXTO.yaNoExiste)).toBeNull();
  });
});

describe('Detalle: el resumen de la deuda', () => {
  it('CA-RF38-F10 muestra el saldo pendiente y, debajo, lo prestado, los intereses y lo abonado', async () => {
    await mostrar();

    expect(screen.getByText('Saldo pendiente')).toBeOnTheScreen();
    expect(plano()).toMatch(
      /Saldo pendiente.*\$ 550\.000.*Prestado.*\$ 700\.000.*Intereses.*\$ 0.*Abonado.*\$ 150\.000/,
    );
  });

  it('CA-RF38-F10 el resumen se anuncia en frases con su cifra', async () => {
    await mostrar();

    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F10 con interés de tasa, ve los intereses junto a la condición', async () => {
    await mostrar(BANCOLOMBIA);

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 20\.000/);
    expect(screen.getByLabelText('Saldo pendiente, $ 1.020.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F10 con interés de valor fijo, ve el total del interés y los intereses que lleguen', async () => {
    await mostrar({ ...PAPA, tipoInteres: 'MONTO_FIJO', valorInteres: 50000, intereses: 48000, saldo: 598000 });

    expect(screen.getByText('Interés total: $ 50.000')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 48\.000/);
  });

  it('CA-RF38-F11 no calcula: muestra las cifras que llegan aunque no cuadren', async () => {
    await mostrar({ ...PAPA, prestado: 700000, intereses: 5, abonado: 150000, saldo: 123 });

    expect(screen.getByLabelText('Saldo pendiente, $ 123')).toBeOnTheScreen();
    expect(plano()).toMatch(/Prestado.*\$ 700\.000/);
    expect(plano()).toMatch(/Intereses.*\$ 5(?![\d.,])/);
    expect(plano()).toMatch(/Abonado.*\$ 150\.000/);
    expect(plano()).not.toContain('$ 550.005');
  });

  it('CA-RF38-F11 no muestra barra de progreso, porcentaje pagado, cuotas ni "E.A."', async () => {
    // Con un abono sin la palabra "cuota" en su nota
    await mostrar(PAPA, [ABONO_OCT]);

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(plano()).not.toMatch(/cuota|E\.A\.|%/i);
  });

  it('CA-RF38-F11 redondea las cifras al peso solo al mostrarlas, sin decimales ni "NaN"', async () => {
    await mostrar({ ...PAPA, intereses: 14999.985, saldo: 348332.985 });

    expect(screen.getByLabelText('Saldo pendiente, $ 348.333')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 15\.000/);
    expect(plano()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });

  it('CA-RF38-F12 un saldo a favor dice "Saldo a tu favor" con la cifra, sin "Saldo pendiente" ni signo "−"', async () => {
    await mostrar(ZOE);

    expect(screen.getByLabelText('Saldo a tu favor, $ 80.000')).toBeOnTheScreen();
    expect(screen.queryByText('Saldo pendiente')).toBeNull();
    expect(plano()).not.toMatch(/[−-]\s?\$|\$\s?[−-]/);
  });

  it('CA-RF38-F12 un saldo de −0,4 se ve como "Saldo pendiente" de "$ 0"', async () => {
    await mostrar(conSaldo(PAPA, -0.4));

    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(screen.queryByText('Saldo a tu favor')).toBeNull();
  });
});

describe('Detalle: una deuda pagada no ofrece abonar', () => {
  it('CA-RF38-F13 una deuda pagada dice "Pagada", "$ 0" y que no necesita más abonos, sin el botón', async () => {
    await mostrar(PAPA_PAGADA);

    expect(plano()).toMatch(/Sin interés.{0,5}Pagada/);
    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXTO_ABONO.yaPagada)).toBeOnTheScreen();
    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF38-F13 una deuda sin pagar ofrece el botón y no dice que ya está pagada', async () => {
    await mostrar(PAPA);

    expect(boton(BOTON_ABONAR)).toBeOnTheScreen();
    expect(screen.queryByText(TEXTO_ABONO.yaPagada)).toBeNull();
    expect(plano()).not.toMatch(/Pagada/);
  });

  it('CA-RF38-F13 con saldo 0,5 y sin saldar ve "$ 1" y el botón: decide el estado que llega, no el monto que se ve', async () => {
    await mostrar(conSaldo(PAPA, 0.5, false));

    expect(screen.getByLabelText('Saldo pendiente, $ 1')).toBeOnTheScreen();
    expect(boton(BOTON_ABONAR)).toBeOnTheScreen();
    expect(screen.queryByText(TEXTO_ABONO.yaPagada)).toBeNull();
  });

  it('CA-RF38-F13 con saldo 0,495 y saldada ve "$ 0", "Pagada" y no el botón', async () => {
    await mostrar(conSaldo(PAPA, 0.495, true));

    expect(screen.getByLabelText('Saldo pendiente, $ 0')).toBeOnTheScreen();
    expect(plano()).toMatch(/Pagada/);
    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF38-F13 el historial y los préstamos de la deuda pagada se ven como en las demás', async () => {
    await mostrar(PAPA_PAGADA);

    expect(screen.getByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: eliminarAbonoDe('$ 80.000', '1 de febrero de 2026') })).toBeOnTheScreen();
    expect(screen.getByText('Mercado')).toBeOnTheScreen();
    expect(screen.getByText(TEXTO_ABONO.prestados)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Eliminar el préstamo de $ 80.000, 10 de enero de 2026' })).toBeOnTheScreen();
  });
});

describe('Detalle: el historial de abonos', () => {
  it('CA-RF38-F14 muestra una fila por abono, con su descripción, su fecha en letras y su valor', async () => {
    await mostrar();

    expect(screen.getByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(screen.getByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(screen.getByText('15 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Abono a deuda')).toBeOnTheScreen();
    expect(screen.getByText('20 de octubre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 50.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F14 las filas siguen el orden del backend, sin reordenar', async () => {
    await mostrar(PAPA, [ABONO_OCT, ABONO_NOV]);

    const texto = plano();
    expect(texto.indexOf('20 de octubre de 2026')).toBeLessThan(texto.indexOf('15 de noviembre de 2026'));
  });

  it('CA-RF38-F14 cada fila se anuncia como una frase y tiene su botón de eliminar', async () => {
    await mostrar();

    expect(screen.getByLabelText('Cuota de noviembre, 15 de noviembre de 2026, $ 100.000')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: EN_NOVIEMBRE })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: EN_OCTUBRE })).toBeOnTheScreen();
  });

  it('CA-RF38-F14 un abono de hoy dice "Hoy" y uno de ayer dice "Ayer"', async () => {
    await mostrar(PAPA, [ABONO_HOY, ABONO_AYER]);

    expect(screen.getByText('Hoy')).toBeOnTheScreen();
    expect(screen.getByText('$ 20.000')).toBeOnTheScreen();
    expect(screen.getByText('Ayer')).toBeOnTheScreen();
    expect(screen.getByText('Para el mercado')).toBeOnTheScreen();
    expect(screen.getByText('$ 30.000')).toBeOnTheScreen();
  });

  it('CA-RF38-F14 el valor de cada abono se redondea al peso: 100000,5 se ve "$ 100.001"', async () => {
    await mostrar(PAPA, [abonoDe('abono-decimal', 100000.5, '2026-11-15')]);

    expect(screen.getByText('$ 100.001')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });

  it('CA-RF38-F14 tocar una fila no abre nada: los abonos no se editan', async () => {
    await mostrar();

    await fireEvent.press(screen.getByText('Cuota de noviembre'));

    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Pago de deuda')).toBeNull();
    expect(screen.queryByText(TEXTO_ABONO.tituloDialogo)).toBeNull();
    expect(abonar()).not.toHaveBeenCalled();
    expect(quitarAbono()).not.toHaveBeenCalled();
  });

  it('CA-RF38-F14 la lista de lo prestado sigue ahí, con sus montos y su botón de eliminar', async () => {
    await mostrar();

    expect(screen.getByText(TEXTO_ABONO.prestados)).toBeOnTheScreen();
    expect(screen.getByText('Para el arriendo')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026' }),
    ).toBeOnTheScreen();
    const texto = plano();
    expect(texto.indexOf(TEXTO_ABONO.historial)).toBeGreaterThanOrEqual(0);
    expect(texto.indexOf(TEXTO_ABONO.prestados)).toBeGreaterThanOrEqual(0);
  });

  it('CA-RF38-F15 sin abonos, el historial lo dice y no hay filas', async () => {
    await mostrar(JUAN, []);

    expect(screen.getByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(screen.getByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Eliminar el abono/ })).toBeNull();
    expect(plano()).toMatch(/Abonado.*\$ 0/);
  });

  it('CA-RF38-F15 con abonos no dice que no hay', async () => {
    await mostrar();

    expect(screen.queryByText(TEXTO_ABONO.sinAbonos)).toBeNull();
  });
});

describe('Detalle: consultas que se solapan', () => {
  /** Elimina un abono desde su diálogo; las consultas de después quedan en manos de la prueba. */
  async function eliminarAbonoEnPantalla(nombre: string) {
    await fireEvent.press(screen.getByRole('button', { name: nombre }));
    await screen.findByText(TEXTO_ABONO.tituloDialogo);
    await fireEvent.press(laHoja().getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(screen.queryByText(TEXTO_ABONO.tituloDialogo)).toBeNull());
  }

  async function conDosEliminacionesEnVuelo() {
    await mostrar(PAPA, [ABONO_NOV, ABONO_OCT]);
    quitarAbono().mockResolvedValue(undefined);
    const segunda = { deudas: pendiente<DeudaConPrestamos[]>(), abonos: pendiente<Abono[]>() };
    const tercera = { deudas: pendiente<DeudaConPrestamos[]>(), abonos: pendiente<Abono[]>() };
    listar().mockReturnValueOnce(segunda.deudas.promesa);
    abonos().mockReturnValueOnce(segunda.abonos.promesa);
    await eliminarAbonoEnPantalla(EN_NOVIEMBRE);
    listar().mockReturnValueOnce(tercera.deudas.promesa);
    abonos().mockReturnValueOnce(tercera.abonos.promesa);
    await eliminarAbonoEnPantalla(EN_OCTUBRE);
    expect(listar()).toHaveBeenCalledTimes(3);
    expect(abonos()).toHaveBeenCalledTimes(3);
    return { segunda, tercera };
  }

  const SIN_ABONOS = { ...PAPA, abonado: 0, saldo: 700000 };
  const SOLO_OCTUBRE = { ...PAPA, abonado: 50000, saldo: 650000 };

  it('CA-RF38-F17 si la respuesta de la primera consulta llega después, no pisa lo que respondió la última', async () => {
    const { segunda, tercera } = await conDosEliminacionesEnVuelo();

    await act(async () => {
      tercera.deudas.resolver([SIN_ABONOS]);
      tercera.abonos.resolver([]);
    });
    await act(async () => {
      segunda.deudas.resolver([SOLO_OCTUBRE]);
      segunda.abonos.resolver([ABONO_OCT]);
    });

    expect(await screen.findByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: EN_OCTUBRE })).toBeNull();
  });

  it('CA-RF38-F17 si la consulta tardía es la que falla, la pantalla no cambia por un aviso', async () => {
    const { segunda, tercera } = await conDosEliminacionesEnVuelo();

    await act(async () => {
      tercera.deudas.resolver([SIN_ABONOS]);
      tercera.abonos.resolver([]);
    });
    await act(async () => {
      segunda.deudas.rechazar(new NetworkError());
      segunda.abonos.rechazar(new NetworkError());
    });

    expect(await screen.findByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(RED)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF38-F17 con las respuestas en orden, también queda lo de la última', async () => {
    const { segunda, tercera } = await conDosEliminacionesEnVuelo();

    await act(async () => {
      segunda.deudas.resolver([SOLO_OCTUBRE]);
      segunda.abonos.resolver([ABONO_OCT]);
    });
    await act(async () => {
      tercera.deudas.resolver([SIN_ABONOS]);
      tercera.abonos.resolver([]);
    });

    expect(await screen.findByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 700.000')).toBeOnTheScreen();
  });
});

describe('Detalle: los intereses de la deuda (RF-36)', () => {
  it('CA-RF36-F05 con interés de tasa dice la condición y, en el resumen, los intereses generados', async () => {
    await mostrar(BANCOLOMBIA);

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 20\.000/);
  });

  it('CA-RF36-F05 con interés de valor fijo dice "Interés total: $ 50.000" y, aparte, los intereses que llegan', async () => {
    // `intereses` distinto de `valorInteres`, para que la condición no pueda dar por buenos los intereses
    await mostrar({ ...JUAN, tipoInteres: 'MONTO_FIJO', valorInteres: 50000, intereses: 48000, saldo: 348000 });

    expect(screen.getByText('Interés total: $ 50.000')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 48\.000/);
  });

  it('CA-RF36-F05 sin interés dice "Sin interés" e "Intereses $ 0"', async () => {
    await mostrar(JUAN);

    expect(screen.getByText('Sin interés')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 0(?![\d.,])/);
  });

  it('CA-RF36-F05 la app no calcula meses ni porcentajes: con tasa del 2 % e intereses de 7 ve "$ 7"', async () => {
    await mostrar({ ...BANCOLOMBIA, intereses: 7, saldo: 1000007 });

    expect(screen.getByText('Interés: 2 % al mes')).toBeOnTheScreen();
    expect(plano()).toMatch(/Intereses.*\$ 7(?![\d.,])/);
    expect(plano()).not.toContain('$ 20.000');
  });
});

describe('Detalle: mirarlo no cambia nada', () => {
  it('CA-RF38-F08 solo por mirar el detalle no se registra ni se elimina ningún abono, y no se vuelve a pedir nada', async () => {
    await mostrar();
    await act(async () => {});

    expect(abonar()).not.toHaveBeenCalled();
    expect(quitarAbono()).not.toHaveBeenCalled();
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(listar()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF38-F14 el historial de una deuda no trae los abonos de otra', async () => {
    await mostrar(PAPA_PAGADA);

    expect(screen.queryByText('Cuota de noviembre')).toBeNull();
    expect(
      screen.getByRole('button', { name: eliminarAbonoDe('$ 80.000', '1 de febrero de 2026') }),
    ).toBeOnTheScreen();
  });
});
