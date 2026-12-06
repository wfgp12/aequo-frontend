import { ApiError } from '@/lib/api/client';
import type { AbonoRegistrado, DeudaConPrestamos } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  abonar,
  abonoEnviado,
  abonoRegistrado,
  abonos,
  abrirHojaDeAbono,
  BANCOLOMBIA,
  botonGuardarAbono,
  campoMonto,
  campoNotaAbono,
  clavesDeAbono,
  dejarHoy,
  eliminar,
  escribirMonto,
  escribirNotaAbono,
  esperarHojaCerrada,
  fijarHoy,
  hojaAbierta,
  hojaConMonto,
  JUAN,
  listar,
  montarDetalle,
  mostrarDetalleCompleto,
  PAPA,
  PAPA_PAGADA,
  quitarAbono,
  registrar,
  servirAbonos,
  TEXTO,
  TEXTO_ABONO,
  volverDeLaHojaDeAbono,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter } from './ayudas/router-simulado';
import { boton, gestoAtras, laHoja, pendiente, UUID, VER_TODO } from './ayudas/tarjetas';

// Registrar un abono desde el detalle: el botón, la hoja "Pago de deuda", la validación y lo que se envía al guardar
// (criterios/06-abonos.md, CA-RF37-F05 a F13). El backend se simula en el borde del adaptador (lib/api/deudas). Hoy es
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
const tocar = (nombre: string) => fireEvent.press(boton(nombre));
const HOY_EN_LETRAS = 'sábado, 28 de noviembre de 2026';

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

describe('Registrar un abono: el botón y la hoja', () => {
  it('CA-RF37-F05 "Registrar abono" abre la hoja "Pago de deuda" con el saldo, el monto vacío, hoy, la nota vacía y "Guardar abono"', async () => {
    await mostrarDetalleCompleto(PAPA);

    await abrirHojaDeAbono();

    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(screen.getByText('Papá · Saldo $ 550.000')).toBeOnTheScreen();
    expect(screen.getByText('Monto del abono')).toBeOnTheScreen();
    expect(campoMonto()).toHaveDisplayValue('');
    expect(screen.getByPlaceholderText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText('Fecha')).toBeOnTheScreen();
    expect(boton('Hoy')).toBeSelected();
    expect(screen.getByText(HOY_EN_LETRAS)).toBeOnTheScreen();
    expect(screen.getByText('Nota (opcional)')).toBeOnTheScreen();
    expect(campoNotaAbono()).toHaveDisplayValue('');
    expect(boton('Guardar abono')).toBeOnTheScreen();
  });

  it('CA-RF37-F05 abrir la hoja no llama a ningún adaptador y el detalle de atrás queda como estaba', async () => {
    await mostrarDetalleCompleto(PAPA);

    await abrirHojaDeAbono();

    expect(abonar()).not.toHaveBeenCalled();
    expect(quitarAbono()).not.toHaveBeenCalled();
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(screen.getByText(TEXTO_ABONO.historial, VER_TODO)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000', VER_TODO)).toBeOnTheScreen();
  });

  it('CA-RF37-F05 el botón no está mientras el detalle carga', async () => {
    listar().mockReturnValue(pendiente<DeudaConPrestamos[]>().promesa);

    await montarDetalle(PAPA);

    expect(screen.getByLabelText(TEXTO.cargandoDetalle)).toBeOnTheScreen();
    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si el detalle falló', async () => {
    listar().mockRejectedValue(new ApiError(500, 'x'));

    await montarDetalle(PAPA);
    await screen.findByText(TEXTO.errorCarga);

    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si la deuda ya no existe', async () => {
    listar().mockResolvedValue([BANCOLOMBIA]);

    await montarDetalle(PAPA);
    await screen.findByText(TEXTO.yaNoExiste);

    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si la deuda ya está pagada', async () => {
    await mostrarDetalleCompleto(PAPA_PAGADA);

    expect(hayBotonAbonar()).toBe(false);
  });

  it('CA-RF37-F06 "Volver" cierra la hoja sin guardar y deja el detalle como estaba', async () => {
    await hojaConMonto('100000');
    await escribirNotaAbono('Cuota de noviembre');

    await fireEvent.press(volverDeLaHojaDeAbono());

    await esperarHojaCerrada();
    expect(abonar()).not.toHaveBeenCalled();
    expect(quitarAbono()).not.toHaveBeenCalled();
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(screen.getByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F06 al volver a abrir la hoja, el formulario está limpio', async () => {
    await hojaConMonto('100000');
    await escribirNotaAbono('Cuota de noviembre');
    await tocar('Ayer');
    await fireEvent.press(volverDeLaHojaDeAbono());
    await esperarHojaCerrada();

    await abrirHojaDeAbono();

    expect(campoMonto()).toHaveDisplayValue('');
    expect(campoNotaAbono()).toHaveDisplayValue('');
    expect(boton('Hoy')).toBeSelected();
    expect(boton('Ayer')).not.toBeSelected();
    expect(screen.getByText(HOY_EN_LETRAS)).toBeOnTheScreen();
    expect(hayAlerta()).toBe(false);
  });
});

describe('Registrar un abono: los campos', () => {
  it('CA-RF37-F07 el monto se escribe en pesos con puntos de miles y se anuncia como "Monto en pesos"', async () => {
    await hojaConMonto('');

    await escribirMonto('100000');

    expect(campoMonto()).toHaveDisplayValue('$ 100.000');
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
  });

  it('CA-RF37-F07 el campo solo admite dígitos, sin ceros a la izquierda y hasta 12 dígitos', async () => {
    await hojaConMonto('');

    await escribirMonto('abc');
    expect(campoMonto()).toHaveDisplayValue('');

    await escribirMonto('-3a4b5');
    expect(campoMonto()).toHaveDisplayValue('$ 345');

    await escribirMonto('12,5');
    expect(campoMonto()).toHaveDisplayValue('$ 125');

    await escribirMonto('0012');
    expect(campoMonto()).toHaveDisplayValue('$ 12');

    await escribirMonto('1234567890123');
    expect(campoMonto()).toHaveDisplayValue('$ 123.456.789.012');
  });

  it('CA-RF37-F08 "Ayer" queda elegida y la fecha en letras pasa a ser la de ayer', async () => {
    await hojaConMonto('');

    await tocar('Ayer');

    expect(boton('Ayer')).toBeSelected();
    expect(boton('Hoy')).not.toBeSelected();
    expect(screen.getByText('viernes, 27 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText(HOY_EN_LETRAS)).toBeNull();
  });

  it('CA-RF37-F08 "Otra fecha" muestra el calendario y al tocar un día la fecha en letras pasa a ser esa; "Hoy" vuelve a la de hoy', async () => {
    await hojaConMonto('');

    await tocar('Otra fecha');
    expect(boton('Otra fecha')).toBeSelected();
    expect(laHoja().getByLabelText('Mes siguiente')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('domingo, 15 de noviembre de 2026'));

    expect(screen.getByText('domingo, 15 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText(HOY_EN_LETRAS)).toBeNull();

    await tocar('Hoy');

    expect(boton('Hoy')).toBeSelected();
    expect(screen.getByText(HOY_EN_LETRAS)).toBeOnTheScreen();
    expect(screen.queryByText('domingo, 15 de noviembre de 2026')).toBeNull();
  });

  it('CA-RF37-F08 el calendario no restringe días pasados ni futuros', async () => {
    await hojaConMonto('');
    await tocar('Otra fecha');

    const dia = (etiqueta: string) => screen.getByLabelText(etiqueta);
    expect(dia('domingo, 1 de noviembre de 2026')).toBeEnabled();
    expect(dia('lunes, 30 de noviembre de 2026')).toBeEnabled();
    await fireEvent.press(dia('lunes, 30 de noviembre de 2026'));
    expect(screen.getByText('lunes, 30 de noviembre de 2026')).toBeOnTheScreen();

    await fireEvent.press(laHoja().getByLabelText('Mes siguiente'));
    await fireEvent.press(screen.getByLabelText('martes, 15 de diciembre de 2026'));
    expect(screen.getByText('martes, 15 de diciembre de 2026')).toBeOnTheScreen();
  });

  it('CA-RF37-F09 la nota es opcional y solo conserva los primeros 200 caracteres', async () => {
    await hojaConMonto('');

    await escribirNotaAbono('a'.repeat(150) + 'b'.repeat(100));

    expect(campoNotaAbono()).toHaveDisplayValue('a'.repeat(150) + 'b'.repeat(50));
  });
});

describe('Registrar un abono: validación antes de llamar al backend', () => {
  it.each([
    ['vacío', ''],
    ['en cero', '0'],
  ])('CA-RF37-F10 con el monto %s avisa "Escribe un valor mayor que cero." como alerta y no envía nada', async (_caso, monto) => {
    await hojaConMonto('');
    await escribirMonto(monto);

    await fireEvent.press(botonGuardarAbono());

    expect(await screen.findByText(TEXTO_ABONO.valorVacio)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXTO_ABONO.valorVacio);
    expect(abonar()).not.toHaveBeenCalled();
    expect(hojaAbierta()).toBe(true);
  });

  it.each([
    ['el monto', () => escribirMonto('5000')],
    ['la fecha', () => tocar('Ayer')],
    ['la nota', () => escribirNotaAbono('Cuota')],
  ])('CA-RF37-F10 el aviso desaparece al cambiar %s', async (_campo, cambiar) => {
    await hojaConMonto('');
    await fireEvent.press(botonGuardarAbono());
    await screen.findByText(TEXTO_ABONO.valorVacio);

    await cambiar();

    expect(screen.queryByText(TEXTO_ABONO.valorVacio)).toBeNull();
    expect(hayAlerta()).toBe(false);
  });

  it('CA-RF37-F10 la app no compara el monto con el saldo: un abono mayor al saldo lo decide el backend', async () => {
    await hojaConMonto('900000');

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(abonoEnviado().monto).toBe(900000);
  });
});

describe('Registrar un abono: guardar', () => {
  it('CA-RF37-F11 "Guardar abono" envía el abono una sola vez, con una clave UUID y solo el monto y la fecha', async () => {
    await hojaConMonto('100000');

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(abonar()).toHaveBeenCalledWith(
      'deuda-papa',
      { monto: 100000, fecha: '2026-11-28' },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF37-F11 el monto es un número y el cuerpo no lleva descripcion, metodoPago, tipo, categoriaId ni deudaId', async () => {
    await hojaConMonto('100000');

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    const datos = abonoEnviado();
    expect(typeof datos.monto).toBe('number');
    expect(Object.keys(datos).sort()).toEqual(['fecha', 'monto']);
  });

  it('CA-RF37-F11 se guarda en la deuda que se está mirando, no en otra de la misma persona', async () => {
    await hojaConMonto('10000', JUAN);

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(abonar().mock.calls[0][0]).toBe('deuda-juan');
  });

  it('CA-RF37-F12 con "Ayer" y una nota con espacios se envía lo elegido, con la nota sin los espacios de los extremos', async () => {
    await hojaConMonto('100000');
    await tocar('Ayer');
    await escribirNotaAbono('  Cuota de noviembre  ');

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(abonar()).toHaveBeenCalledWith(
      'deuda-papa',
      { monto: 100000, fecha: '2026-11-27', descripcion: 'Cuota de noviembre' },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF37-F12 con otra fecha elegida en el calendario (el 15 de noviembre) la fecha es 2026-11-15', async () => {
    await hojaConMonto('100000');
    await tocar('Otra fecha');
    await fireEvent.press(screen.getByLabelText('domingo, 15 de noviembre de 2026'));

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(abonoEnviado().fecha).toBe('2026-11-15');
  });

  it('CA-RF37-F12 con una nota de solo espacios no se envía descripcion', async () => {
    await hojaConMonto('100000');
    await escribirNotaAbono('     ');

    await fireEvent.press(botonGuardarAbono());

    await waitFor(() => expect(abonar()).toHaveBeenCalledTimes(1));
    expect(Object.keys(abonoEnviado()).sort()).toEqual(['fecha', 'monto']);
  });

  it('CA-RF37-F13 mientras guarda, el botón muestra un indicador en lugar de su texto, no se puede tocar y la hoja sigue abierta con lo escrito', async () => {
    const respuesta = pendiente<AbonoRegistrado>();
    await hojaConMonto('100000');
    await escribirNotaAbono('Cuota');
    abonar().mockReturnValueOnce(respuesta.promesa);
    const guardar = botonGuardarAbono();

    await fireEvent.press(guardar);

    expect(screen.queryByText('Guardar abono')).toBeNull();
    expect(guardar).toBeDisabled();
    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(campoMonto()).toHaveDisplayValue('$ 100.000');
    expect(campoNotaAbono()).toHaveDisplayValue('Cuota');
    await act(async () => respuesta.resolver(abonoRegistrado()));
  });

  it('CA-RF37-F13 dos toques seguidos en "Guardar abono" llaman una sola vez, con una sola clave', async () => {
    const respuesta = pendiente<AbonoRegistrado>();
    await hojaConMonto('100000');
    abonar().mockReturnValueOnce(respuesta.promesa);
    const guardar = botonGuardarAbono();

    await fireEvent.press(guardar);
    await fireEvent.press(guardar);

    expect(abonar()).toHaveBeenCalledTimes(1);
    await act(async () => respuesta.resolver(abonoRegistrado()));
    expect(abonar()).toHaveBeenCalledTimes(1);
    expect(clavesDeAbono()).toHaveLength(1);
  });

  it('CA-RF37-F13 mientras el guardado está en vuelo, "Volver" y el gesto de atrás no cierran la hoja', async () => {
    const respuesta = pendiente<AbonoRegistrado>();
    await hojaConMonto('100000');
    abonar().mockReturnValueOnce(respuesta.promesa);
    await fireEvent.press(botonGuardarAbono());

    await fireEvent.press(volverDeLaHojaDeAbono());
    await gestoAtras();

    expect(hojaAbierta()).toBe(true);
    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(campoMonto()).toHaveDisplayValue('$ 100.000');

    await act(async () => respuesta.resolver(abonoRegistrado()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(abonar()).toHaveBeenCalledTimes(1);
  });
});
