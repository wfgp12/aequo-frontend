import { ApiError, NetworkError } from '@/lib/api/client';
import type { Abono, AbonoRegistrado, DeudaConPrestamos } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CODIGOS_Y_TECNICISMOS, conCodigo } from './ayudas/errores';
import {
  abonar,
  abonoDe,
  abonoEnviado,
  abonoRegistrado,
  abonos,
  abrirHojaDeAbono,
  BANCOLOMBIA,
  botonGuardarAbono,
  campoMonto,
  claveDeAbono,
  clavesDeAbono,
  dejarHoy,
  eliminar,
  escribirMonto,
  escribirNotaAbono,
  esperarHojaCerrada,
  fijarHoy,
  guardarYVerConfirmacion,
  hojaAbierta,
  hojaConMonto,
  JUAN,
  listar,
  PAPA,
  PAPA_PAGADA,
  plano,
  quitarAbono,
  registrar,
  servirAbonos,
  TEXTO,
  TEXTO_ABONO,
  volverDeLaHojaDeAbono,
  ABONO_NOV,
  ABONO_OCT,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter } from './ayudas/router-simulado';
import { boton, laHoja, pendiente, RED, UUID } from './ayudas/tarjetas';

// Registrar un abono: lo que se ve al guardar, los errores, la clave de idempotencia y la sesión vencida
// (criterios/06-abonos.md, CA-RF37-F14 a F19). El backend se simula en el borde del adaptador (lib/api/deudas). Hoy es
// el 28 de noviembre de 2026.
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
const hayAlerta = () => screen.queryByRole('alert') !== null;
const hayTexto = (texto: string | RegExp) => screen.queryByText(texto) !== null;
const tocar = (nombre: string) => fireEvent.press(boton(nombre));
const volverDeLaConfirmacion = () => laHoja().getByRole('button', { name: 'Volver' });

/** Papá después de un abono de $ 100.000, con lo que responde el backend al volver a pedirlo. */
const PAPA_DESPUES: DeudaConPrestamos = { ...PAPA, abonado: 250000, saldo: 450000 };
const ABONO_NUEVO = abonoDe('abono-nuevo', 40000, '2026-11-20', 'Compra del mercado');
const ELIMINAR_EL_NUEVO = 'Eliminar el abono de $ 40.000, 20 de noviembre de 2026';

/** Lo que responderán las consultas del detalle de ahí en adelante. */
function despuesDelAbono(deuda: DeudaConPrestamos = PAPA_DESPUES, susAbonos: Abono[] = [ABONO_NUEVO, ABONO_NOV, ABONO_OCT]) {
  listar().mockResolvedValue(TODAS.map((d) => (d.id === deuda.id ? deuda : d)));
  abonos().mockResolvedValue(susAbonos);
}

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  listar().mockReset().mockResolvedValue(TODAS);
  servirAbonos();
  abonar().mockReset().mockResolvedValue(abonoRegistrado());
  quitarAbono().mockReset();
  registrar().mockReset();
  eliminar().mockReset();
});
afterEach(() => dejarHoy());

describe('Registrar un abono: la confirmación', () => {
  it('CA-RF37-F14 al guardar ve "¡Listo!", el abono, lo que todavía debe y "Listo", sin el formulario', async () => {
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();

    expect(screen.getByText('Registramos tu abono de $ 100.000 a Papá.')).toBeOnTheScreen();
    expect(screen.getByText('Todavía le debes $ 450.000.')).toBeOnTheScreen();
    expect(boton('Listo')).toBeOnTheScreen();
    expect(screen.queryByText('Guardar abono')).toBeNull();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(screen.queryByLabelText('Nota')).toBeNull();
  });

  it('CA-RF37-F14 el monto de la confirmación sale de la respuesta del guardado, no de lo escrito', async () => {
    abonar().mockResolvedValue(abonoRegistrado(120000));
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();

    expect(screen.getByText('Registramos tu abono de $ 120.000 a Papá.')).toBeOnTheScreen();
    expect(screen.queryByText(/\$ 100\.000 a Papá/)).toBeNull();
  });

  it('CA-RF37-F14 lo que debe es el saldo que llega, redondeado al peso solo al mostrarlo', async () => {
    abonar().mockResolvedValue(abonoRegistrado(100000, { saldo: 450000.4 }));
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();

    expect(screen.getByText('Todavía le debes $ 450.000.')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/\$ [\d.]*,/);
  });

  it('CA-RF37-F14 no calcula: con un saldo que no cuadra a propósito, ve ese valor', async () => {
    abonar().mockResolvedValue(abonoRegistrado(100000, { saldo: 123 }));
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();

    expect(screen.getByText('Todavía le debes $ 123.')).toBeOnTheScreen();
    expect(plano()).not.toContain('$ 450.000');
  });

  it('CA-RF37-F14 mientras se ve la confirmación no se llama otra vez a registrarAbono ni se vuelve a pedir nada', async () => {
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();
    await act(async () => {});

    expect(abonar()).toHaveBeenCalledTimes(1);
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(quitarAbono()).not.toHaveBeenCalled();
  });

  it.each([
    ['0', 0],
    ['0,495', 0.495],
  ])('CA-RF37-F15 si el abono salda la deuda (saldo %s), dice que ya no debe nada y no "Todavía le debes"', async (_caso, saldo) => {
    abonar().mockResolvedValue(abonoRegistrado(550000, { saldada: true, saldo, abonado: 700000 }));
    await hojaConMonto('550000');

    await guardarYVerConfirmacion();

    expect(screen.getByText('Registramos tu abono de $ 550.000 a Papá.')).toBeOnTheScreen();
    expect(screen.getByText('Ya no le debes nada a Papá.')).toBeOnTheScreen();
    expect(hayTexto(/Todavía le debes/)).toBe(false);
  });
});

describe('Registrar un abono: al cerrar la confirmación', () => {
  it('CA-RF37-F16 "Listo" cierra la hoja y vuelve a pedir la deuda y sus abonos, una vez cada una', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();

    await tocar('Listo');

    await esperarHojaCerrada();
    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(2));
    expect(abonos()).toHaveBeenLastCalledWith('deuda-papa');
    await act(async () => {});
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
    expect(abonar()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F16 "Volver" de la confirmación hace lo mismo que "Listo"', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();

    await fireEvent.press(volverDeLaConfirmacion());

    await esperarHojaCerrada();
    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(2));
    expect(abonar()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F16 cuando llegan las respuestas, el detalle muestra el saldo, lo abonado y el historial nuevos', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();
    despuesDelAbono();

    await tocar('Listo');

    expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
    expect(plano()).toMatch(/Abonado.*\$ 250\.000/);
    expect(screen.getByRole('button', { name: ELIMINAR_EL_NUEVO })).toBeOnTheScreen();
    expect(screen.getByText('Compra del mercado')).toBeOnTheScreen();
  });

  it('CA-RF37-F16 mientras llegan las respuestas se siguen viendo las cifras que ya estaban, sin indicador', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();
    const deudas = pendiente<DeudaConPrestamos[]>();
    const susAbonos = pendiente<Abono[]>();
    listar().mockReturnValueOnce(deudas.promesa);
    abonos().mockReturnValueOnce(susAbonos.promesa);

    await tocar('Listo');

    await esperarHojaCerrada();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXTO.cargandoDetalle)).toBeNull();

    await act(async () => {
      deudas.resolver([PAPA_DESPUES]);
      susAbonos.resolver([ABONO_NUEVO, ABONO_NOV, ABONO_OCT]);
    });

    expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F16 si la deuda quedó pagada, ve "Pagada" y que no necesita más abonos, y ya no el botón', async () => {
    abonar().mockResolvedValue(abonoRegistrado(550000, { saldada: true, saldo: 0, abonado: 700000 }));
    await hojaConMonto('550000');
    await guardarYVerConfirmacion();
    despuesDelAbono({ ...PAPA, abonado: 700000, saldo: 0, saldada: true });

    await tocar('Listo');

    expect(await screen.findByText(TEXTO_ABONO.yaPagada)).toBeOnTheScreen();
    expect(plano()).toMatch(/Pagada/);
    expect(hayBotonAbonar()).toBe(false);
  });

  it.each([
    ['la deuda falla sin conexión', () => listar().mockRejectedValueOnce(new NetworkError()), RED],
    ['los abonos fallan con un 500', () => abonos().mockRejectedValueOnce(new ApiError(500, 'x')), TEXTO.errorCarga],
  ])('CA-RF37-F16 si %s, ve el aviso con "Reintentar", sin cifras a medias; "Reintentar" no vuelve a abonar', async (_caso, fallar, mensaje) => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();
    fallar();

    await tocar('Listo');

    expect(await screen.findByText(mensaje)).toBeOnTheScreen();
    await esperarHojaCerrada();
    expect(plano()).not.toMatch(/Saldo pendiente|HISTORIAL|LO QUE TE HAN PRESTADO/);
    expect(hayBotonAbonar()).toBe(false);

    despuesDelAbono();
    await fireEvent.press(boton('Reintentar'));

    expect(await screen.findByLabelText('Saldo pendiente, $ 450.000')).toBeOnTheScreen();
    expect(listar()).toHaveBeenCalledTimes(3);
    expect(abonos()).toHaveBeenCalledTimes(3);
    expect(abonar()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F16 si esas consultas dan un 401, no muestra un aviso propio', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();
    listar().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await tocar('Listo');
    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(hayAlerta()).toBe(false);
    expect(hayTexto('Reintentar')).toBe(false);
    expect(hayTexto(TEXTO.errorCarga)).toBe(false);
  });
});

describe('Registrar un abono: errores al guardar', () => {
  const fallo = (status: number, code: string) =>
    conCodigo(status, code, 'mensaje del servidor', 'acción del servidor');

  async function fallar(error: Error, monto = '100000') {
    abonar().mockRejectedValueOnce(error);
    await hojaConMonto(monto);
    await fireEvent.press(botonGuardarAbono());
    return screen.findByRole('alert');
  }

  it.each([
    ['sin conexión', new NetworkError(), RED],
    ['409 IDEMPOTENCIA_EN_PROCESO', fallo(409, 'IDEMPOTENCIA_EN_PROCESO'), TEXTO_ABONO.enProceso],
    ['409 ABONO_EXCEDE_SALDO', fallo(409, 'ABONO_EXCEDE_SALDO'), TEXTO_ABONO.excede],
    ['409 DEUDA_SALDADA', fallo(409, 'DEUDA_SALDADA'), TEXTO_ABONO.yaPagada],
    ['404 DEUDA_NO_ENCONTRADA', fallo(404, 'DEUDA_NO_ENCONTRADA'), TEXTO.yaNoExiste],
    ['400 VALIDACION', fallo(400, 'VALIDACION'), TEXTO_ABONO.errorGuardar],
    ['422 IDEMPOTENCIA_CLAVE_REUTILIZADA', fallo(422, 'IDEMPOTENCIA_CLAVE_REUTILIZADA'), TEXTO_ABONO.errorGuardar],
    ['500 ERROR_INTERNO', fallo(500, 'ERROR_INTERNO'), TEXTO_ABONO.errorGuardar],
    ['500 sin code', new ApiError(500, 'Internal server error'), TEXTO_ABONO.errorGuardar],
  ])('CA-RF37-F17 %s: avisa como alerta dentro de la hoja, con lo escrito intacto y "Guardar abono" disponible', async (_caso, error, mensaje) => {
    const alerta = await fallar(error);

    expect(alerta).toHaveTextContent(mensaje);
    expect(hojaAbierta()).toBe(true);
    expect(campoMonto()).toHaveDisplayValue('$ 100.000');
    expect(botonGuardarAbono()).toBeEnabled();
    expect(plano()).not.toContain('mensaje del servidor');
    expect(plano()).not.toContain('acción del servidor');
    // El error de red no trae un mensaje del backend; los demás sí y no deben verse
    if (error instanceof ApiError) expect(plano()).not.toContain(error.message);
  });

  it('CA-RF37-F17 nunca muestra los textos del backend ni palabras técnicas', async () => {
    const alerta = await fallar(
      conCodigo(
        409,
        'ABONO_EXCEDE_SALDO',
        'El abono supera el saldo de la deuda',
        'Abona como máximo el saldo pendiente',
      ),
    );

    expect(alerta).toHaveTextContent(TEXTO_ABONO.excede);
    expect(plano()).not.toMatch(/supera el saldo|como máximo|saldada/);
    expect(plano()).not.toMatch(CODIGOS_Y_TECNICISMOS);
  });

  it('CA-RF37-F17 ante un 401 la hoja no muestra un aviso propio', async () => {
    abonar().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await hojaConMonto('100000');

    await fireEvent.press(botonGuardarAbono());
    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hayAlerta()).toBe(false);
    for (const texto of [RED, TEXTO_ABONO.errorGuardar, TEXTO_ABONO.enProceso, TEXTO_ABONO.excede, TEXTO.yaNoExiste]) {
      expect(hayTexto(texto)).toBe(false);
    }
  });
});

describe('Registrar un abono: si la deuda ya está pagada o ya no existe', () => {
  /** El guardado falla, el usuario ve el aviso y toca "Volver". */
  async function fallarYVolver(error: Error, alCambiar: () => void = () => {}) {
    abonar().mockRejectedValueOnce(error);
    await hojaConMonto('100000');
    alCambiar();
    await fireEvent.press(botonGuardarAbono());
    await screen.findByRole('alert');
    await fireEvent.press(volverDeLaHojaDeAbono());
    await esperarHojaCerrada();
  }

  const saldada = { ...PAPA, abonado: 700000, saldo: 0, saldada: true };

  it('CA-RF37-F18 con DEUDA_SALDADA, "Volver" cierra la hoja, vuelve a pedir la deuda y sus abonos y, si ya viene pagada, la muestra así', async () => {
    await fallarYVolver(conCodigo(409, 'DEUDA_SALDADA'), () => despuesDelAbono(saldada, [ABONO_NOV, ABONO_OCT]));

    expect(await screen.findByText(TEXTO_ABONO.yaPagada)).toBeOnTheScreen();
    expect(plano()).toMatch(/Pagada/);
    expect(hayBotonAbonar()).toBe(false);
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 con DEUDA_SALDADA, si la nueva respuesta todavía no la trae pagada, muestra lo que llega', async () => {
    await fallarYVolver(conCodigo(409, 'DEUDA_SALDADA'));

    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: BOTON_ABONAR })).toBeOnTheScreen();
    expect(plano()).not.toMatch(/Pagada/);
    expect(hayTexto(TEXTO_ABONO.yaPagada)).toBe(false);
    expect(abonos()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 con DEUDA_NO_ENCONTRADA, "Volver" cierra la hoja y el detalle dice que el préstamo ya no existe', async () => {
    await fallarYVolver(conCodigo(404, 'DEUDA_NO_ENCONTRADA'), () =>
      listar().mockResolvedValue([BANCOLOMBIA]),
    );

    expect(await screen.findByText(TEXTO.yaNoExiste)).toBeOnTheScreen();
    expect(hayTexto('Reintentar')).toBe(false);
    expect(hayBotonAbonar()).toBe(false);
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF37-F18 si esa nueva consulta falla, ve el aviso con "Reintentar"', async () => {
    await fallarYVolver(conCodigo(409, 'DEUDA_SALDADA'), () =>
      listar().mockRejectedValueOnce(new NetworkError()),
    );

    expect(await screen.findByText(RED)).toBeOnTheScreen();
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(hayBotonAbonar()).toBe(false);
  });

  it.each([
    ['ABONO_EXCEDE_SALDO', conCodigo(409, 'ABONO_EXCEDE_SALDO')],
    ['IDEMPOTENCIA_EN_PROCESO', conCodigo(409, 'IDEMPOTENCIA_EN_PROCESO')],
    ['un 500', new ApiError(500, 'x')],
    ['sin conexión', new NetworkError()],
  ])('CA-RF37-F18 con %s, cerrar la hoja no vuelve a pedir nada', async (_caso, error) => {
    await fallarYVolver(error);
    await act(async () => {});

    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
  });
});

describe('Registrar un abono: reintentar no lo duplica', () => {
  async function conUnPrimerFallo(error: Error = new NetworkError()) {
    abonar().mockRejectedValueOnce(error);
    await hojaConMonto('100000');
    await fireEvent.press(botonGuardarAbono());
    await screen.findByRole('alert');
  }

  async function otraClave() {
    await fireEvent.press(botonGuardarAbono());
    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(2));
    expect(claveDeAbono(1)).toMatch(UUID);
    expect(claveDeAbono(1)).not.toBe(claveDeAbono(0));
  }

  it.each([
    ['sin conexión', new NetworkError()],
    ['un 500', conCodigo(500, 'ERROR_INTERNO')],
    ['IDEMPOTENCIA_EN_PROCESO', conCodigo(409, 'IDEMPOTENCIA_EN_PROCESO')],
  ])('CA-RF37-F19 tras %s, volver a guardar sin cambiar nada lleva la misma clave y el mismo cuerpo, y el aviso desaparece', async (_caso, error) => {
    await conUnPrimerFallo(error);

    await fireEvent.press(botonGuardarAbono());

    await screen.findByText('¡Listo!');
    expect(abonar()).toHaveBeenCalledTimes(2);
    expect(claveDeAbono(0)).toMatch(UUID);
    expect(claveDeAbono(1)).toBe(claveDeAbono(0));
    expect(abonoEnviado(1)).toEqual(abonoEnviado(0));
    expect(hayAlerta()).toBe(false);
  });

  it.each([
    ['el monto', () => escribirMonto('120000'), { monto: 120000 }],
    ['la fecha', () => tocar('Ayer'), { fecha: '2026-11-27' }],
    ['la nota', () => escribirNotaAbono('Cuota'), { descripcion: 'Cuota' }],
  ])('CA-RF37-F19 tras un fallo, cambiar %s es una acción nueva: otra clave y el cuerpo nuevo', async (_campo, cambiar, cambio) => {
    await conUnPrimerFallo();

    await cambiar();
    await otraClave();

    expect(abonoEnviado(1)).toEqual({ ...abonoEnviado(0), ...cambio });
  });

  it('CA-RF37-F19 si la clave ya se usó (IDEMPOTENCIA_CLAVE_REUTILIZADA), el siguiente intento lleva una nueva', async () => {
    await conUnPrimerFallo(conCodigo(422, 'IDEMPOTENCIA_CLAVE_REUTILIZADA'));

    await otraClave();

    expect(abonoEnviado(1)).toEqual(abonoEnviado(0));
  });

  it.each([
    ['409 ABONO_EXCEDE_SALDO', conCodigo(409, 'ABONO_EXCEDE_SALDO')],
    ['409 DEUDA_SALDADA', conCodigo(409, 'DEUDA_SALDADA')],
    ['400 VALIDACION', conCodigo(400, 'VALIDACION')],
    ['400 sin code', new ApiError(400, 'Bad Request')],
  ])('CA-RF37-F26 tras un %s, volver a guardar sin cambiar nada lleva una clave nueva y el mismo cuerpo', async (_caso, error) => {
    await conUnPrimerFallo(error);

    await otraClave();

    expect(abonoEnviado(1)).toEqual(abonoEnviado(0));
  });

  it.each([
    ['409 ABONO_EXCEDE_SALDO', conCodigo(409, 'ABONO_EXCEDE_SALDO')],
    ['409 DEUDA_SALDADA', conCodigo(409, 'DEUDA_SALDADA')],
    ['400 VALIDACION', conCodigo(400, 'VALIDACION')],
  ])('CA-RF37-F26 tras un %s, cambiar el monto también lleva una clave nueva y el cuerpo nuevo', async (_caso, error) => {
    await conUnPrimerFallo(error);

    await escribirMonto('50000');
    await otraClave();

    expect(abonoEnviado(1)).toEqual({ ...abonoEnviado(0), monto: 50000 });
  });

  it('CA-RF37-F26 la clave se conserva solo si no hubo respuesta definitiva: tras un 500 sigue siendo la misma', async () => {
    await conUnPrimerFallo(conCodigo(500, 'ERROR_INTERNO'));

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(2));
    expect(claveDeAbono(1)).toBe(claveDeAbono(0));
  });

  it('CA-RF37-F19 un abono nuevo después de guardar lleva otra clave, aunque los datos sean idénticos', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();
    await tocar('Listo');
    await esperarHojaCerrada();

    await abrirHojaDeAbono();
    await escribirMonto('100000');
    await guardarYVerConfirmacion();

    expect(abonar()).toHaveBeenCalledTimes(2);
    expect(claveDeAbono(1)).toMatch(UUID);
    expect(claveDeAbono(1)).not.toBe(claveDeAbono(0));
    expect(abonoEnviado(1)).toEqual(abonoEnviado(0));
  });

  it('CA-RF37-F19 cerrar la hoja tras un fallo y abrirla de nuevo con los mismos datos lleva otra clave', async () => {
    await conUnPrimerFallo(conCodigo(500, 'ERROR_INTERNO'));
    await fireEvent.press(volverDeLaHojaDeAbono());
    await esperarHojaCerrada();

    await abrirHojaDeAbono();
    await escribirMonto('100000');
    await otraClave();

    expect(abonoEnviado(1)).toEqual(abonoEnviado(0));
    expect(clavesDeAbono()).toHaveLength(2);
  });
});
