import Budget from '@/app/budget';
import type { FixedObligation } from '@/lib/api/budgets';
import { ApiError, NetworkError } from '@/lib/api/client';
import type { CreditPurchase } from '@/lib/api/cards';
import type { TransactionPage } from '@/lib/api/transactions';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  ENERGY,
  movement,
  obligation,
  OBLIGATIONS,
  purchase,
  RENT,
  VISA,
} from './helpers/budget-data';
import {
  amountField,
  api,
  closeSheets,
  indicators,
  modals,
  press,
  pressInSheet,
  resetApi,
  sheetButton,
  tryToLeave,
  useDecemberClock,
  writeAmount,
  writes,
} from './helpers/budget';
import { gestureBack, NETWORK, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import { expectAmount } from './helpers/amount';

// Marcar un gasto fijo como pagado y deshacerlo (criteria/07-budgets.md, RF-40).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/budgets', () => ({
  getBudgetSummary: jest.fn(),
  listBudgets: jest.fn(),
  putBudget: jest.fn(),
  deleteBudget: jest.fn(),
  listFixedObligations: jest.fn(),
  createFixedObligation: jest.fn(),
  updateFixedObligation: jest.fn(),
  deleteFixedObligation: jest.fn(),
  payFixedObligation: jest.fn(),
  undoFixedObligationPayment: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({ listCards: jest.fn(), listPurchases: jest.fn() }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));

const HOW = '¿Cómo lo pagaste?';
const NOW = 'Registrar el pago ahora';
const NOTED = 'Ya lo anoté en Movimientos';
const WITH_CARD = 'Lo pagué con tarjeta de crédito';
const PAY = 'Guardar pago';
const UNDO = 'Deshacer el pago';
const METHODS = ['Efectivo', 'Tarjeta débito', 'Transferencia'];
const DATES = ['Hoy', 'Ayer', 'Otra fecha'];
const PAY_FAILED = 'No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo.';
const LIST_FAILED = 'No pudimos cargar la lista. Inténtalo de nuevo en unos minutos.';
const ALREADY_PAID = 'Este gasto fijo ya está pagado. Para cambiar el pago, primero deshazlo.';
const GONE = 'Este gasto fijo ya no existe.';
const UNDO_FAILED = 'No pudimos deshacer el pago. Inténtalo de nuevo en unos minutos.';
const NO_MOVEMENTS = 'No hay gastos anotados para elegir.';

const payButton = () => sheetButton(PAY);
const choose = (name: string) => fireEvent.press(sheetButton(name));

/** Abre la hoja del gasto en el mes que queda tras tocar las flechas. */
async function openObligation(name = 'Energía', arrows: string[] = []) {
  await render(<Budget />);
  for (const arrow of arrows) await press(arrow);
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${name}, `) }));
  await screen.findByText('Gasto fijo');
}
async function openHow(arrows: string[] = []) {
  await openObligation('Energía', arrows);
  await pressInSheet('Marcar como pagado');
  await screen.findByText(HOW);
}
async function openWay(option: string, arrows: string[] = []) {
  await openHow(arrows);
  await pressInSheet(option);
}
/** Los gastos fijos del mes pedido son "Energía", pendiente. */
const energyInAnyMonth = () =>
  api.obligations.mockImplementation(async (month) => [obligation({ period: month })]);

// Cada forma de pagar, lista para tocar "Guardar pago"
const WAYS = {
  now: async () => {
    await openWay(NOW);
    await choose('Efectivo');
  },
  movement: async () => {
    await openWay(NOTED);
    await fireEvent.press(await screen.findByText('Recibo de luz'));
  },
  card: async () => {
    await openWay(WITH_CARD);
    await fireEvent.press(await theSheet().findByText('Visa'));
    await fireEvent.press(await screen.findByText('Internet anual'));
  },
};
const ALL_WAYS = Object.keys(WAYS) as (keyof typeof WAYS)[];

const reloaded = async () => {
  await waitFor(() => expect(api.obligations.mock.calls.length).toBeGreaterThanOrEqual(2));
  await waitFor(() => expect(api.summary.mock.calls.length).toBeGreaterThanOrEqual(2));
};

beforeEach(() => {
  useDecemberClock();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Marcar como pagado: cómo se pagó', () => {
  it('CA-RF40-F12 ofrece tres formas, sin guardar nada, y "Volver" regresa a la hoja', async () => {
    await openHow();

    for (const option of [NOW, NOTED, WITH_CARD]) {
      expect(theSheet().getByText(option)).toBeOnTheScreen();
    }
    expect(
      theSheet().getByText('Si ya lo anotaste, elígelo para no contarlo dos veces.'),
    ).toBeOnTheScreen();
    writes().forEach((write) => expect(write).not.toHaveBeenCalled());

    await fireEvent.press(sheetButton('Volver'));

    expect(screen.queryByText(HOW)).toBeNull();
    expect(sheetButton('Guardar')).toBeOnTheScreen();
  });
});

describe('Registrar el pago ahora', () => {
  it('CA-RF40-F13 trae el valor estimado, "Hoy" elegida y ningún medio de pago', async () => {
    await openWay(NOW);

    expect(theSheet().getByText('Valor pagado')).toBeOnTheScreen();
    expectAmount(amountField(), '$ 120.000,00');
    expect(sheetButton('Hoy')).toBeSelected();
    DATES.slice(1).forEach((name) => expect(sheetButton(name)).not.toBeSelected());
    METHODS.forEach((name) => expect(sheetButton(name)).not.toBeSelected());
    expect(payButton()).toBeOnTheScreen();
  });

  it('CA-RF40-F13 guarda el pago con su valor, fecha y medio, con clave', async () => {
    await openWay(NOW);
    await choose('Transferencia');
    await writeAmount('130000');

    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    expect(api.pay).toHaveBeenCalledWith(
      'ob-energia',
      { expense: { amount: 130000, date: '2026-12-16', paymentMethod: 'TRANSFER' } },
      expect.stringMatching(UUID),
    );
  });

  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
  ])('CA-RF40-F13 "%s" y "Ayer" se envían como %s', async (name, paymentMethod) => {
    await openWay(NOW);
    await choose(name);
    await choose('Ayer');

    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    expect(api.pay.mock.calls[0][1]).toEqual({
      expense: { amount: 120000, date: '2026-12-15', paymentMethod },
    });
  });

  it('CA-RF40-F13 sin valor avisa y no llama al backend', async () => {
    await openWay(NOW);
    await choose('Efectivo');
    await writeAmount('');

    await fireEvent.press(payButton());

    expect(await theSheet().findByText('Escribe un valor mayor que cero.')).toBeOnTheScreen();
    expect(api.pay).not.toHaveBeenCalled();
  });

  it('CA-RF40-F13 sin medio de pago avisa y no llama al backend', async () => {
    await openWay(NOW);

    await fireEvent.press(payButton());

    expect(await theSheet().findByText('Elige cómo pagaste.')).toBeOnTheScreen();
    expect(api.pay).not.toHaveBeenCalled();
  });

  it.each([
    ['anterior', 'Mes anterior'],
    ['siguiente', 'Mes siguiente'],
  ])(
    'CA-RF40-F23 en un mes %s no viene fecha elegida y se pide antes de guardar',
    async (_case, arrow) => {
      energyInAnyMonth();
      await openWay(NOW, [arrow]);
      DATES.forEach((name) => expect(sheetButton(name)).not.toBeSelected());
      expect(screen.queryByText(/NaN|undefined/)).toBeNull();
      await choose('Efectivo');

      await fireEvent.press(payButton());

      expect(await theSheet().findByText('Elige la fecha.')).toBeOnTheScreen();
      expect(api.pay).not.toHaveBeenCalled();

      await choose('Ayer');
      await fireEvent.press(payButton());

      await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
      expect(api.pay.mock.calls[0][1]).toEqual({
        expense: { amount: 120000, date: '2026-12-15', paymentMethod: 'CASH' },
      });
    },
  );
});

describe('Registrar el pago ahora: otras fechas y decimales', () => {
  const MONTHS = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];

  it('CA-RF40-F23 "Otra fecha" en otro mes muestra un calendario válido, pide el día y guarda el elegido', async () => {
    energyInAnyMonth();
    await openWay(NOW, ['Mes anterior']);
    await choose('Efectivo');

    await choose('Otra fecha');

    expect(sheetButton('Otra fecha')).toBeSelected();
    expect(theSheet().getByLabelText('Mes siguiente')).toBeOnTheScreen();
    expect(screen.queryByText(/NaN|undefined|Invalid/)).toBeNull();
    await fireEvent.press(payButton());
    expect(await theSheet().findByText('Elige la fecha.')).toBeOnTheScreen();
    expect(api.pay).not.toHaveBeenCalled();

    const day = theSheet().getAllByLabelText(/^[^,]+, 12 de \S+ de \d{4}$/)[0];
    const [, month, year] = String(day.props.accessibilityLabel).match(/12 de (\S+) de (\d{4})/)!;
    await fireEvent.press(day);
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    const date = `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, '0')}-12`;
    expect(api.pay.mock.calls[0][1]).toEqual({
      expense: { amount: 120000, date, paymentMethod: 'CASH' },
    });
  });

  it('CA-RF40-F13 un gasto con decimales cuyo valor no se toca se paga por exactamente ese valor (D15)', async () => {
    api.obligations.mockResolvedValue([obligation({ budgetedAmount: 120000.55 })]);
    await openWay(NOW);
    await choose('Efectivo');

    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    expect(api.pay.mock.calls[0][1]).toEqual({
      expense: { amount: 120000.55, date: '2026-12-16', paymentMethod: 'CASH' },
    });
  });
});

describe('Elegir un movimiento ya anotado', () => {
  it('CA-RF40-F14 pide los egresos y muestra solo los ordinarios', async () => {
    api.transactions.mockResolvedValue({
      items: [
        movement(),
        movement({ id: 't-2', type: 'INCOME', description: 'Sueldo' }),
        movement({ id: 't-3', flowType: 'DEBT_PAYMENT', description: 'Abono a Juan' }),
        movement({ id: 't-4', flowType: 'CARD_PAYMENT', description: 'Pago de tarjeta' }),
      ],
      nextCursor: null,
    });
    await openWay(NOTED);

    expect(await screen.findByText('Recibo de luz')).toBeOnTheScreen();
    expect(api.transactions).toHaveBeenCalledWith({
      from: '2026-11-01',
      type: 'EXPENSE',
      limit: 100,
    });
    expect(theSheet().getByText(/\$ 130\.000/)).toBeOnTheScreen();
    expect(theSheet().getByText(/5 de diciembre|05\/12\/2026/)).toBeOnTheScreen();
    expect(screen.queryByText('Abono a Juan')).toBeNull();
    expect(screen.queryByText('Pago de tarjeta')).toBeNull();
    expect(screen.queryByText('Sueldo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('CA-RF40-F14 un movimiento sin descripción se muestra con su categoría', async () => {
    api.transactions.mockResolvedValue({
      items: [
        movement({
          description: '',
          category: {
            id: 'c-transport',
            name: 'Transporte',
            type: 'EXPENSE',
            isDefault: true,
            systemKey: 'TRANSPORT',
            icon: 'TAG' as const,
          },
        }),
      ],
      nextCursor: null,
    });
    await openWay(NOTED);

    expect(await theSheet().findByText('Transporte')).toBeOnTheScreen();
  });

  it.each([
    ['octubre 2026', ['Mes anterior', 'Mes anterior'], '2026-09-01'],
    ['noviembre 2026', ['Mes anterior'], '2026-10-01'],
    ['enero 2027', ['Mes siguiente'], '2026-11-01'],
  ])('CA-RF40-F14 para un gasto de %s pide desde %s', async (_month, arrows, from) => {
    energyInAnyMonth();
    await openWay(NOTED, arrows);

    await waitFor(() =>
      expect(api.transactions).toHaveBeenCalledWith({ from, type: 'EXPENSE', limit: 100 }),
    );
  });

  it('CA-RF40-F14 "Ver más" pide la página siguiente con el mismo filtro y no repite filas', async () => {
    api.transactions
      .mockResolvedValueOnce({ items: [movement()], nextCursor: 'c1' })
      .mockResolvedValueOnce({
        items: [movement(), movement({ id: 't-agua', description: 'Recibo de agua' })],
        nextCursor: null,
      });
    await openWay(NOTED);
    await screen.findByText('Recibo de luz');

    await choose('Ver más');

    expect(await screen.findByText('Recibo de agua')).toBeOnTheScreen();
    expect(api.transactions).toHaveBeenLastCalledWith({
      from: '2026-11-01',
      type: 'EXPENSE',
      limit: 100,
      cursor: 'c1',
    });
    expect(screen.getAllByText('Recibo de luz')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('CA-RF40-F14 una página sin egresos ordinarios pero con más por pedir ofrece "Ver más" y no dice que no hay', async () => {
    api.transactions.mockResolvedValue({
      items: [movement({ flowType: 'CARD_PAYMENT' })],
      nextCursor: 'c1',
    });
    await openWay(NOTED);

    expect(await screen.findByRole('button', { name: 'Ver más' })).toBeOnTheScreen();
    expect(screen.queryByText(NO_MOVEMENTS)).toBeNull();
  });

  it('CA-RF40-F14 sin elegir no se puede guardar; al elegir envía transactionId', async () => {
    await openWay(NOTED);
    await screen.findByText('Recibo de luz');
    expect(payButton()).toBeDisabled();

    await pressInSheet('Recibo de luz');
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    expect(api.pay).toHaveBeenCalledWith(
      'ob-energia',
      { transactionId: 'tx-luz' },
      expect.stringMatching(UUID),
    );
  });
});

describe('Elegir una compra con tarjeta', () => {
  it('CA-RF40-F15 primero las tarjetas y luego sus compras con el valor total', async () => {
    api.purchases.mockResolvedValue([
      purchase(),
      purchase({ id: 'buy-tv', description: 'Televisor', value: 2000000, date: '2026-11-02' }),
    ]);
    await openWay(WITH_CARD);
    await fireEvent.press(await theSheet().findByText('Visa'));
    await screen.findByText('Internet anual');

    expect(api.cards).toHaveBeenCalled();
    expect(api.purchases).toHaveBeenCalledWith('card-visa');
    expect(theSheet().getByText(/\$ 1\.254\.700/)).toBeOnTheScreen();
    expect(theSheet().getByText(/10 de diciembre|10\/12\/2026/)).toBeOnTheScreen();
    expect(screen.queryByText(/119\.802/)).toBeNull();
    expect(
      theSheet()
        .getAllByText(/^(Internet anual|Televisor)$/)
        .map((node) => node.props.children),
    ).toEqual(['Internet anual', 'Televisor']);
  });

  it('CA-RF40-F15 sin elegir no se puede guardar; al elegir envía purchaseId', async () => {
    await openWay(WITH_CARD);
    await fireEvent.press(await theSheet().findByText('Visa'));
    await screen.findByText('Internet anual');
    expect(payButton()).toBeDisabled();

    await pressInSheet('Internet anual');
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(1));
    expect(api.pay).toHaveBeenCalledWith(
      'ob-energia',
      { purchaseId: 'buy-internet' },
      expect.stringMatching(UUID),
    );
  });
});

const LISTS = {
  movimientos: {
    open: () => openWay(NOTED),
    mock: () => api.transactions,
    loading: 'Cargando tus movimientos',
    row: 'Recibo de luz',
    empty: NO_MOVEMENTS,
    emptyValue: { items: [], nextCursor: null } as TransactionPage,
  },
  tarjetas: {
    open: () => openWay(WITH_CARD),
    mock: () => api.cards,
    loading: 'Cargando tus tarjetas',
    row: 'Visa',
    empty: 'No tienes tarjetas. Regístrala en Tarjetas.',
    emptyValue: [],
  },
  compras: {
    open: async () => {
      await openWay(WITH_CARD);
      await fireEvent.press(await theSheet().findByText('Visa'));
    },
    mock: () => api.purchases,
    loading: 'Cargando tus compras',
    row: 'Internet anual',
    empty: 'Esta tarjeta no tiene compras. Regístrala en Tarjetas.',
    emptyValue: [],
  },
};
const LIST_NAMES = Object.keys(LISTS) as (keyof typeof LISTS)[];

describe('Listas para elegir', () => {
  it.each(LIST_NAMES)('CA-RF40-F16 mientras carga la lista de %s ve el indicador', async (name) => {
    const list = LISTS[name];
    (list.mock() as jest.Mock).mockReturnValue(new Promise(() => {}));
    await list.open();

    expect(await screen.findByLabelText(list.loading)).toBeOnTheScreen();
  });

  it.each(
    LIST_NAMES.flatMap((name) => [
      [name, 'sin conexión', new NetworkError(), NETWORK] as const,
      [name, 'con un 500', new ApiError(500, 'x'), LIST_FAILED] as const,
    ]),
  )(
    'CA-RF40-F16 la lista de %s %s avisa y "Reintentar" la vuelve a pedir',
    async (name, _case, failure, message) => {
      const list = LISTS[name];
      (list.mock() as jest.Mock).mockRejectedValueOnce(failure);
      await list.open();
      expect(await theSheet().findByText(message)).toBeOnTheScreen();

      await choose('Reintentar');

      expect(await theSheet().findByText(list.row)).toBeOnTheScreen();
    },
  );

  it.each(LIST_NAMES)('CA-RF40-F16 la lista de %s vacía lo dice', async (name) => {
    const list = LISTS[name];
    (list.mock() as jest.Mock).mockResolvedValue(list.emptyValue);
    await list.open();

    expect(await theSheet().findByText(list.empty)).toBeOnTheScreen();
  });

  it('CA-RF40-F16 si la tarjeta ya no existe lo dice', async () => {
    api.purchases.mockRejectedValue(withCode(404, 'CARD_NOT_FOUND'));
    await LISTS.compras.open();

    expect(await theSheet().findByText('Esta tarjeta ya no existe.')).toBeOnTheScreen();
  });

  it.each([NOTED, WITH_CARD])(
    'CA-RF40-F16 "Volver" desde "%s" regresa a "¿Cómo lo pagaste?"',
    async (option) => {
      await openWay(option);

      await choose('Volver');

      expect(theSheet().getByText(HOW)).toBeOnTheScreen();
    },
  );

  it('CA-RF40-F16 "Volver" desde las compras de una tarjeta regresa a las tarjetas y luego a "¿Cómo lo pagaste?" (D17)', async () => {
    await LISTS.compras.open();
    await theSheet().findByText('Internet anual');

    await choose('Volver');

    expect(await theSheet().findByText('Visa')).toBeOnTheScreen();
    expect(theSheet().queryByText('Internet anual')).toBeNull();
    expect(theSheet().queryByText(HOW)).toBeNull();

    await choose('Volver');

    expect(theSheet().getByText(HOW)).toBeOnTheScreen();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['con un 500', new ApiError(500, 'x'), LIST_FAILED],
  ])(
    'CA-RF40-F14 si "Ver más" falla %s conserva las filas y "Reintentar" pide esa página otra vez (D16)',
    async (_case, failure, message) => {
      api.transactions
        .mockResolvedValueOnce({ items: [movement()], nextCursor: 'c1' })
        .mockRejectedValueOnce(failure)
        .mockResolvedValueOnce({
          items: [movement({ id: 't-agua', description: 'Recibo de agua' })],
          nextCursor: null,
        });
      await openWay(NOTED);
      await screen.findByText('Recibo de luz');

      await choose('Ver más');

      expect(await theSheet().findByText(message)).toBeOnTheScreen();
      expect(theSheet().getByText('Recibo de luz')).toBeOnTheScreen();

      await choose('Reintentar');

      expect(await theSheet().findByText('Recibo de agua')).toBeOnTheScreen();
      expect(api.transactions).toHaveBeenLastCalledWith({
        from: '2026-11-01',
        type: 'EXPENSE',
        limit: 100,
        cursor: 'c1',
      });
      expect(theSheet().getAllByText('Recibo de luz')).toHaveLength(1);
    },
  );
});

describe('Lo elegido no se arrastra', () => {
  const AMEX = { ...VISA, id: 'card-amex', name: 'Amex' };
  const AMEX_BUY = purchase({ id: 'buy-amex', cardId: 'card-amex', description: 'Seguro' });

  it('CA-RF40-F14 tras elegir un movimiento y volver, al entrar de nuevo no hay nada elegido', async () => {
    await openWay(NOTED);
    await fireEvent.press(await screen.findByText('Recibo de luz'));
    expect(payButton()).toBeEnabled();

    await choose('Volver');
    await pressInSheet(NOTED);

    await theSheet().findByText('Recibo de luz');
    expect(payButton()).toBeDisabled();
  });

  it('CA-RF40-F14 lo elegido para un gasto fijo no queda elegido en otro', async () => {
    await openWay(NOTED);
    await fireEvent.press(await screen.findByText('Recibo de luz'));
    await closeSheets();

    await fireEvent.press(await screen.findByRole('button', { name: /^Agua, / }));
    await screen.findByText('Gasto fijo');
    await pressInSheet('Marcar como pagado');
    await pressInSheet(NOTED);

    await theSheet().findByText('Recibo de luz');
    expect(payButton()).toBeDisabled();
  });

  it.each(['Visa', 'Amex'])(
    'CA-RF40-F15 tras elegir una compra y volver a las tarjetas, al entrar a %s no hay nada elegido',
    async (name) => {
      api.cards.mockResolvedValue([VISA, AMEX]);
      api.purchases.mockImplementation(async (cardId) =>
        cardId === 'card-visa' ? [purchase()] : [AMEX_BUY],
      );
      await openWay(WITH_CARD);
      await fireEvent.press(await theSheet().findByText('Visa'));
      await fireEvent.press(await screen.findByText('Internet anual'));
      expect(payButton()).toBeEnabled();

      await choose('Volver');
      await fireEvent.press(await theSheet().findByText(name));

      await theSheet().findByText(name === 'Visa' ? 'Internet anual' : 'Seguro');
      expect(payButton()).toBeDisabled();
    },
  );

  it('CA-RF40-F16 la respuesta tardía de otra tarjeta no se muestra', async () => {
    const late = pending<CreditPurchase[]>();
    api.cards.mockResolvedValue([VISA, AMEX]);
    api.purchases.mockImplementation((cardId) =>
      cardId === 'card-visa' ? late.promise : Promise.resolve([AMEX_BUY]),
    );
    await openWay(WITH_CARD);
    await fireEvent.press(await theSheet().findByText('Visa'));
    await choose('Volver');
    await fireEvent.press(await theSheet().findByText('Amex'));
    await theSheet().findByText('Seguro');

    await act(async () => late.resolvePromise([purchase()]));

    expect(theSheet().queryByText('Internet anual')).toBeNull();
    expect(theSheet().getByText('Seguro')).toBeOnTheScreen();
  });
});

describe('Guardar el pago', () => {
  it.each(ALL_WAYS)(
    'CA-RF40-F17 (%s) dos toques envían una sola solicitud, sin poder salir, y al responder actualiza',
    async (way) => {
      const response = pending<FixedObligation>();
      await WAYS[way]();
      api.pay.mockReturnValueOnce(response.promise);
      const button = payButton();

      await fireEvent.press(button);
      await fireEvent.press(button);

      expect(api.pay).toHaveBeenCalledTimes(1);
      expect(button).toBeDisabled();
      expect(indicators()).toBeGreaterThan(0);
      await tryToLeave();
      expect(button).toBeOnTheScreen();

      await act(async () => response.resolvePromise(RENT));
      await waitFor(() => expect(modals()).toBe(0));
      await reloaded();
    },
  );

  it.each(ALL_WAYS)('CA-RF40-F17 (%s) reintentar lo mismo envía la misma clave', async (way) => {
    await WAYS[way]();
    api.pay.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(payButton());
    await theSheet().findByText(NETWORK);

    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
    expect(api.pay.mock.calls[1][2]).toBe(api.pay.mock.calls[0][2]);
    expect(api.pay.mock.calls[1][1]).toEqual(api.pay.mock.calls[0][1]);
  });

  it.each([
    ['un 500', withCode(500, 'INTERNAL_ERROR'), PAY_FAILED],
    [
      'IDEMPOTENCY_IN_PROGRESS',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Tu pago todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    ],
  ])(
    'CA-RF40-F17 tras %s reintentar lo mismo envía la misma clave',
    async (_case, failure, message) => {
      await WAYS.now();
      api.pay.mockRejectedValueOnce(failure);
      await fireEvent.press(payButton());
      await theSheet().findByText(message);

      await fireEvent.press(payButton());

      await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
      expect(api.pay.mock.calls[1][2]).toBe(api.pay.mock.calls[0][2]);
    },
  );

  it('CA-RF40-F17 si cambia solo la compra elegida la clave es nueva', async () => {
    api.purchases.mockResolvedValue([
      purchase(),
      purchase({ id: 'buy-tv', description: 'Televisor' }),
    ]);
    await WAYS.card();
    api.pay.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(payButton());
    await theSheet().findByText(NETWORK);

    await pressInSheet('Televisor');
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
    expect(api.pay.mock.calls[1][1]).toEqual({ purchaseId: 'buy-tv' });
    expect(api.pay.mock.calls[1][2]).not.toBe(api.pay.mock.calls[0][2]);
  });

  it.each([
    ['cambia el valor', async () => writeAmount('125000')],
    ['cambia el medio', async () => choose('Transferencia')],
    ['cambia la fecha', async () => choose('Ayer')],
  ])('CA-RF40-F17 tras un rechazo claro, si %s la clave es nueva', async (_case, change) => {
    await WAYS.now();
    api.pay.mockRejectedValueOnce(withCode(400, 'VALIDATION_ERROR'));
    await fireEvent.press(payButton());
    await theSheet().findByText(PAY_FAILED);

    await change();
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
    expect(api.pay.mock.calls[1][2]).toMatch(UUID);
    expect(api.pay.mock.calls[1][2]).not.toBe(api.pay.mock.calls[0][2]);
  });

  it('CA-RF40-F17 si cambia la elección la clave es nueva', async () => {
    api.transactions.mockResolvedValue({
      items: [movement(), movement({ id: 't-agua', description: 'Recibo de agua' })],
      nextCursor: null,
    });
    await WAYS.movement();
    api.pay.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(payButton());
    await theSheet().findByText(NETWORK);

    await pressInSheet('Recibo de agua');
    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
    expect(api.pay.mock.calls[1][1]).toEqual({ transactionId: 't-agua' });
    expect(api.pay.mock.calls[1][2]).not.toBe(api.pay.mock.calls[0][2]);
  });

  it('CA-RF40-F17 si la clave ya se usó el siguiente intento lleva otra', async () => {
    await WAYS.now();
    api.pay.mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await fireEvent.press(payButton());
    await theSheet().findByText(
      'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
    );

    await fireEvent.press(payButton());

    await waitFor(() => expect(api.pay).toHaveBeenCalledTimes(2));
    expect(api.pay.mock.calls[1][2]).not.toBe(api.pay.mock.calls[0][2]);
  });

  it('CA-RF40-F17 al cerrar tras un guardado fallido vuelve a pedir la lista y el resumen', async () => {
    await WAYS.now();
    api.pay.mockRejectedValueOnce(new NetworkError());
    await fireEvent.press(payButton());
    await theSheet().findByText(NETWORK);
    api.obligations.mockClear();
    api.summary.mockClear();

    await closeSheets();

    await waitFor(() => expect(api.obligations).toHaveBeenCalledWith('2026-12'));
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2026-12'));
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      'IDEMPOTENCY_IN_PROGRESS',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Tu pago todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    ],
    [
      'OBLIGATION_EXPENSE_IN_USE',
      withCode(409, 'OBLIGATION_EXPENSE_IN_USE'),
      'Con este gasto ya pagaste otro gasto fijo. Elige otro o registra uno nuevo.',
    ],
    ['400', withCode(400, 'VALIDATION_ERROR'), PAY_FAILED],
    [
      '422',
      withCode(422, 'IDEMPOTENCY_KEY_REUSED'),
      'Puede que ya se haya guardado. Revisa Movimientos antes de guardar.',
    ],
    ['500', withCode(500, 'INTERNAL_ERROR'), PAY_FAILED],
  ])('CA-RF40-F18 ante %s la hoja sigue abierta y lo explica', async (_case, failure, message) => {
    await WAYS.now();
    api.pay.mockRejectedValueOnce(failure);

    await fireEvent.press(payButton());

    expect(await theSheet().findByText(message)).toBeOnTheScreen();
    expect(screen.queryByText('mensaje del servidor')).toBeNull();
    expect(payButton()).toBeEnabled();
  });

  it('CA-RF40-F18 si el movimiento ya no existe lo dice y vuelve a pedir los movimientos', async () => {
    await WAYS.movement();
    api.pay.mockRejectedValueOnce(withCode(404, 'TRANSACTION_NOT_FOUND'));

    await fireEvent.press(payButton());

    expect(
      await theSheet().findByText('Este movimiento ya no existe. Elige otro.'),
    ).toBeOnTheScreen();
    await waitFor(() => expect(api.transactions).toHaveBeenCalledTimes(2));
  });

  it('CA-RF40-F18 si la compra ya no existe lo dice y vuelve a pedir las compras', async () => {
    await WAYS.card();
    api.pay.mockRejectedValueOnce(withCode(404, 'PURCHASE_NOT_FOUND'));

    await fireEvent.press(payButton());

    expect(await theSheet().findByText('Esta compra ya no existe. Elige otra.')).toBeOnTheScreen();
    await waitFor(() => expect(api.purchases).toHaveBeenCalledTimes(2));
  });

  it.each(
    ALL_WAYS.flatMap((way) => [
      [way, 'OBLIGATION_ALREADY_PAID', 409, ALREADY_PAID] as const,
      [way, 'OBLIGATION_NOT_FOUND', 404, GONE] as const,
    ]),
  )(
    'CA-RF40-F18 (%s) con %s solo se puede volver a la lista, ya pedida de nuevo',
    async (way, code, status, message) => {
      await WAYS[way]();
      api.pay.mockRejectedValueOnce(withCode(status, code));
      api.obligations.mockResolvedValue(OBLIGATIONS.filter((o) => o.id !== ENERGY.id));

      await fireEvent.press(payButton());

      expect(await theSheet().findByText(message)).toBeOnTheScreen();
      await reloaded();
      // Ya no se puede guardar el pago, marcarlo ni quitar el gasto: solo volver
      expect(
        [PAY, 'Marcar como pagado', 'Quitar de este mes'].flatMap((name) =>
          theSheet().queryAllByRole('button', { name, disabled: false }),
        ),
      ).toHaveLength(0);
      await fireEvent.press(sheetButton('Volver'));
      expect(modals()).toBe(0);
      expect(api.pay).toHaveBeenCalledTimes(1);
    },
  );
});

describe('Deshacer el pago', () => {
  const byCard = {
    ...RENT,
    transactionId: null,
    purchaseId: 'buy-internet',
    payment: { amount: 900000, date: '2026-12-05', cardId: 'card-visa' },
  };
  async function openUndo() {
    await openObligation('Arriendo');
    await choose(UNDO);
    await screen.findByText('¿Deshacer el pago?');
  }

  it('CA-RF40-F19 un gasto pagado ofrece deshacer y no marcar como pagado', async () => {
    await openObligation('Arriendo');

    expect(sheetButton(UNDO)).toBeOnTheScreen();
    expect(theSheet().queryByText('Marcar como pagado')).toBeNull();
  });

  it.each([
    [
      'un movimiento',
      RENT,
      '"Arriendo" quedará pendiente. El gasto no se borra: sigue en Movimientos. Si no lo hiciste, elimínalo allí.',
    ],
    ['tarjeta', byCard, '"Arriendo" quedará pendiente. La compra con tarjeta no se borra.'],
  ])(
    'CA-RF40-F19 pagado con %s avisa que el gasto se queda y "Cancelar" no llama al backend',
    async (_case, rent, detail) => {
      api.obligations.mockResolvedValue([rent]);
      await openUndo();

      expect(theSheet().getByText(detail)).toBeOnTheScreen();
      expect(sheetButton(UNDO)).toBeOnTheScreen();
      await fireEvent.press(sheetButton('Cancelar'));

      expect(screen.queryByText('¿Deshacer el pago?')).toBeNull();
      expect(api.undo).not.toHaveBeenCalled();
    },
  );

  it('CA-RF40-F20 confirmar deshace una sola vez, con indicador y sin poder salir', async () => {
    const response = pending<void>();
    await openUndo();
    api.undo.mockReturnValueOnce(response.promise);
    const confirm = sheetButton(UNDO);
    const cancel = sheetButton('Cancelar');

    await fireEvent.press(confirm);
    await fireEvent.press(confirm);

    expect(api.undo).toHaveBeenCalledTimes(1);
    expect(api.undo).toHaveBeenCalledWith('ob-arriendo');
    expect(confirm).toBeDisabled();
    expect(cancel).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await gestureBack();
    expect(screen.getByText('¿Deshacer el pago?')).toBeOnTheScreen();

    await act(async () => response.resolvePromise());
    await waitFor(() => expect(modals()).toBe(0));
    await reloaded();
  });

  it('CA-RF40-F20 si ya no existe se cierra sin aviso y actualiza', async () => {
    await openUndo();
    api.undo.mockRejectedValueOnce(withCode(404, 'OBLIGATION_NOT_FOUND'));

    await fireEvent.press(sheetButton(UNDO));

    await waitFor(() => expect(modals()).toBe(0));
    expect(screen.queryByRole('alert')).toBeNull();
    await reloaded();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['500', new ApiError(500, 'x'), UNDO_FAILED],
    ['400', new ApiError(400, 'x'), UNDO_FAILED],
  ])('CA-RF40-F20 ante %s el diálogo sigue abierto y avisa', async (_case, failure, message) => {
    await openUndo();
    api.undo.mockRejectedValueOnce(failure);

    await fireEvent.press(sheetButton(UNDO));

    expect(await theSheet().findByText(message)).toBeOnTheScreen();
    expect(theSheet().getByText('¿Deshacer el pago?')).toBeOnTheScreen();
  });
});
