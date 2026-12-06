import { ApiError, NetworkError } from '@/lib/api/client';
import type { DeudaConPrestamos } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { conCodigo } from './ayudas/errores';
import {
  ABONO_NOV,
  ABONO_OCT,
  abonos,
  dejarHoy,
  eliminar,
  fijarHoy,
  JUAN,
  listar,
  montarDetalle,
  PAPA,
  plano,
  quitarAbono,
  TEXTO,
  vecesQueVolvio,
} from './ayudas/prestamos';
import { reiniciarRouter } from './ayudas/router-simulado';
import { boton, laHoja, pendiente, RED, VER_TODO } from './ayudas/tarjetas';

// Eliminar un monto prestado (criterios/06-prestamos.md, CA-RF34-F22 a F26; criterios/06-abonos.md, CA-RF34-F30 y
// F31). El backend se simula en el borde del adaptador con una lista en memoria. Para que el backend deje eliminar un
// préstamo la deuda no puede tener abonos, así que aquí `listarAbonos` entrega `[]` (salvo en F30 y en una de F31).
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

const DEL_ARRIENDO = 'Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026';
const DE_AGOSTO = 'Eliminar el préstamo de $ 500.000, 15 de agosto de 2026';
const DE_JUAN = 'Eliminar el préstamo de $ 300.000, 5 de julio de 2026';
const DETALLE =
  'Se quitará el préstamo de $ 200.000 (20 de septiembre de 2026) y su movimiento. Esta acción no se puede deshacer.';
const ES_EL_UNICO = /Es el único, así que Juan saldrá de tus préstamos\./;

const dialogoAbierto = () => screen.queryByText(TEXTO.tituloDialogo) !== null;

/** Lo que el servidor tiene: lo que se elimina deja de venir en la siguiente consulta. */
let servidor: DeudaConPrestamos[] = [];
function quitar(prestamoId: string) {
  servidor = servidor
    .map((d) => ({ ...d, prestamos: d.prestamos.filter((p) => p.id !== prestamoId) }))
    .filter((d) => d.prestamos.length > 0);
}

async function abrirDialogo(deuda: DeudaConPrestamos = PAPA, nombre = DEL_ARRIENDO) {
  await montarDetalle(deuda);
  await fireEvent.press(await screen.findByRole('button', { name: nombre }));
  await screen.findByText(TEXTO.tituloDialogo);
}
// Las filas de detrás también dicen "Eliminar": el del diálogo se busca dentro del diálogo
const eliminarDelDialogo = () => laHoja().getByRole('button', { name: 'Eliminar' });
const confirmar = () => fireEvent.press(eliminarDelDialogo());

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  servidor = [PAPA, JUAN];
  abonos().mockReset().mockResolvedValue([]);
  listar()
    .mockReset()
    .mockImplementation(async () => servidor);
  eliminar()
    .mockReset()
    .mockImplementation(async (_deudaId, prestamoId) => quitar(prestamoId));
});
afterEach(() => dejarHoy());

describe('Eliminar un monto: la confirmación', () => {
  it('CA-RF34-F22 pide confirmación sin llamar todavía al backend', async () => {
    await abrirDialogo();

    expect(screen.getByText(DETALLE)).toBeOnTheScreen();
    expect(screen.queryByText(/Es el único/)).toBeNull();
    expect(boton('Cancelar')).toBeOnTheScreen();
    expect(eliminarDelDialogo()).toBeOnTheScreen();
    expect(eliminar()).not.toHaveBeenCalled();
  });

  it('CA-RF34-F22 "Cancelar" cierra el diálogo sin eliminar nada', async () => {
    await abrirDialogo();

    await fireEvent.press(boton('Cancelar'));

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(eliminar()).not.toHaveBeenCalled();
    expect(boton(DEL_ARRIENDO)).toBeOnTheScreen();
  });

  it('CA-RF34-F23 confirmar elimina solo ese monto, cierra el diálogo y vuelve a pedir el detalle', async () => {
    await abrirDialogo();

    await confirmar();

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    expect(eliminar()).toHaveBeenCalledTimes(1);
    expect(eliminar()).toHaveBeenCalledWith('deuda-papa', 'p-arriendo');
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(boton(DE_AGOSTO)).toBeOnTheScreen();
    expect(vecesQueVolvio()).toBe(0);
  });

  it('CA-RF34-F23 mientras elimina muestra un indicador y el doble toque no repite', async () => {
    const respuesta = pendiente<void>();
    eliminar().mockReturnValue(respuesta.promesa);
    await abrirDialogo();
    const botonEliminar = eliminarDelDialogo();

    await fireEvent.press(botonEliminar);
    await fireEvent.press(botonEliminar);

    expect(eliminar()).toHaveBeenCalledTimes(1);
    expect(laHoja().getByText(TEXTO.tituloDialogo)).toBeOnTheScreen();
    expect(laHoja().queryByText('Eliminar')).toBeNull();
    expect(botonEliminar).toBeDisabled();

    await act(async () => respuesta.resolver());

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
  });

  it('CA-RF34-F24 si es el único monto, lo advierte y al confirmar regresa a "Mis préstamos"', async () => {
    await abrirDialogo(JUAN, DE_JUAN);

    expect(screen.getByText(ES_EL_UNICO)).toBeOnTheScreen();
    expect(screen.getByText(/Se quitará el préstamo de \$ 300\.000/)).toBeOnTheScreen();
    expect(vecesQueVolvio()).toBe(0);

    await confirmar();

    await waitFor(() => expect(vecesQueVolvio()).toBe(1));
    expect(eliminar()).toHaveBeenCalledWith('deuda-juan', 'p-juan');
  });
});

describe('Eliminar un monto: si ya no existe', () => {
  const noEncontrado = (code: string) => conCodigo(404, code);

  it.each(['DEUDA_NO_ENCONTRADA', 'PRESTAMO_NO_ENCONTRADO'])(
    'CA-RF34-F25 con %s cierra el diálogo sin aviso y vuelve a pedir el detalle',
    async (code) => {
      eliminar().mockImplementation(async () => {
        quitar('p-arriendo');
        throw noEncontrado(code);
      });
      await abrirDialogo();

      await confirmar();

      await waitFor(() => expect(dialogoAbierto()).toBe(false));
      await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
      expect(listar()).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it.each(['DEUDA_NO_ENCONTRADA', 'PRESTAMO_NO_ENCONTRADO'])(
    'CA-RF34-F25 con %s en el único monto regresa a "Mis préstamos" sin aviso',
    async (code) => {
      eliminar().mockRejectedValue(noEncontrado(code));
      await abrirDialogo(JUAN, DE_JUAN);

      await confirmar();

      await waitFor(() => expect(vecesQueVolvio()).toBe(1));
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});

describe('Eliminar un monto: errores', () => {
  it.each([
    ['sin conexión', new NetworkError(), RED],
    ['500', new ApiError(500, 'Internal server error'), TEXTO.errorEliminar],
  ])(
    'CA-RF34-F26 %s: el diálogo sigue abierto, el monto sigue ahí y lo explica',
    async (_caso, fallo, mensaje) => {
      eliminar().mockRejectedValue(fallo);
      await abrirDialogo();

      await confirmar();

      expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
      expect(dialogoAbierto()).toBe(true);
      expect(plano()).not.toContain(fallo.message);
      expect(screen.getByText('Para el arriendo', VER_TODO)).toBeTruthy();
      expect(vecesQueVolvio()).toBe(0);
    },
  );
});

describe('Eliminar un monto: la deuda tiene abonos', () => {
  const CON_ABONOS = conCodigo(
    409,
    'DEUDA_CON_ABONOS',
    'No puedes eliminar un préstamo de una deuda con abonos',
    'Elimina primero sus abonos',
  );

  it.each([
    ['uno de varios montos', PAPA, DEL_ARRIENDO],
    ['el único monto', JUAN, DE_JUAN],
  ])(
    'CA-RF34-F30 con abonos, eliminar %s da 409 y dice qué hacer, sin el mensaje del backend',
    async (_caso, deuda, nombre) => {
      eliminar().mockRejectedValue(CON_ABONOS);
      abonos().mockResolvedValue([ABONO_NOV]);
      await abrirDialogo(deuda, nombre);

      await confirmar();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXTO.conAbonos);
      expect(dialogoAbierto()).toBe(true);
      expect(plano()).not.toContain('No puedes eliminar un préstamo de una deuda con abonos');
      expect(screen.getByText(deuda === PAPA ? 'Para el arriendo' : 'Préstamo recibido', VER_TODO)).toBeTruthy();
      expect(vecesQueVolvio()).toBe(0);
    },
  );

  it('CA-RF34-F30 tras cancelar y eliminar sus abonos, eliminar el préstamo vuelve a funcionar', async () => {
    let conAbonos = [ABONO_NOV, ABONO_OCT];
    abonos().mockImplementation(async () => conAbonos);
    quitarAbono().mockImplementation(async (_deudaId, abonoId) => {
      conAbonos = conAbonos.filter((a) => a.id !== abonoId);
    });
    eliminar().mockImplementation(async (_deudaId, prestamoId) => {
      if (conAbonos.length > 0) throw CON_ABONOS;
      quitar(prestamoId);
    });
    await abrirDialogo();
    await confirmar();
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXTO.conAbonos);
    await fireEvent.press(boton('Cancelar'));
    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    // Los abonos se eliminan desde el mismo detalle
    for (const [abonoId, monto, fecha] of [
      ['abono-nov', '100.000', '15 de noviembre de 2026'],
      ['abono-oct', '50.000', '20 de octubre de 2026'],
    ]) {
      await fireEvent.press(boton(`Eliminar el abono de $ ${monto}, ${fecha}`));
      await fireEvent.press(laHoja().getByRole('button', { name: 'Eliminar' }));
      await waitFor(() => expect(quitarAbono()).toHaveBeenCalledWith('deuda-papa', abonoId));
      await waitFor(() => expect(screen.queryByText('¿Eliminar este abono?')).toBeNull());
    }

    await fireEvent.press(boton(DEL_ARRIENDO));
    await screen.findByText(TEXTO.tituloDialogo);
    await confirmar();

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Eliminar un monto: el detalle vuelve a pedir la deuda y sus abonos', () => {
  it('CA-RF34-F31 tras eliminar un monto (no el único) se vuelven a pedir la deuda y sus abonos, una vez cada una', async () => {
    await abrirDialogo();
    expect(abonos()).toHaveBeenCalledTimes(1);

    await confirmar();

    await waitFor(() => expect(dialogoAbierto()).toBe(false));
    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    await act(async () => {});
    expect(listar()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenCalledTimes(2);
    expect(abonos()).toHaveBeenLastCalledWith('deuda-papa');
  });

  it('CA-RF34-F31 con un 404 PRESTAMO_NO_ENCONTRADO también se vuelven a pedir las dos', async () => {
    eliminar().mockImplementation(async () => {
      quitar('p-arriendo');
      throw conCodigo(404, 'PRESTAMO_NO_ENCONTRADO');
    });
    await abrirDialogo();

    await confirmar();

    await waitFor(() => expect(listar()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(abonos()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(dialogoAbierto()).toBe(false));
  });

  it('CA-RF34-F31 muestra los abonos que respondan al volver a pedirlos (por ejemplo, uno hecho desde otro dispositivo)', async () => {
    await abrirDialogo();
    abonos().mockResolvedValue([ABONO_NOV]);

    await confirmar();

    expect(await screen.findByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Eliminar el abono de $ 100.000, 15 de noviembre de 2026' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF34-F31 si alguna de las dos consultas falla, ve el aviso con "Reintentar" y "Reintentar" no vuelve a eliminar', async () => {
    await abrirDialogo();
    abonos().mockRejectedValueOnce(new NetworkError());

    await confirmar();

    expect(await screen.findByText(RED)).toBeOnTheScreen();
    expect(dialogoAbierto()).toBe(false);
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/Para el arriendo|Préstamo recibido|HISTORIAL|LO QUE TE HAN PRESTADO/);

    await fireEvent.press(boton('Reintentar'));

    expect(await screen.findByText('Préstamo recibido')).toBeOnTheScreen();
    expect(listar()).toHaveBeenCalledTimes(3);
    expect(abonos()).toHaveBeenCalledTimes(3);
    expect(eliminar()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF34-F31 si era el único monto la deuda ya no existe: regresa a "Mis préstamos" y no pide nada más de esa deuda', async () => {
    await abrirDialogo(JUAN, DE_JUAN);
    expect(abonos()).toHaveBeenCalledTimes(1);

    await confirmar();

    await waitFor(() => expect(vecesQueVolvio()).toBe(1));
    await act(async () => {});
    expect(abonos()).toHaveBeenCalledTimes(1);
    expect(abonos()).toHaveBeenCalledWith('deuda-juan');
  });
});
