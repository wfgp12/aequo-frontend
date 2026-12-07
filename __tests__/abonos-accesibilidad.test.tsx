import { NetworkError } from '@/lib/api/client';
import { fireEvent, screen } from '@testing-library/react-native';
import { CODIGOS_Y_TECNICISMOS, conCodigo } from './ayudas/errores';
import {
  ABONO_AYER,
  ABONO_OCT,
  abonar,
  abonoRegistrado,
  abonos,
  abrirHojaDeAbono,
  BANCOLOMBIA,
  botonGuardarAbono,
  consultar,
  dejarHoy,
  eliminar,
  fijarHoy,
  guardarYVerConfirmacion,
  hojaConMonto,
  JUAN,
  listar,
  montarDetalle,
  montarLista,
  mostrarDetalleCompleto,
  PAPA,
  PAPA_PAGADA,
  plano,
  quitarAbono,
  registrar,
  resumen,
  servirAbonos,
  TEXTO,
  TEXTO_ABONO,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter } from './ayudas/router-simulado';
import { boton, laHoja } from './ayudas/tarjetas';

// Lenguaje y accesibilidad de lo nuevo de los abonos (criterios/06-abonos.md, CA-RF37-F24 y F25). El backend se simula
// en el borde del adaptador (lib/api/deudas). Hoy es el 28 de noviembre de 2026.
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
const DE_OCTUBRE = 'Eliminar el abono de $ 50.000, 20 de octubre de 2026';

// Palabras sueltas que el usuario nunca debe leer (un monto como "$ 1.409.000" no cuenta como un "409")
const TECNICO =
  /\b(ABONO_DEUDA|DEUDA_SALDADA|saldada|idempotencia|payload|NaN|undefined|null|amortización|capital|cuotas)\b|E\.A\.|Deuda no encontrada|Abono no encontrado|La deuda ya está saldada/i;

function sinTecnicismos() {
  expect(plano()).not.toMatch(TECNICO);
  expect(plano()).not.toMatch(CODIGOS_Y_TECNICISMOS);
  expect(screen.queryByRole('progressbar')).toBeNull();
}

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  listar().mockReset().mockResolvedValue(TODAS);
  consultar().mockReset().mockResolvedValue(resumen(TODAS, 1570000));
  servirAbonos();
  abonos().mockResolvedValue([ABONO_OCT, ABONO_AYER]);
  abonar().mockReset().mockResolvedValue(abonoRegistrado());
  quitarAbono().mockReset();
  registrar().mockReset();
  eliminar().mockReset();
});
afterEach(() => dejarHoy());

describe('Abonos: accesibilidad', () => {
  it('CA-RF37-F24 en el detalle, "Registrar abono" y cada "Eliminar el abono de…" se anuncian como botones', async () => {
    await mostrarDetalleCompleto(PAPA);

    expect(screen.getByRole('button', { name: 'Registrar abono' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: DE_OCTUBRE })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Eliminar el abono de \$ 30\.000, / }),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 cada fila del historial y el resumen se anuncian como una sola frase con sus cifras', async () => {
    await mostrarDetalleCompleto(PAPA);

    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Abono a deuda, 20 de octubre de 2026, $ 50.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en la lista, cada fila anuncia su saldo en la misma frase', async () => {
    await montarLista();

    expect(
      await screen.findByLabelText('Papá, Sin interés · 2 préstamos, Saldo $ 550.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en la hoja, los botones, los campos y la fecha elegida se anuncian bien', async () => {
    await mostrarDetalleCompleto(PAPA);
    await abrirHojaDeAbono();

    expect(boton('Guardar abono')).toBeOnTheScreen();
    expect(laHoja().getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota')).toBeOnTheScreen();
    expect(boton('Hoy')).toBeSelected();
    expect(boton('Ayer')).not.toBeSelected();
    expect(boton('Otra fecha')).not.toBeSelected();

    await fireEvent.press(boton('Ayer'));

    expect(boton('Ayer')).toBeSelected();
    expect(boton('Hoy')).not.toBeSelected();
  });

  it('CA-RF37-F24 el aviso de la hoja se anuncia como alerta', async () => {
    await mostrarDetalleCompleto(PAPA);
    await abrirHojaDeAbono();

    await fireEvent.press(botonGuardarAbono());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXTO_ABONO.valorVacio);
  });

  it('CA-RF37-F24 en la confirmación, "Listo" y "Volver" se anuncian como botones', async () => {
    await hojaConMonto('100000');
    await guardarYVerConfirmacion();

    expect(boton('Listo')).toBeOnTheScreen();
    expect(laHoja().getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en el diálogo de eliminar, "Cancelar" y "Eliminar" se anuncian como botones y el error como alerta', async () => {
    quitarAbono().mockRejectedValueOnce(new NetworkError());
    await mostrarDetalleCompleto(PAPA);
    await fireEvent.press(screen.getByRole('button', { name: DE_OCTUBRE }));
    await screen.findByText(TEXTO_ABONO.tituloDialogo);

    expect(boton('Cancelar')).toBeOnTheScreen();
    expect(laHoja().getByRole('button', { name: 'Eliminar' })).toBeOnTheScreen();

    await fireEvent.press(laHoja().getByRole('button', { name: 'Eliminar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    );
  });
});

describe('Abonos: lenguaje cotidiano', () => {
  it('CA-RF37-F25 la lista con el total y los saldos no tiene términos técnicos ni cuotas', async () => {
    await montarLista();
    await screen.findByText('Debes en total');

    sinTecnicismos();
  });

  it.each([
    ['con abonos', PAPA],
    ['con saldo a favor', ZOE],
    ['pagada', PAPA_PAGADA],
  ])('CA-RF37-F25 el detalle de una deuda %s no tiene términos técnicos', async (_caso, deuda) => {
    await mostrarDetalleCompleto(deuda);

    sinTecnicismos();
  });

  it('CA-RF37-F25 la hoja y la validación no tienen términos técnicos', async () => {
    await mostrarDetalleCompleto(PAPA);
    await abrirHojaDeAbono();
    sinTecnicismos();

    await fireEvent.press(botonGuardarAbono());
    await screen.findByRole('alert');
    sinTecnicismos();
  });

  it.each([
    ['saldada', abonoRegistrado(550000, { saldada: true, saldo: 0, abonado: 700000 })],
    ['con saldo', abonoRegistrado(100000)],
  ])('CA-RF37-F25 la confirmación (%s) no tiene términos técnicos', async (_caso, respuesta) => {
    abonar().mockResolvedValue(respuesta);
    await hojaConMonto('100000');

    await guardarYVerConfirmacion();

    sinTecnicismos();
  });

  it.each([
    ['ABONO_EXCEDE_SALDO', 409, 'El abono supera el saldo de la deuda', 'Abona como máximo el saldo pendiente'],
    ['DEUDA_SALDADA', 409, 'La deuda ya está saldada', 'No necesita más abonos'],
    ['DEUDA_NO_ENCONTRADA', 404, 'Deuda no encontrada', 'Revisa que el préstamo exista'],
    ['IDEMPOTENCIA_EN_PROCESO', 409, 'Solicitud en proceso', 'Reintenta en unos segundos'],
    ['VALIDACION', 400, 'monto must be a positive number', 'Revisa los datos marcados'],
  ])('CA-RF37-F25 el aviso de %s no muestra lo que manda el backend ni términos técnicos', async (code, status, mensaje, accion) => {
    abonar().mockRejectedValueOnce(conCodigo(status, code, mensaje, accion));
    await hojaConMonto('100000');

    await fireEvent.press(botonGuardarAbono());
    await screen.findByRole('alert');

    expect(plano()).not.toContain(mensaje);
    expect(plano()).not.toContain(accion);
    sinTecnicismos();
  });

  it('CA-RF37-F25 el diálogo de eliminar un abono y su error no tienen términos técnicos', async () => {
    quitarAbono().mockRejectedValueOnce(
      conCodigo(409, 'DEUDA_ACTIVA_EXISTENTE', 'Ya existe una deuda activa', 'Salda la otra'),
    );
    await mostrarDetalleCompleto(PAPA);
    await fireEvent.press(screen.getByRole('button', { name: DE_OCTUBRE }));
    await screen.findByText(TEXTO_ABONO.tituloDialogo);
    sinTecnicismos();

    await fireEvent.press(laHoja().getByRole('button', { name: 'Eliminar' }));
    await screen.findByRole('alert');

    expect(plano()).not.toContain('Ya existe una deuda activa');
    sinTecnicismos();
  });

  it('CA-RF37-F25 el detalle sin abonos no tiene términos técnicos', async () => {
    abonos().mockResolvedValue([]);

    await mostrarDetalleCompleto(JUAN);

    expect(screen.getByText(TEXTO_ABONO.sinAbonos)).toBeOnTheScreen();
    sinTecnicismos();
  });

  it('CA-RF37-F25 el aviso de carga del detalle no muestra lo que manda el backend ni términos técnicos', async () => {
    abonos().mockRejectedValue(conCodigo(500, 'ERROR_INTERNO', 'Internal server error', 'Inténtalo más tarde'));

    await montarDetalle();

    expect(await screen.findByText(TEXTO.errorCarga)).toBeOnTheScreen();
    expect(plano()).not.toContain('Internal server error');
    sinTecnicismos();
  });
});
