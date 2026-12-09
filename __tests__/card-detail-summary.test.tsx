import { updateCard, createCard, deleteCard, listCards } from '@/lib/api/cards';
import { screen } from '@testing-library/react-native';
import {
  WITH_INSTALLMENTS,
  leaveToday,
  setToday,
  hasText,
  showDetail,
  flat,
  projectionOf,
  serveDetail,
  TEXT,
} from './helpers/card-detail';
import { resetRouter } from './helpers/router-mock';

// Detalle de la tarjeta: el total del mes con su desglose, redondeado al peso y sin que la pantalla calcule nada
// (criterios/05-detalle-de-tarjeta.md, CA-RF30-F11, F13 y F14; RNF-11). El backend se simula en el borde del
// adaptador. Hoy es el 19 de noviembre de 2026.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCards: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  createCard: jest.fn(),
  updateCard: jest.fn(),
  deleteCard: jest.fn(),
  listCardPayments: jest.fn(),
  createCardPayment: jest.fn(),
  deleteCardPayment: jest.fn(),
}));

beforeEach(() => {
  setToday();
  resetRouter();
  jest.mocked(listCards).mockReset();
  jest.mocked(createCard).mockReset();
  jest.mocked(updateCard).mockReset();
  jest.mocked(deleteCard).mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

describe('Detalle de la tarjeta: "Este mes pagas"', () => {
  it('CA-RF30-F11 muestra el total del mes con las líneas de cuotas y cargos fijos y la nota de que es un estimado', async () => {
    await showDetail();

    expect(screen.getByText('Este mes pagas')).toBeOnTheScreen();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 291.270')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.noteOfTotal)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF30-F11 el orden en pantalla es el rótulo, el total, el desglose y la nota', async () => {
    await showDetail();

    const text = flat();
    const order = [
      'Este mes pagas',
      '$ 346.270',
      'Cuotas $ 291.270',
      'Cargos fijos $ 55.000',
      TEXT.noteOfTotal,
    ].map((part) => text.indexOf(part));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('Detalle de la tarjeta: solo redondea al peso al mostrar (RNF-11)', () => {
  it('CA-RF30-F13 cada monto se ve en pesos enteros con puntos de miles', async () => {
    await showDetail({
      projection: (month) =>
        projectionOf(month, {
          installments: 291270.05016469,
          fixedCharges: 0.4,
          total: 346270.05016469,
          outstandingBalance: 45900.5,
        }),
    });

    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 291.270')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 0')).toBeOnTheScreen();
    expect(screen.getByText('$ 45.901')).toBeOnTheScreen();
  });

  it.each([
    [0.4, '$ 0'],
    [0.5, '$ 1'],
    [45900.5, '$ 45.901'],
    [999999.5, '$ 1.000.000'],
    [1234567.49, '$ 1.234.567'],
    [12345678, '$ 12.345.678'],
  ])('CA-RF30-F13 el total %s se ve como "%s"', async (total, seen) => {
    // Con lo que queda por pagar en otra cifra, para que la tarjeta no cuente como "sin pagos"
    await showDetail({
      projection: (month) =>
        projectionOf(month, { total, installments: total, outstandingBalance: 7000 }),
    });

    // Con un total de "$ 0" que no es 0 de verdad (0,4), "Este mes has pagado" también dice "$ 0" (CA-RF32-F25)
    expect(screen.getAllByText(seen)[0]).toBeOnTheScreen();
  });

  it('CA-RF30-F13 nunca se ven decimales ni "NaN" en ninguna cifra', async () => {
    await showDetail();

    const text = flat();
    expect(text).not.toMatch(/\$ [\d.]*,/);
    expect(text).not.toMatch(/\d\.\d{1,2}(?!\d|\.)/);
    expect(text).not.toMatch(/NaN|undefined|null/);
  });

  it('CA-RF30-F14 muestra exactamente lo que responde el backend aunque las cifras no cuadren entre sí', async () => {
    await showDetail({
      projection: (month) =>
        projectionOf(month, {
          installments: 100000,
          fixedCharges: 20000,
          total: 150000,
          outstandingBalance: 999999,
        }),
    });

    expect(screen.getByText('$ 150.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 20.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 999.999')).toBeOnTheScreen();
    expect(hasText('$ 120.000')).toBe(false);
  });

  it('CA-RF30-F14 no suma el desglose ni resta lo que queda por pagar: el total es el del backend', async () => {
    await showDetail({
      projection: (month) => ({
        ...WITH_INSTALLMENTS,
        month,
        total: 1000,
        outstandingBalance: 2000,
      }),
    });

    expect(screen.getByText('$ 1.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 2.000')).toBeOnTheScreen();
    expect(hasText('$ 346.270')).toBe(false);
    expect(hasText('$ 1.766.529')).toBe(false);
  });
});
