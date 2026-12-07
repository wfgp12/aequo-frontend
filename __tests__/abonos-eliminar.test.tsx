import { ApiError, NetworkError } from '@/lib/api/client';
import type { Abono, DeudaConPrestamos } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CODIGOS_Y_TECNICISMOS, conCodigo } from './ayudas/errores';
import {
  ABONO_MERCADO,
  ABONO_NOV,
  ABONO_OCT,
  abonar,
  abonos,
  BANCOLOMBIA,
  dejarHoy,
  eliminar,
  fijarHoy,
  JUAN,
  listar,
  mostrarDetalleCompleto,
  PAPA,
  PAPA_PAGADA,
  plano,
  quitarAbono,
  registrar,
  TEXTO,
  TEXTO_ABONO,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter } from './ayudas/router-simulado';
import { boton, laHoja, pendiente, RED } from './ayudas/tarjetas';

// Eliminar un abono desde el historial del detalle (criterios/06-abonos.md, CA-RF37-F20 a F23). El backend se
// simula en el borde del adaptador con una deuda y sus abonos en memoria: al eliminar un abono, la siguiente consulta
// ya no lo trae y la deuda trae las cifras nuevas.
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

const DE_NOVIEMBRE = 'Eliminar el abono de $ 100.000, 15 de noviembre de 2026';
const DE_OCTUBRE = 'Eliminar el abono de $ 50.000, 20 de octubre de 2026';
const DEL_MERCADO = 'Eliminar el abono de $ 80.000, 1 de febrero de 2026';
const DETALLE =
  'Se quitará el abono de $ 100.000 (15 de noviembre de 2026) y su movimiento. El saldo de la deuda volverá a subir. Esta acción no se puede deshacer.';

const dialogoAbierto = () => screen.queryByText(TEXTO_ABONO.tituloDialogo) !== null;
const hayFila = (nombre: string) => screen.queryByRole('button', { name: nombre }) !== null;
const hayAlerta = () => screen.queryByRole('alert') !== null;
const eliminarDelDialogo = () => laHoja().getByRole('button', { name: 'Eliminar' });
const confirmar = () => fireEvent.press(eliminarDelDialogo());

/** Lo que el servidor tiene de la deuda que se mira. */
let deudaDelServidor: DeudaConPrestamos;
let abonosDelServidor: Abono[];

function quitarDelServidor(abonoId: string) {
  abonosDelServidor = abonosDelServidor.filter((a) => a.id !== abonoId);
  const abonado = abonosDelServidor.reduce((suma, a) => suma + a.monto, 0);
  const saldo = deudaDelServidor.prestado + deudaDelServidor.intereses - abonado;
  deudaDelServidor = { ...deudaDelServidor, abonado, saldo, saldada: saldo < 0.5 };
}

async function abrirDialogo(
  deuda: DeudaConPrestamos = PAPA,
  susAbonos: Abono[] = [ABONO_NOV, ABONO_OCT],
  nombre = DE_NOVIEMBRE,
) {
  deudaDelServidor = deuda;
  abonosDelServidor = susAbonos;
  await mostrarDetalleCompleto(deuda);
  await fireEvent.press(screen.getByRole('button', { name: nombre }));
  await screen.findByText(TEXTO_ABONO.tituloDialogo);
}

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  deudaDelServidor = PAPA;
  abonosDelServidor = [ABONO_NOV, ABONO_OCT];
  listar()
    .mockReset()
    .mockImplementation(async () => [BANCOLOMBIA, deudaDelServidor, JUAN, ZOE]);
  abonos()
    .mockReset()
    .mockImplementation(async () => abonosDelServidor);
  quitarAbono()
    .mockReset()
    .mockImplementation(async (_deudaId, abonoId) => quitarDelServidor(abonoId));
  abonar().mockReset();
  registrar().mockReset();
  eliminar().mockReset();
});
afterEach(() => dejarHoy());

describe('Eliminar un abono: la confirmación', () => {
  it('CA-RF37-F20 pide confirmación con el abono y lo que pasa con el saldo, sin llamar todavía al backend', async () => {
    await abrirDialogo();

    expect(screen.getByText(TEXTO_ABONO.tituloDialogo)).toBeOnTheScreen();
    expect(screen.getByText(DETALLE)).toBeOnTheScreen();
    expect(boton('Cancelar')).toBeOnTheScreen();
    expect(eliminarDelDialogo()).toBeOnTheScreen();
    expect(quitarAbono()).not.toHaveBeenCalled();
  });

  it('CA-RF37-F20 "Cancelar" cierra el diálogo sin eliminar nada y el abono sigue ahí', async () => {
    await abrirDialogo();

    await fireEvent.press(boton('Cancelar'));

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(quitarAbono()).not.toHaveBeenCalled();
    expect(hayFila(DE_NOVIEMBRE)).toBe(true);
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F20 el diálogo habla del abono elegido, no de otro', async () => {
    await abrirDialogo(PAPA, [ABONO_NOV, ABONO_OCT], DE_OCTUBRE);

    expect(screen.getByText(/Se quitará el abono de \$ 50\.000 \(20 de octubre de 2026\)/)).toBeOnTheScreen();
    expect(screen.queryByText(/\$ 100\.000 \(15 de noviembre/)).toBeNull();
  });
});

describe('Eliminar un abono: confirmar', () => {
  it('CA-RF37-F21 confirmar elimina solo ese abono, cierra el diálogo y vuelve a pedir la deuda y sus abonos', async () => {
    await abrirDialogo();

    await confirmar();

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(quitarAbono()).toHaveBeenCalledTimes(1);
    expect(quitarAbono()).toHaveBeenCalledWith('deuda-papa', 'abono-nov');
    await waitFor(() => expect(hayFila(DE_NOVIEMBRE)).toBe(false));
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
    expect(hayFila(DE_OCTUBRE)).toBe(true);
    expect(screen.getByLabelText('Saldo pendiente, $ 650.000')).toBeOnTheScreen();
    // "Abonado" pasó de $ 150.000 a $ 50.000: el "$ 50.000" se ve en el resumen y en la fila que queda (antes solo en la fila)
    expect(plano()).not.toContain('$ 150.000');
    expect(plano().match(/\$ 50\.000/g)).toHaveLength(2);
    expect(hayAlerta()).toBe(false);
  });

  it('CA-RF37-F21 mientras elimina muestra un indicador y el doble toque no repite', async () => {
    const respuesta = pendiente<void>();
    quitarAbono().mockReturnValue(respuesta.promesa);
    await abrirDialogo();
    const botonEliminar = eliminarDelDialogo();

    await fireEvent.press(botonEliminar);
    await fireEvent.press(botonEliminar);

    expect(quitarAbono()).toHaveBeenCalledTimes(1);
    expect(laHoja().getByText(TEXTO_ABONO.tituloDialogo)).toBeOnTheScreen();
    expect(laHoja().queryByText('Eliminar')).toBeNull();
    expect(botonEliminar).toBeDisabled();

    await act(async () => respuesta.resolver());

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(quitarAbono()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F21 si era el último abono, el historial dice que no hay', async () => {
    await abrirDialogo(PAPA, [ABONO_NOV]);

    await confirmar();

    expect(await screen.findByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    expect(hayFila(DE_NOVIEMBRE)).toBe(false);
  });

  it('CA-RF37-F21 si la deuda estaba pagada y el backend la devuelve sin pagar, desaparece "Pagada" y vuelve el botón "Registrar abono"', async () => {
    await abrirDialogo(PAPA_PAGADA, [ABONO_MERCADO], DEL_MERCADO);
    expect(plano()).toMatch(/Pagada/);
    expect(screen.queryByRole('button', { name: 'Registrar abono' })).toBeNull();

    await confirmar();

    expect(await screen.findByRole('button', { name: 'Registrar abono' })).toBeOnTheScreen();
    expect(plano()).not.toMatch(/Pagada/);
    expect(screen.queryByText(TEXTO_ABONO.yaPagada)).toBeNull();
    expect(screen.getByLabelText('Saldo pendiente, $ 80.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F21 si esa nueva consulta falla, el diálogo ya está cerrado y ve el aviso con "Reintentar"; "Reintentar" no vuelve a eliminar', async () => {
    await abrirDialogo();
    listar().mockRejectedValueOnce(new NetworkError());

    await confirmar();

    expect(await screen.findByText(RED)).toBeOnTheScreen();
    expect(dialogoAbierto()).toBe(false);
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/Saldo pendiente|HISTORIAL|LO QUE TE HAN PRESTADO/);

    await fireEvent.press(boton('Reintentar'));

    expect(await screen.findByText(TEXTO_ABONO.historial)).toBeOnTheScreen();
    expect(hayFila(DE_NOVIEMBRE)).toBe(false);
    expect(listar()).toHaveBeenCalledTimes(3);
    expect(abonos()).toHaveBeenCalledTimes(3);
    expect(quitarAbono()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF37-F21 si esa nueva consulta da un 401, no muestra un aviso propio', async () => {
    await abrirDialogo();
    abonos().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await confirmar();
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(hayAlerta()).toBe(false);
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByText(TEXTO.errorCarga)).toBeNull();
  });
});

describe('Eliminar un abono: si ya no existe', () => {
  it.each(['ABONO_NO_ENCONTRADO', 'DEUDA_NO_ENCONTRADA'])(
    'CA-RF37-F22 con %s cierra el diálogo sin aviso y vuelve a pedir la deuda y sus abonos',
    async (code) => {
      quitarAbono().mockImplementation(async (_deudaId, abonoId) => {
        quitarDelServidor(abonoId);
        throw conCodigo(404, code);
      });
      await abrirDialogo();

      await confirmar();

      await waitFor(() => expect(dialogoAbierto()).toBe(false));
      await waitFor(() => expect(hayFila(DE_NOVIEMBRE)).toBe(false));
      expect(listar()).toHaveBeenCalledTimes(2);
      expect(abonos()).toHaveBeenCalledTimes(2);
      expect(hayAlerta()).toBe(false);
    },
  );

  it('CA-RF37-F22 con DEUDA_NO_ENCONTRADA, si la deuda ya no viene, el detalle dice que el préstamo ya no existe', async () => {
    quitarAbono().mockRejectedValue(conCodigo(404, 'DEUDA_NO_ENCONTRADA'));
    await abrirDialogo();
    listar().mockResolvedValue([BANCOLOMBIA]);

    await confirmar();

    expect(await screen.findByText(TEXTO.yaNoExiste)).toBeOnTheScreen();
    expect(dialogoAbierto()).toBe(false);
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  it('CA-RF37-F22 si esa nueva consulta falla, ve el aviso con "Reintentar"', async () => {
    quitarAbono().mockRejectedValue(conCodigo(404, 'ABONO_NO_ENCONTRADO'));
    await abrirDialogo();
    listar().mockRejectedValueOnce(new ApiError(500, 'x'));

    await confirmar();

    expect(await screen.findByText(TEXTO.errorCarga)).toBeOnTheScreen();
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(dialogoAbierto()).toBe(false);
  });
});

describe('Eliminar un abono: errores', () => {
  const fallo = (status: number, code: string) =>
    conCodigo(status, code, 'mensaje del servidor', 'acción del servidor');

  it.each([
    ['sin conexión', new NetworkError(), RED],
    ['409 DEUDA_ACTIVA_EXISTENTE', fallo(409, 'DEUDA_ACTIVA_EXISTENTE'), TEXTO_ABONO.activaExistente],
    ['400', fallo(400, 'VALIDACION'), TEXTO_ABONO.errorEliminar],
    ['500', fallo(500, 'ERROR_INTERNO'), TEXTO_ABONO.errorEliminar],
    ['500 sin code', new ApiError(500, 'Internal server error'), TEXTO_ABONO.errorEliminar],
  ])('CA-RF37-F23 %s: el diálogo sigue abierto, el abono sigue ahí y lo explica como alerta', async (_caso, error, mensaje) => {
    quitarAbono().mockRejectedValueOnce(error);
    await abrirDialogo();

    await confirmar();

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
    expect(dialogoAbierto()).toBe(true);
    expect(hayFila(DE_NOVIEMBRE)).toBe(true);
    expect(plano()).not.toContain('mensaje del servidor');
    expect(plano()).not.toContain('acción del servidor');
    if (error instanceof ApiError) expect(plano()).not.toContain(error.message);
    expect(plano()).not.toMatch(CODIGOS_Y_TECNICISMOS);
    expect(listar()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledTimes(1);

    // Puede volver a intentarlo
    await confirmar();

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(quitarAbono()).toHaveBeenCalledTimes(2);
    expect(hayAlerta()).toBe(false);
  });

  it('CA-RF37-F23 ante un 401 el diálogo no muestra un aviso propio', async () => {
    quitarAbono().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await abrirDialogo();

    await confirmar();
    await waitFor(() => expect(quitarAbono()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(hayAlerta()).toBe(false);
    for (const texto of [RED, TEXTO_ABONO.errorEliminar, TEXTO_ABONO.activaExistente]) {
      expect(screen.queryByText(texto)).toBeNull();
    }
  });
});
