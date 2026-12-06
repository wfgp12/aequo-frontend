import { ApiError, NetworkError } from '@/lib/api/client';
import type { DeudaConPrestamos, ResumenDeDeudas } from '@/lib/api/deudas';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BANCOLOMBIA,
  conSaldo,
  consultar,
  dejarHoy,
  fijarHoy,
  JUAN,
  montarLista,
  PAPA,
  PAPA_PAGADA,
  plano,
  resumen,
  TEXTO,
  ZOE,
} from './ayudas/prestamos';
import { reiniciarRouter, router, volverAlFoco } from './ayudas/router-simulado';
import { boton, pendiente, RED, textosEnOrden } from './ayudas/tarjetas';

// "Mis préstamos" con el total y el saldo de cada deuda (criterios/06-abonos.md, CA-RF38-F01 a F07 y CA-RF36-F05, la
// parte de la lista). El backend se simula en el borde del adaptador (lib/api/deudas); la lista se pide con
// `consultarDeudas`.
jest.mock('expo-router', () => require('./ayudas/router-simulado').expoRouterSimulado());
jest.mock('@/lib/api/deudas', () => ({
  listarDeudas: jest.fn(),
  consultarDeudas: jest.fn(),
  registrarPrestamo: jest.fn(),
  eliminarPrestamo: jest.fn(),
  listarAbonos: jest.fn(),
  registrarAbono: jest.fn(),
  eliminarAbono: jest.fn(),
}));

const REGISTRAR = '+ Registrar préstamo';
const hayTotal = () => screen.queryByText('Debes en total') !== null;
const hayMontos = () => /\$/.test(plano());
/** Cuántas veces aparece "$ 0" como monto entero (no "$ 0,5" ni "$ 0.100"). */
const cerosVistos = () => (plano().match(/\$ 0(?![\d.,])/g) ?? []).length;

async function mostrar(deudas: DeudaConPrestamos[] = [BANCOLOMBIA, PAPA], total = 1570000) {
  consultar().mockResolvedValue(resumen(deudas, total));
  await montarLista();
  await screen.findByRole('button', { name: REGISTRAR });
}

/** Una deuda de prueba con otro nombre y otro saldo. */
const deudaCon = (acreedor: string, saldo: number, saldada = false): DeudaConPrestamos => ({
  ...conSaldo(PAPA, saldo, saldada),
  id: `deuda-${acreedor.toLowerCase()}`,
  acreedor,
});

beforeEach(() => {
  fijarHoy();
  reiniciarRouter();
  consultar().mockReset().mockResolvedValue(resumen([], 0));
});
afterEach(() => dejarHoy());

describe('Mis préstamos: "Debes en total"', () => {
  it('CA-RF38-F01 muestra el total que dice el backend, antes de las filas de las deudas', async () => {
    await mostrar([BANCOLOMBIA, PAPA], 1570000);

    expect(screen.getByText('Debes en total')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    const textos = textosEnOrden();
    expect(textos.indexOf('Debes en total')).toBeLessThan(textos.indexOf('Bancolombia'));
    expect(textos.indexOf('$ 1.570.000')).toBeLessThan(textos.indexOf('Bancolombia'));
  });

  it('CA-RF38-F01 no suma los saldos: con un total de 999 ve "$ 999"', async () => {
    await mostrar([BANCOLOMBIA, PAPA], 999);

    expect(screen.getByText('$ 999')).toBeOnTheScreen();
    expect(plano()).not.toContain('$ 1.570.000');
  });

  it('CA-RF38-F01 redondea el total al peso solo al mostrarlo: 1570000,4 se ve "$ 1.570.000"', async () => {
    await mostrar([BANCOLOMBIA, PAPA], 1570000.4);

    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/\$ [\d.]*,/);
  });
});

describe('Mis préstamos: el saldo de cada fila', () => {
  it('CA-RF38-F02 cada fila dice su interés y cuántos préstamos tiene, y a la derecha su saldo', async () => {
    await mostrar([BANCOLOMBIA, PAPA], 1570000);

    expect(screen.getByText('Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.020.000')).toBeOnTheScreen();
    expect(screen.getByText('Papá')).toBeOnTheScreen();
    expect(screen.getByText('Sin interés · 2 préstamos')).toBeOnTheScreen();
    expect(screen.getByText('$ 550.000')).toBeOnTheScreen();
    const textos = textosEnOrden();
    expect(textos.indexOf('Sin interés · 2 préstamos')).toBeLessThan(textos.indexOf('$ 550.000'));
  });

  it('CA-RF38-F02 cada fila se anuncia como una sola frase con su saldo', async () => {
    await mostrar([BANCOLOMBIA, PAPA], 1570000);

    expect(
      screen.getByLabelText('Papá, Sin interés · 2 préstamos, Saldo $ 550.000'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Bancolombia, Interés: 2 % al mes · 1 préstamo, Saldo $ 1.020.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF38-F02 las filas siguen en el orden del backend, sin reordenar por saldo ni por nombre', async () => {
    await mostrar([PAPA, BANCOLOMBIA, JUAN], 1870000);

    const textos = textosEnOrden();
    expect(textos.indexOf('Papá')).toBeLessThan(textos.indexOf('Bancolombia'));
    expect(textos.indexOf('Bancolombia')).toBeLessThan(textos.indexOf('Juan'));
  });

  it('CA-RF38-F02 tocar una fila abre el detalle, como antes', async () => {
    await mostrar([BANCOLOMBIA, PAPA]);

    await fireEvent.press(screen.getByText('Papá'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/prestamos/[id]',
      params: { id: 'deuda-papa', nombre: 'Papá' },
    });
  });

  it('CA-RF38-F02 no muestra cuotas, "E.A." ni barras de progreso', async () => {
    await mostrar();

    expect(plano()).not.toMatch(/cuota|E\.A\./i);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('CA-RF38-F03 el saldo se redondea al peso solo al mostrarlo, sin decimales, "NaN" ni "undefined"', async () => {
    await mostrar(
      [
        deudaCon('Ana', 348332.985),
        deudaCon('Beto', 1570000.4),
        deudaCon('Carla', 0.5),
        deudaCon('Dani', 0.4),
      ],
      777,
    );

    expect(screen.getByText('$ 348.333')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.570.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 1')).toBeOnTheScreen();
    expect(cerosVistos()).toBe(1);
    expect(plano()).not.toMatch(/NaN|undefined|\$ [\d.]*,/);
  });
});

describe('Mis préstamos: un saldo a favor', () => {
  it('CA-RF38-F04 la deuda con saldo a favor dice "A tu favor", sin signo "−" y sin "$ 0"', async () => {
    await mostrar([ZOE], 777);

    expect(plano()).toContain('A tu favor $ 80.000');
    expect(plano()).not.toMatch(/[−-]\s?\$|\$\s?[−-]/);
    expect(cerosVistos()).toBe(0);
  });

  it('CA-RF38-F04 se decide después de redondear: −0,0000000001 y −0,4 son "$ 0" y −0,6 es "A tu favor $ 1"', async () => {
    await mostrar(
      [deudaCon('Ana', -0.0000000001, true), deudaCon('Beto', -0.4, true), deudaCon('Carla', -0.6, true)],
      777,
    );

    expect(cerosVistos()).toBe(2);
    expect(plano()).toMatch(/A tu favor \$ 1(?![\d.,])/);
    expect(plano()).not.toMatch(/A tu favor \$ 0/);
    expect(plano()).not.toMatch(/[−-]\s?\$|\$\s?[−-]|NaN/);
  });

  it('CA-RF38-F04 no resta el saldo a favor del total: muestra el total que llega', async () => {
    await mostrar([PAPA, ZOE], 550000);

    // El total ("Debes en total") y la fila de Papá dicen lo mismo: dos veces
    expect(screen.getAllByText('$ 550.000')).toHaveLength(2);
    expect(plano()).toContain('A tu favor $ 80.000');
    expect(plano()).not.toContain('$ 470.000');
  });
});

describe('Mis préstamos: una deuda pagada', () => {
  it('CA-RF38-F05 se ve con "Pagada" y "$ 0"', async () => {
    await mostrar([PAPA_PAGADA], 0);

    expect(screen.getByText('Sin interés · 1 préstamo · Pagada')).toBeOnTheScreen();
    // Una vez en el total y otra en la fila
    expect(cerosVistos()).toBe(2);
  });

  it('CA-RF38-F05 si todas están pagadas y el total es 0, "Debes en total" muestra "$ 0"', async () => {
    await mostrar([PAPA_PAGADA], 0);

    expect(screen.getByText('Debes en total')).toBeOnTheScreen();
    const textos = textosEnOrden();
    expect(textos.indexOf('$ 0')).toBeLessThan(textos.indexOf('Papá'));
  });
});

describe('Mis préstamos: sin total mientras carga, si falla o si no hay deudas', () => {
  it('CA-RF38-F06 mientras carga no ve el total ni ningún monto', async () => {
    consultar().mockReturnValueOnce(pendiente<ResumenDeDeudas>().promesa);

    await montarLista();

    expect(screen.getByLabelText(TEXTO.cargando)).toBeOnTheScreen();
    expect(hayTotal()).toBe(false);
    expect(hayMontos()).toBe(false);
  });

  it.each([
    ['sin conexión', new NetworkError(), RED],
    ['otro fallo', new ApiError(500, 'Internal server error'), TEXTO.errorCarga],
  ])('CA-RF38-F06 %s: avisa con "Reintentar" y no ve el total ni ningún monto', async (_caso, fallo, mensaje) => {
    consultar().mockRejectedValueOnce(fallo);

    await montarLista();

    expect(await screen.findByText(mensaje)).toBeOnTheScreen();
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(hayTotal()).toBe(false);
    expect(hayMontos()).toBe(false);
  });

  it('CA-RF38-F06 sin deudas ve la invitación a registrar el primero y no ve el total ni ningún monto', async () => {
    await mostrar([], 0);

    expect(screen.getByText(TEXTO.vacio)).toBeOnTheScreen();
    expect(boton(REGISTRAR)).toBeOnTheScreen();
    expect(hayTotal()).toBe(false);
    expect(hayMontos()).toBe(false);
  });

  it('CA-RF38-F06 ante un 401 no muestra un aviso propio ni el total', async () => {
    consultar().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await montarLista();
    await waitFor(() => expect(consultar()).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(hayTotal()).toBe(false);
  });
});

describe('Mis préstamos: al volver se actualizan el total y los saldos', () => {
  it('CA-RF38-F07 al volver a la lista se consulta de nuevo y muestra el total y los saldos que respondan', async () => {
    await mostrar([PAPA], 555000);
    consultar().mockResolvedValue(
      resumen([BANCOLOMBIA, conSaldo(PAPA, 450000)], 1470000),
    );

    await volverAlFoco();

    expect(await screen.findByText('$ 1.470.000')).toBeOnTheScreen();
    expect(consultar()).toHaveBeenCalledTimes(2);
    expect(screen.getByText('$ 450.000')).toBeOnTheScreen();
    expect(plano()).not.toContain('$ 550.000');
    expect(plano()).not.toContain('$ 555.000');
  });

  it('CA-RF38-F07 si esa nueva consulta falla, ve el aviso con "Reintentar", sin total ni filas a medias', async () => {
    await mostrar([PAPA], 555000);
    consultar().mockRejectedValueOnce(new NetworkError());

    await volverAlFoco();

    expect(await screen.findByText(RED)).toBeOnTheScreen();
    expect(boton('Reintentar')).toBeOnTheScreen();
    expect(hayTotal()).toBe(false);
    expect(screen.queryByText('Papá')).toBeNull();
    expect(hayMontos()).toBe(false);
  });

  it('CA-RF38-F07 si esa nueva consulta da un 401, no muestra un aviso propio', async () => {
    await mostrar([PAPA], 555000);
    consultar().mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await volverAlFoco();
    await waitFor(() => expect(consultar()).toHaveBeenCalledTimes(2));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Mis préstamos: el interés generado (RF-36)', () => {
  it('CA-RF36-F05 la lista dice solo la condición del interés y el saldo, no "Intereses"', async () => {
    await mostrar([BANCOLOMBIA, { ...JUAN, tipoInteres: 'MONTO_FIJO', valorInteres: 50000, intereses: 50000, saldo: 350000 }], 1370000);

    expect(screen.getByText('Interés: 2 % al mes · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('Interés total: $ 50.000 · 1 préstamo')).toBeOnTheScreen();
    expect(screen.getByText('$ 350.000')).toBeOnTheScreen();
    expect(plano()).not.toMatch(/Intereses/);
    expect(plano()).not.toContain('$ 20.000');
  });
});
