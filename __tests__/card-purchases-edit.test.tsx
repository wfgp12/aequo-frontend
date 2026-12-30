import { ApiError, NetworkError } from '@/lib/api/client';
import { longDate } from '@/lib/utils/dates';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { gestureBack, NETWORK, pending, VIEW_ALL } from './helpers/cards';
import { leaveToday } from './helpers/card-detail';
import { GENERAL_EXPENSES } from './helpers/english';
import { withCode } from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import { backdrop, openModals } from './helpers/sheets';
import {
  ADVANCE,
  FRIDGE,
  TEXT,
  VISA_ID,
  cardNotFound,
  categoriesMock,
  closed,
  deleteMock,
  field,
  flat,
  listMock,
  openAdvance,
  openEdit,
  purchaseNotFound,
  purchaseOf,
  renderList,
  rows,
  save,
  serve,
  setToday,
  sheet,
  sheetButton,
  updateMock,
  write,
} from './helpers/purchases';

// Editar una compra o un avance (criteria/19-compras-con-tarjeta.md). Hoy es el 19 de noviembre de 2026.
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

let server: ReturnType<typeof serve>;
beforeEach(() => {
  setToday();
  resetRouter();
  server = serve();
});
afterEach(() => leaveToday());

const DESCRIPTION = 'Descripción';
const AMOUNT = 'Monto en pesos';
const INSTALLMENTS = 'Número de cuotas';
const categoryField = (name: string) => sheetButton(`Categoría, ${name}`);
const dateField = (shown: string) => sheetButton(`Fecha, ${shown}`);
const sent = () => updateMock().mock.calls.map(([, , changes]) => changes);
const notice = () => sheet().getByRole('alert');
const openFridge = async () => {
  await openEdit();
  await screen.findByRole('button', { name: 'Categoría, Hogar' });
};

describe('Editar una compra: lo que se ve', () => {
  it('CA-RF33-10 abre "Editar compra" con todos los campos llenos y sus dos botones', async () => {
    await openFridge();

    expect(field(DESCRIPTION)).toHaveDisplayValue('Nevera');
    expect(field(AMOUNT)).toHaveDisplayValue('$ 1.254.700,00');
    expect(field(INSTALLMENTS)).toHaveDisplayValue('12');
    expect(sheet().getByText('diciembre 2026')).toBeOnTheScreen();
    expect(sheetButton('Mes anterior')).toBeOnTheScreen();
    expect(sheetButton('Mes siguiente')).toBeOnTheScreen();
    expect(dateField('15/11/2026')).toBeOnTheScreen();
    expect(sheetButton('Guardar cambios')).toBeEnabled();
    expect(sheetButton('Eliminar compra')).toBeEnabled();
    expect(listMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF33-10 no muestra la cuota, tampoco al cambiar valor, cuotas o mes', async () => {
    await openFridge();
    const withoutInstallment = () => {
      expect(sheet().queryByText(/119\.802|cuota estimada/i)).toBeNull();
    };

    withoutInstallment();
    await write(AMOUNT, '900000');
    await write(INSTALLMENTS, '3');
    await fireEvent.press(sheetButton('Mes siguiente'));

    withoutInstallment();
  });

  it('CA-RF33-10 "Volver" cierra sin enviar nada aunque haya cambios', async () => {
    await openFridge();
    await write(DESCRIPTION, 'Otra cosa');

    await fireEvent.press(sheetButton('Volver'));

    await closed();
    expect(updateMock()).not.toHaveBeenCalled();
    expect(rows(/Nevera/)).toHaveLength(1);
  });

  it('CA-RF33-11 el avance abre "Editar avance" con los mismos campos menos "Categoría"', async () => {
    await openAdvance();

    expect(field(DESCRIPTION)).toHaveDisplayValue('Arreglo del carro');
    expect(field(AMOUNT)).toHaveDisplayValue('$ 500.000,00');
    expect(field(INSTALLMENTS)).toHaveDisplayValue('6');
    expect(dateField('10/11/2026')).toBeOnTheScreen();
    expect(sheet().queryByText('Categoría')).toBeNull();
    expect(sheet().queryByRole('button', { name: /^Categoría/ })).toBeNull();
    expect(sheetButton('Guardar cambios')).toBeOnTheScreen();
    expect(sheetButton('Eliminar avance')).toBeOnTheScreen();
  });

  it('CA-RF33-12 el selector pide solo categorías de egreso, marca la actual y al elegir otra se cierra', async () => {
    await openFridge();

    await fireEvent.press(categoryField('Hogar'));
    const current = await screen.findByRole('button', { name: 'Hogar' });
    expect(within(current).getByTestId('selected-mark')).toBeOnTheScreen();
    await fireEvent.press(sheetButton('Alimentación'));

    expect(categoryField('Alimentación')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Hogar' })).toBeNull();
    expect(categoriesMock().mock.calls.every(([type]) => type === 'EXPENSE')).toBe(true);
  });
});

describe('Editar una compra: sin el nombre de la categoría', () => {
  it('CA-RF33-13 mientras cargan el campo dice "Elegir", al abrirlo se ve el indicador y al llegar, el nombre', async () => {
    const answer = pending<typeof GENERAL_EXPENSES>();
    categoriesMock().mockReturnValue(answer.promise);
    await openEdit();

    expect(categoryField('Elegir')).toBeOnTheScreen();
    await fireEvent.press(categoryField('Elegir'));
    expect(sheet().getByLabelText('Cargando categorías')).toBeOnTheScreen();
    await act(async () => answer.resolvePromise(GENERAL_EXPENSES));

    expect(categoryField('Hogar')).toBeOnTheScreen();
  });

  it('CA-RF33-13 si fallan, ofrece "Reintentar" y guardar el resto no envía categoryId', async () => {
    categoriesMock().mockRejectedValue(new NetworkError());
    await openEdit();

    await fireEvent.press(categoryField('Elegir'));
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    await write(DESCRIPTION, 'Nevera nueva');
    await save();

    await closed();
    expect(sent()).toEqual([{ description: 'Nevera nueva' }]);
  });

  it('CA-RF33-13 si fallan y con "Reintentar" llegan, el campo dice el nombre de la categoría de la compra', async () => {
    categoriesMock().mockRejectedValue(new NetworkError());
    await openEdit();
    await fireEvent.press(categoryField('Elegir'));
    const retry = await screen.findByRole('button', { name: 'Reintentar' });

    categoriesMock().mockResolvedValue(GENERAL_EXPENSES);
    await fireEvent.press(retry);

    expect(await screen.findByRole('button', { name: 'Categoría, Hogar' })).toBeOnTheScreen();
  });

  it('CA-RF33-13 si la categoría de la compra no viene en la lista, el campo dice "Elegir"', async () => {
    categoriesMock().mockResolvedValue(GENERAL_EXPENSES.filter((c) => c.id !== 'c-home'));

    await openEdit();

    expect(categoryField('Elegir')).toBeOnTheScreen();
  });
});

describe('Editar: guardar envía solo lo que cambió', () => {
  it.each([
    [
      'la descripción, sin espacios sobrantes',
      DESCRIPTION,
      '  Nevera nueva ',
      { description: 'Nevera nueva' },
    ],
    ['el valor', AMOUNT, '900000', { value: 900000 }],
    ['las cuotas', INSTALLMENTS, '3', { installments: 3 }],
  ])('CA-RF33-14 %s', async (_case, label, text, changes) => {
    await openFridge();

    await write(label, text);
    await save();

    await closed();
    expect(updateMock().mock.calls).toEqual([[VISA_ID, FRIDGE.id, changes]]);
  });

  it('CA-RF33-14 la categoría', async () => {
    await openFridge();

    await fireEvent.press(categoryField('Hogar'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Alimentación' }));
    await save();

    await closed();
    expect(sent()).toEqual([{ categoryId: 'c-food' }]);
  });

  it.each([
    ['Mes anterior', '2026-11'],
    ['Mes siguiente', '2027-01'],
  ])('CA-RF33-14 el mes del primer pago con "%s"', async (arrow, month) => {
    await openFridge();

    await fireEvent.press(sheetButton(arrow));
    await save();

    await closed();
    expect(sent()).toEqual([{ firstPayment: month }]);
  });

  it('CA-RF33-14 la fecha, elegida en el calendario', async () => {
    await openFridge();

    await fireEvent.press(dateField('15/11/2026'));
    await fireEvent.press(sheetButton(longDate('2026-11-18')));
    expect(dateField('18/11/2026')).toBeOnTheScreen();
    await save();

    await closed();
    expect(sent()).toEqual([{ date: '2026-11-18' }]);
  });

  it('CA-RF33-14 en un avance envía lo que cambió y nunca categoryId', async () => {
    await openAdvance();

    await write(DESCRIPTION, 'Taller');
    await write(AMOUNT, '600000');
    await save();

    await closed();
    expect(updateMock().mock.calls).toEqual([
      [VISA_ID, ADVANCE.id, { description: 'Taller', value: 600000 }],
    ]);
  });

  it('CA-RF33-14 un valor con decimales se muestra con sus centavos y guardar sin tocar no envía nada', async () => {
    serve([purchaseOf({ value: 1254700.5 })]);
    await openFridge();

    expect(field(AMOUNT)).toHaveDisplayValue('$ 1.254.700,50');
    await save();

    await closed();
    expect(updateMock()).not.toHaveBeenCalled();
  });

  it('CA-RF33-14 con decimales, cambiar la descripción y volver a escribir el mismo número no envía value', async () => {
    serve([purchaseOf({ value: 1254700.5 })]);
    await openFridge();

    await write(AMOUNT, '$ 1.254.700,50');
    await write(DESCRIPTION, 'Nevera nueva');
    await save();

    await closed();
    expect(sent()).toEqual([{ description: 'Nevera nueva' }]);
  });

  it('CA-RF33-14 con 1254700,5, escribir 1254700 (distinto de lo que se ve) sí envía value', async () => {
    serve([purchaseOf({ value: 1254700.5 })]);
    await openFridge();

    await write(AMOUNT, '1254700');
    await save();

    await closed();
    expect(sent()).toEqual([{ value: 1254700 }]);
  });

  it('CA-RF33-14 un primer pago anterior al mes de la compra se ve, se mueve sin tope y no se envía si no cambia', async () => {
    serve([purchaseOf({ date: '2026-11-15', firstPayment: '2026-09' })]);
    await openFridge();

    expect(sheet().getByText('septiembre 2026')).toBeOnTheScreen();
    for (let i = 0; i < 10; i++) await fireEvent.press(sheetButton('Mes anterior'));
    expect(sheet().getByText('noviembre 2025')).toBeOnTheScreen();
    for (let i = 0; i < 10; i++) await fireEvent.press(sheetButton('Mes siguiente'));
    await write(DESCRIPTION, 'Nevera nueva');
    await save();

    await closed();
    expect(sent()).toEqual([{ description: 'Nevera nueva' }]);
  });

  it('CA-RF33-15 sin cambios, o con los mismos valores, la hoja se cierra sin enviar nada', async () => {
    await openFridge();

    await write(DESCRIPTION, ' Nevera ');
    await write(INSTALLMENTS, '12');
    await save();

    await closed();
    expect(updateMock()).not.toHaveBeenCalled();
  });
});

describe('Editar: validaciones', () => {
  it.each([
    [DESCRIPTION, '', 'Escribe una descripción.', 'Nevera'],
    [DESCRIPTION, '   ', 'Escribe una descripción.', 'Nevera'],
    [AMOUNT, '', 'Escribe un valor mayor que cero.', '900000'],
    [AMOUNT, '0', 'Escribe un valor mayor que cero.', '900000'],
    [INSTALLMENTS, '', 'Las cuotas van de 1 a 60.', '3'],
    [INSTALLMENTS, '0', 'Las cuotas van de 1 a 60.', '3'],
    [INSTALLMENTS, '61', 'Las cuotas van de 1 a 60.', '3'],
  ])(
    'CA-RF33-16 con "%s" en "%s" avisa, no envía nada y el aviso se va al corregir',
    async (label, wrong, message, right) => {
      await openFridge();

      await write(label, wrong);
      await save();

      expect(notice()).toHaveTextContent(message);
      expect(updateMock()).not.toHaveBeenCalled();
      await write(label, right);
      expect(sheet().queryByRole('alert')).toBeNull();
    },
  );

  it.each([1, 60])('CA-RF33-16 con %i cuotas se guarda', async (installments) => {
    await openFridge();

    await write(INSTALLMENTS, String(installments));
    await save();

    await closed();
    expect(sent()).toEqual([{ installments }]);
  });

  it('CA-RF33-16 al escribir 123 en las cuotas el campo muestra 12', async () => {
    serve([purchaseOf({ installments: 6 })]);
    await openFridge();

    await write(INSTALLMENTS, '123');

    expect(field(INSTALLMENTS)).toHaveDisplayValue('12');
  });

  it('CA-RF33-16 las cuotas aceptan solo dos dígitos y la descripción hasta 200 caracteres', async () => {
    await openFridge();

    await write(INSTALLMENTS, '2a4');
    expect(field(INSTALLMENTS)).toHaveDisplayValue('24');
    expect(field(DESCRIPTION).props.maxLength).toBe(200);
  });
});

describe('Editar: respuesta del servidor', () => {
  it('CA-RF33-17 al guardar se cierra, se pide la lista de nuevo y la fila muestra lo que responde el backend', async () => {
    updateMock().mockImplementation(
      async (_card, id, changes) =>
        server.apply(id, { ...(changes as object), installment: 12345.6 }) as never,
    );
    await openFridge();

    await write(DESCRIPTION, 'Nevera nueva');
    await save();

    await closed();
    expect(
      await screen.findByRole('button', { name: /Nevera nueva.*12 cuotas de \$ 12\.346/ }),
    ).toBeOnTheScreen();
    expect(rows(/Nevera/)).toHaveLength(1);
    expect(listMock()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF33-23 si tras guardar la lista no se puede volver a pedir, avisa con "Reintentar" y sin filas viejas', async () => {
    await openFridge();
    listMock().mockRejectedValue(new ApiError(500, 'Internal server error'));

    await write(DESCRIPTION, 'Nevera nueva');
    await save();

    await closed();
    expect(await screen.findByText(TEXT.loadFailed)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
    expect(rows(/Nevera|Arreglo del carro/)).toHaveLength(0);
  });

  it('CA-RF33-18 mientras guarda hay una sola solicitud, un indicador y nada se puede cambiar ni cerrar', async () => {
    const answer = pending<never>();
    updateMock().mockReturnValue(answer.promise);
    await openFridge();
    await write(DESCRIPTION, 'Nevera nueva');
    const send = sheetButton('Guardar cambios');

    await fireEvent.press(send);
    await fireEvent.press(send);

    expect(updateMock()).toHaveBeenCalledTimes(1);
    expect(send.queryAll((node) => node.type === 'ActivityIndicator')).not.toHaveLength(0);
    expect(sheetButton('Guardar cambios')).toBeDisabled();
    for (const name of [
      'Eliminar compra',
      'Volver',
      'Categoría, Hogar',
      'Fecha, 15/11/2026',
      'Mes anterior',
      'Mes siguiente',
    ]) {
      expect(sheetButton(name)).toBeDisabled();
    }
    for (const label of [DESCRIPTION, AMOUNT, INSTALLMENTS]) {
      expect(field(label)).toBeDisabled();
    }
    await gestureBack();
    await fireEvent.press(backdrop());
    expect(openModals()).toHaveLength(1);

    await act(async () => answer.resolvePromise(undefined as never));
    await closed();
  });

  it.each([
    [
      '400',
      withCode(400, 'VALIDATION_ERROR', 'installments must not be greater than 60'),
      TEXT.saveFailed,
    ],
    ['500', withCode(500, 'INTERNAL_ERROR', 'Internal server error'), TEXT.saveFailed],
    ['sin conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF33-19 si falla (%s) lo explica sin textos del servidor, conserva lo escrito y deja reintentar',
    async (_case, failure, message) => {
      updateMock().mockRejectedValue(failure);
      await openFridge();
      await write(DESCRIPTION, 'Nevera nueva');

      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(flat()).not.toMatch(/must not be|Internal server/);
      expect(field(DESCRIPTION)).toHaveDisplayValue('Nevera nueva');
      await save();
      await waitFor(() => expect(updateMock()).toHaveBeenCalledTimes(2));
    },
  );

  describe.each([
    ['500', withCode(500, 'INTERNAL_ERROR', 'Internal server error')],
    ['sin respuesta', new NetworkError()],
  ])('el servidor guardó pero la respuesta fue %s', (_case, failure) => {
    async function failedSave() {
      updateMock().mockImplementation(async (_card, id, changes) => {
        server.apply(id, changes as object);
        throw failure;
      });
      await openFridge();
      await write(DESCRIPTION, 'Nevera nueva');
      await save();
      await screen.findByRole('alert');
    }

    it('CA-RF33-19 al cerrar con "Volver" la lista se vuelve a pedir', async () => {
      await failedSave();

      await fireEvent.press(sheetButton('Volver'));

      expect(await screen.findByRole('button', { name: /Nevera nueva/ })).toBeOnTheScreen();
    });

    it('CA-RF33-19 al guardar sin cambios (se dejó como estaba) la lista también se vuelve a pedir', async () => {
      await failedSave();

      await write(DESCRIPTION, 'Nevera');
      await save();

      await closed();
      expect(updateMock()).toHaveBeenCalledTimes(1);
      expect(await screen.findByRole('button', { name: /Nevera nueva/ })).toBeOnTheScreen();
    });
  });

  it('CA-RF33-09 con la sesión vencida (401) al guardar no muestra un aviso propio', async () => {
    updateMock().mockRejectedValue(new ApiError(401, 'Unauthorized'));
    await openFridge();
    await write(DESCRIPTION, 'Nevera nueva');

    await save();

    await waitFor(() => expect(updateMock()).toHaveBeenCalled());
    expect(screen.queryByRole('alert', VIEW_ALL)).toBeNull();
  });
});

describe('Editar: ya no existe', () => {
  it.each([
    ['compra', openFridge, FRIDGE.id, TEXT.purchaseGone, 'Eliminar compra', /Nevera/],
    ['avance', openAdvance, ADVANCE.id, TEXT.advanceGone, 'Eliminar avance', /Arreglo del carro/],
  ])(
    'CA-RF33-20 la %s: lo dice, la quita de la lista y deja solo "Volver"',
    async (_case, open, id, message, remove, name) => {
      await open();
      updateMock().mockImplementation(async () => {
        server.remove(id);
        throw purchaseNotFound();
      });
      await write(DESCRIPTION, 'Cambio');

      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      await waitFor(() => expect(rows(name)).toHaveLength(0));
      expect(sheetButton('Guardar cambios')).toBeDisabled();
      expect(sheetButton(remove)).toBeDisabled();
      expect(deleteMock()).not.toHaveBeenCalled();
      await fireEvent.press(sheetButton('Volver'));
      await closed();
    },
  );

  it('CA-RF33-20 si la tarjeta ya no existe lo dice y deja solo "Volver"', async () => {
    await openFridge();
    updateMock().mockRejectedValue(cardNotFound());
    listMock().mockRejectedValue(cardNotFound());
    await write(DESCRIPTION, 'Cambio');

    await save();

    await waitFor(() => expect(sheet().getByRole('alert')).toHaveTextContent(TEXT.cardGone));
    expect(sheetButton('Guardar cambios')).toBeDisabled();
    expect(sheetButton('Eliminar compra')).toBeDisabled();
    expect(sheetButton('Volver')).toBeEnabled();
  });

  it('CA-RF33-20 si la categoría elegida ya no existe lo dice y deja elegir otra y guardar', async () => {
    updateMock().mockRejectedValueOnce(
      withCode(404, 'CATEGORY_NOT_FOUND', 'Categoría no encontrada'),
    );
    await openFridge();
    await fireEvent.press(categoryField('Hogar'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Alimentación' }));
    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.categoryGone);
    await fireEvent.press(categoryField('Alimentación'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Transporte' }));
    await save();

    await closed();
    expect(sent()).toEqual([{ categoryId: 'c-food' }, { categoryId: 'c-transport' }]);
  });
});

describe('Editar: no se pide nada más', () => {
  it('CA-RF33-10 abrir la edición no vuelve a pedir la compra ni la lista', async () => {
    await renderList();
    await fireEvent.press(await screen.findByRole('button', { name: /Nevera/ }));

    expect(listMock()).toHaveBeenCalledTimes(1);
  });
});

describe('Editar con centavos (issue #165)', () => {
  const PURCHASES = [
    ['la compra', {}, () => openFridge()],
    ['el avance', { type: 'CASH_ADVANCE' as const, description: 'Arreglo del carro' }, openAdvance],
  ] as const;

  async function openSaved(changes: object, open: () => Promise<unknown>) {
    serve([purchaseOf({ ...changes, value: 1500.75 })]);
    await open();
  }

  it.each(PURCHASES)(
    'CA-RF06-196 %s guardado en 1500.75 trae «$ 1.500,75»',
    async (_n, changes, open) => {
      await openSaved(changes, open);

      expect(field(AMOUNT)).toHaveDisplayValue('$ 1.500,75');
    },
  );

  it.each(PURCHASES)(
    'CA-RF06-196 en %s, guardar sin tocar el valor no lo envía, con o sin otros cambios',
    async (_n, changes, open) => {
      await openSaved(changes, open);
      await write(DESCRIPTION, 'Otra nota');

      await save();

      await closed();
      expect(sent()).toEqual([{ description: 'Otra nota' }]);
    },
  );

  it.each(PURCHASES)(
    'CA-RF06-196 en %s, cambiar solo los centavos envía 1500.76',
    async (_n, changes, open) => {
      await openSaved(changes, open);

      await fireEvent.changeText(field(AMOUNT), '$ 1.500,7');
      await fireEvent.changeText(field(AMOUNT), '$ 150,076');
      await save();

      await closed();
      expect(sent()).toEqual([{ value: 1500.76 }]);
    },
  );
});

describe('El teclado al editar una compra', () => {
  it('CA-RF06-197 el valor y las cuotas son numéricos; la descripción, de texto', async () => {
    await openFridge();

    expect(field(AMOUNT).props.keyboardType).toBe('number-pad');
    expect(field(INSTALLMENTS).props.keyboardType).toBe('number-pad');
    expect([undefined, 'default']).toContain(field(DESCRIPTION).props.keyboardType);
  });
});
