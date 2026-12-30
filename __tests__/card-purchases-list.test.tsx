import { ApiError, NetworkError } from '@/lib/api/client';
import { fireEvent, screen } from '@testing-library/react-native';
import { button, NETWORK, pending, textsInOrder } from './helpers/cards';
import { leaveToday } from './helpers/card-detail';
import { resetRouter, router } from './helpers/router-mock';
import {
  ADVANCE,
  FRIDGE,
  TEXT,
  VISA_ID,
  cardNotFound,
  listMock,
  purchaseOf,
  renderList,
  row,
  serve,
  setToday,
} from './helpers/purchases';

// La lista «Ver compras» de una tarjeta (criteria/19-compras-con-tarjeta.md). Hoy es el 19 de noviembre de 2026; el
// backend se simula en el borde del adaptador.
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCardPurchases: jest.fn(),
  updatePurchase: jest.fn(),
  deletePurchase: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));

beforeEach(() => {
  setToday();
  resetRouter();
  serve();
});
afterEach(() => leaveToday());

const noRows = () => {
  expect(screen.queryByRole('button', { name: /Nevera|Arreglo del carro/ })).toBeNull();
  expect(screen.queryByText(TEXT.empty)).toBeNull();
};

describe('Compras de la tarjeta: carga', () => {
  it('CA-RF33-03 mientras carga muestra el título, "Volver" y el indicador, sin filas ni avisos', async () => {
    listMock().mockReturnValue(pending<never>().promise);

    await renderList();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.list)).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    noRows();
    expect(listMock().mock.calls).toEqual([[VISA_ID]]);
  });

  it('CA-RF33-03 "Volver" regresa a la pantalla anterior', async () => {
    await renderList();

    await fireEvent.press(button('Volver'));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, ''])(
    'CA-RF33-03 sin el nombre de la tarjeta (%p) el título es "Compras y avances", sin subtítulo',
    async (name) => {
      await renderList({ id: VISA_ID, name });
      await screen.findByRole('button', { name: /Nevera/ });

      expect(screen.getAllByText(TEXT.list)).toHaveLength(1);
    },
  );
});

describe('Compras de la tarjeta: las filas', () => {
  it('CA-RF33-04 muestra todas las compras y avances en el orden del backend, sin reordenar ni filtrar', async () => {
    serve([
      purchaseOf({ id: 'a', description: 'Zapatos', date: '2026-10-01' }),
      purchaseOf({ id: 'b', description: 'Mercado', date: '2026-11-18' }),
      { ...ADVANCE, id: 'c' },
      purchaseOf({ id: 'd', description: 'Audífonos', date: '2026-01-05' }),
    ]);

    await renderList();
    await screen.findByRole('button', { name: /Zapatos/ });

    const titles = ['Zapatos', 'Mercado', 'Arreglo del carro', 'Audífonos'];
    expect(textsInOrder().filter((text) => titles.includes(text))).toEqual(titles);
  });

  it('CA-RF33-05 la compra dice descripción, cuotas con su valor, fecha y valor total, como un solo botón', async () => {
    await renderList();

    expect(
      await screen.findByRole('button', {
        name: /Nevera.*12 cuotas de \$ 119\.802 · 15 de noviembre de 2026.*\$ 1\.254\.700/,
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Nevera')).toBeOnTheScreen();
    expect(screen.getByText('12 cuotas de $ 119.802 · 15 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.254.700')).toBeOnTheScreen();
    expect(row(/Nevera/)).not.toHaveAccessibleName(/Avance en efectivo|Hogar/);
  });

  it('CA-RF33-05 el avance además lleva la marca "Avance en efectivo"', async () => {
    await renderList();

    expect(
      await screen.findByRole('button', {
        name: /Arreglo del carro.*6 cuotas de \$ 89\.741 · 10 de noviembre de 2026.*\$ 500\.000.*Avance en efectivo/,
      }),
    ).toBeOnTheScreen();
    expect(screen.getAllByText('Avance en efectivo')).toHaveLength(1);
  });

  it('CA-RF33-05 un avance con la descripción del sistema no repite la marca', async () => {
    serve([{ ...ADVANCE, description: 'Avance en efectivo' }]);

    await renderList();
    await screen.findByRole('button', { name: /Avance en efectivo/ });

    expect(screen.getAllByText('Avance en efectivo')).toHaveLength(1);
  });

  it('CA-RF33-05 con 1 cuota dice "1 cuota", la de hoy dice "Hoy" y la cuota es la del backend aunque no cuadre', async () => {
    serve([
      purchaseOf({
        description: 'Pan',
        value: 100,
        installments: 1,
        installment: 80000.4,
        date: '2026-11-19',
      }),
    ]);

    await renderList();

    expect(await screen.findByText('1 cuota de $ 80.000 · Hoy')).toBeOnTheScreen();
    expect(screen.getByText('$ 100')).toBeOnTheScreen();
  });

  it('CA-RF33-05 una descripción larga sin espacios se ve completa, sin recortes', async () => {
    const long = 'Supercalifragilistico'.repeat(9);
    serve([purchaseOf({ description: long })]);

    await renderList();

    expect((await screen.findByText(long)).props.numberOfLines).toBeUndefined();
  });
});

describe('Compras de la tarjeta: vacío y fallos', () => {
  it('CA-RF33-06 sin compras lo dice, sin filas, sin error y sin botón de agregar', async () => {
    serve([]);

    await renderList();

    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(button('Volver')).toBeOnTheScreen();
  });

  it.each([
    ['500', new ApiError(500, 'Internal server error'), TEXT.loadFailed],
    ['sin conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF33-07 si falla (%s) lo explica y "Reintentar" vuelve a pedir la lista',
    async (_case, failure, notice) => {
      listMock().mockReset().mockRejectedValueOnce(failure);
      const again = pending<never>();
      listMock().mockReturnValueOnce(again.promise);

      await renderList();
      expect(await screen.findByText(notice)).toBeOnTheScreen();
      noRows();
      await fireEvent.press(button('Reintentar'));

      expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
      expect(screen.queryByText(notice)).toBeNull();
      expect(listMock()).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF33-08 si la tarjeta ya no existe lo dice, sin "Reintentar" ni filas, y queda "Volver"', async () => {
    listMock().mockReset().mockRejectedValue(cardNotFound());

    await renderList();

    expect(await screen.findByText(TEXT.cardGone)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    noRows();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF33-09 con la sesión vencida (401) la lista no muestra un aviso propio', async () => {
    listMock().mockReset().mockRejectedValue(new ApiError(401, 'Unauthorized'));

    await renderList();

    expect(listMock()).toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    noRows();
  });

  it('CA-RF33-28 la lista no muestra códigos ni términos técnicos', async () => {
    await renderList();
    await screen.findByRole('button', { name: /Nevera/ });

    expect(textsInOrder().join(' ')).not.toMatch(
      new RegExp(`PURCHASE|CASH_ADVANCE|firstPayment|404|${FRIDGE.id}`),
    );
  });
});
