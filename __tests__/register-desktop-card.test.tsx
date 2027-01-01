import { ApiError, NetworkError } from '@/lib/api/client';
import { createCard, createPurchase, getInstallmentPreview, listCards } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { INSTALLMENT_NOTE } from '@/lib/domain/cards';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import NewTransaction from '@/app/new-transaction';
import { createServerOfCards } from './helpers/cards-data';
import {
  AMEX_ID,
  AMEX_T,
  empty,
  installmentOf,
  leaveClock,
  purchaseOf,
  TEXT,
  useClock,
  VISA_ID,
  VISA_T,
  wait,
} from './helpers/card-purchase';
import { button, pending, theSheet, UUID } from './helpers/cards';
import { withCode } from './helpers/errors';
import {
  amountField,
  chip,
  chooseVisa,
  DESKTOP,
  fillIn,
  hasChip,
  flat,
  inOrder,
  activate,
  inSection,
  inSummary,
  modals,
  noteField,
  save,
  serve,
  setWidth,
  showForm,
  tapTwice,
  writeAmount,
  MOBILE,
} from './helpers/register-desktop';
import { expectAmount } from './helpers/amount';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Registro en escritorio con tarjeta de crédito (criteria/02-registro-escritorio.md, CA-RNF05-148 a 158 y 160 a 169, issue #125).
// El backend se simula en el borde de los adaptadores, como en card-purchase-save.test.tsx; el ancho de la ventana se
// cambia con `Dimensions` y hoy es el 19 de noviembre de 2026 (reloj simulado: la espera de 400 ms de la cuota se
// adelanta a mano). Con tarjeta se guarda una COMPRA, no un movimiento.
const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};

let mockParams: { type?: string } = { type: 'EXPENSE' };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const preview = jest.mocked(getInstallmentPreview);
const buy = jest.mocked(createPurchase);
const create = jest.mocked(createTransaction);
const keyOf = (n = 0) => buy.mock.calls[n][2];
const requests = () => preview.mock.calls.map(([, query]) => query);
const CARD_TITLE = '¿Con cuál tarjeta fue?';
const INSTALLMENTS_TITLE = '¿Cuántas cuotas?';
const MONTH_TITLE = '¿En qué mes pagas la primera cuota?';
const MILLION = '1254700';
const CARD_GONE = 'Esa tarjeta ya no existe. Elige otra.';
const CATEGORY_GONE = 'Esa categoría ya no existe. Elige otra.';
const noStale = () => expect(screen.queryByText(/119\.802/)).toBeNull();

/** Egreso de $ 1.254.700 en Alimentación con la Visa, ya con la cuota estimada a la vista (1 cuota, noviembre 2026). */
async function onCard(value = MILLION, category = 'Alimentación') {
  await showForm();
  await writeAmount(value);
  await fireEvent.press(chip(category));
  await chooseVisa();
}
/** Lo mismo, a 12 cuotas desde diciembre de 2026. */
async function onCard12(category = 'Alimentación') {
  await onCard(MILLION, category);
  await fireEvent.press(chip('12 cuotas'));
  await fireEvent.press(chip('Mes siguiente'));
  await wait(400);
}

async function failOnce(error: unknown) {
  buy.mockRejectedValueOnce(error);
  await onCard12();
  await fireEvent.press(save());
  await screen.findAllByRole('alert');
  await dismissWindow();
}

beforeEach(() => {
  setWidth(DESKTOP);
  mockParams = { type: 'EXPENSE' };
  useClock();
  Object.values(mockRouter).forEach((f) => f.mockClear());
  mockRouter.canGoBack.mockReturnValue(true);
  serve();
  jest.mocked(createCard).mockReset();
});
afterEach(() => leaveClock());
afterAll(() => setWidth(MOBILE));

describe('Registro en escritorio con tarjeta: la sección de la tarjeta', () => {
  it('CA-RNF05-148 con «Tarjeta crédito» aparecen, bajo el método, la tarjeta, las cuotas, el primer pago y la cuota estimada', async () => {
    await showForm();
    await writeAmount(MILLION);
    for (const title of [CARD_TITLE, INSTALLMENTS_TITLE, MONTH_TITLE])
      expect(screen.queryByText(title)).toBeNull();

    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Visa Bancolombia/ }));
    await wait(400);

    const expected = [
      'Método de pago',
      CARD_TITLE,
      /^Visa Bancolombia/,
      '+ Agregar tarjeta',
      INSTALLMENTS_TITLE,
      MONTH_TITLE,
      'noviembre 2026',
      'Cuota estimada',
      'Fecha',
      'Resumen',
    ];
    expect(inOrder(expected)).toEqual(expected);
    for (const title of [CARD_TITLE, INSTALLMENTS_TITLE, MONTH_TITLE])
      expect(screen.getAllByText(title)).toHaveLength(1);
    expect(chip(/^Amex/)).toBeOnTheScreen();
    expect(chip(/^Visa Bancolombia/, true)).toBeOnTheScreen();
    expect(modals()).toBe(0);
  });

  it('CA-RNF05-148 con otro método no se ve nada de la tarjeta', async () => {
    await showForm();

    await fireEvent.press(chip('Efectivo'));

    for (const title of [CARD_TITLE, INSTALLMENTS_TITLE, MONTH_TITLE])
      expect(screen.queryByText(title)).toBeNull();
    expect(hasChip('+ Agregar tarjeta')).toBe(false);
    expect(listCards).not.toHaveBeenCalled();
  });

  it('CA-RNF05-149 mientras cargan las tarjetas se ve el indicador y no se puede guardar', async () => {
    const load = pending<(typeof AMEX_T)[]>();
    jest.mocked(listCards).mockReset().mockReturnValueOnce(load.promise);
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));

    await fireEvent.press(chip('Tarjeta crédito'));

    expect(screen.getByLabelText(TEXT.loadingCards)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await act(async () => load.resolvePromise([AMEX_T]));
    expect(await screen.findByRole('button', { name: /^Amex/ })).toBeOnTheScreen();
  });

  it('CA-RNF05-149 si fallan las tarjetas avisa con «Reintentar», que vuelve a pedirlas', async () => {
    jest.mocked(listCards).mockReset().mockRejectedValueOnce(new ApiError(500, 'x'));
    jest.mocked(listCards).mockResolvedValueOnce([AMEX_T]);
    await showForm();

    await fireEvent.press(chip('Tarjeta crédito'));
    expect(await screen.findByText(TEXT.errorCards)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByRole('button', { name: /^Amex/ })).toBeOnTheScreen();
    expect(listCards).toHaveBeenCalledTimes(2);
  });

  it('CA-RNF05-149 sin tarjetas invita a agregar la primera, ofrece «+ Agregar tarjeta» y no deja guardar', async () => {
    jest.mocked(listCards).mockReset().mockResolvedValue([]);
    await showForm();
    await fillIn(MILLION, 'Alimentación', 'Tarjeta crédito');

    expect(await screen.findByText(TEXT.withoutCards)).toBeOnTheScreen();
    expect(chip('+ Agregar tarjeta')).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    expect(preview).not.toHaveBeenCalled();
  });

  it('CA-RNF05-160 la tarjeta recién creada aparece como una opción más y no queda elegida', async () => {
    const server = createServerOfCards([AMEX_T, VISA_T]);
    jest.mocked(listCards).mockReset().mockImplementation(server.listMock);
    jest.mocked(createCard).mockReset().mockImplementation(server.createMock);
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar tarjeta' }));
    await screen.findByText('Nueva tarjeta');

    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');
    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    expect(createCard).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Nu, Tasa 20 % E.A.' })).toBeOnTheScreen();
    expect(chip('Nu, Tasa 20 % E.A.', false)).toBeOnTheScreen();
    expect(chip(/^Visa Bancolombia/, false)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await wait(400);
    expect(preview).not.toHaveBeenCalled();
    expectAmount(amountField(), '$ 1.254.700,00');
  });

  it('CA-RNF05-149 «+ Agregar tarjeta» abre la hoja «Nueva tarjeta» sin perder lo escrito', async () => {
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Tarjeta crédito'));

    await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar tarjeta' }));

    expect(await screen.findByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(modals()).toBe(1);
    expect(theSheet().getByLabelText('Alias')).toBeOnTheScreen();
    expect(createCard).not.toHaveBeenCalled();
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 1.254.700,00');
  });
});

describe('Registro en escritorio con tarjeta: cuotas y primer pago', () => {
  it('CA-RNF05-150 las cuotas traen «1 cuota» elegida y al elegir otra se pide la estimación con ese número, el mes y el valor', async () => {
    await onCard();

    for (const option of ['1 cuota', '3 cuotas', '6 cuotas', '12 cuotas', 'Otra'])
      expect(chip(option)).toBeOnTheScreen();
    expect(chip('1 cuota', true)).toBeOnTheScreen();
    expect(requests()).toEqual([{ value: 1254700, installments: 1, firstPayment: '2026-11' }]);
    expect(preview.mock.calls[0][0]).toBe(VISA_ID);

    await fireEvent.press(chip('12 cuotas'));
    expect(chip('12 cuotas', true)).toBeOnTheScreen();
    expect(chip('1 cuota', false)).toBeOnTheScreen();
    await wait(400);

    expect(requests().at(-1)).toEqual({
      value: 1254700,
      installments: 12,
      firstPayment: '2026-11',
    });
  });

  it('CA-RNF05-150 el mes del primer pago parte del mes actual y «Mes siguiente» y «Mes anterior» lo cambian', async () => {
    await onCard();
    expect(inSection('noviembre 2026')).toBe(1);

    await fireEvent.press(chip('Mes siguiente'));
    await fireEvent.press(chip('Mes siguiente'));
    expect(inSection('enero 2027')).toBe(1);
    await fireEvent.press(chip('Mes anterior'));
    await wait(400);

    expect(inSection('diciembre 2026')).toBe(1);
    expect(inSummary(['Primer pago', 'diciembre 2026'])).toEqual(['Primer pago', 'diciembre 2026']);
    expect(requests().at(-1)).toEqual({ value: 1254700, installments: 1, firstPayment: '2026-12' });
  });

  it('CA-RNF05-150 cambiar el valor pide de nuevo la estimación con el valor nuevo', async () => {
    await onCard();

    await writeAmount('2000000');
    await wait(400);

    expect(requests().at(-1)).toEqual({ value: 2000000, installments: 1, firstPayment: '2026-11' });
  });

  it.each([
    ['0', false],
    ['61', false],
    ['', false],
    ['1', true],
    ['60', true],
    ['24', true],
  ])('CA-RNF05-151 con «Otra» y %j cuotas, guardar %s', async (digits, valid) => {
    await onCard();
    await wait(400);
    preview.mockClear();

    await fireEvent.press(chip('Otra'));
    expect(chip('Otra', true)).toBeOnTheScreen();
    // Con el campo vacío la estimación de «1 cuota» ya no vale: no hay cuotas elegidas todavía
    expect(save()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Número de cuotas'), digits);
    await wait(400);

    if (valid) {
      expect(requests().at(-1)).toMatchObject({ installments: Number(digits) });
      expect(save()).toBeEnabled();
    } else {
      expect(preview).not.toHaveBeenCalled();
      expect(save()).toBeDisabled();
    }
    if (digits === '0' || digits === '61') {
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.rangeInstallments);
    }
  });

  it('CA-RNF05-151 el campo de cuotas solo deja dígitos y dos como máximo', async () => {
    await onCard();
    await fireEvent.press(chip('Otra'));

    await fireEvent.changeText(screen.getByLabelText('Número de cuotas'), '1a2b3');

    expect(screen.getByLabelText('Número de cuotas')).toHaveDisplayValue('12');
  });
});

describe('Registro en escritorio con tarjeta: sin valor y con estimación vieja', () => {
  it('CA-RNF05-163 sin valor no se pide la estimación ni sale el error: la zona queda quieta y no se puede guardar', async () => {
    await showForm();
    await fireEvent.press(chip('Alimentación'));

    await chooseVisa();
    await wait(400);

    expect(preview).not.toHaveBeenCalled();
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(screen.queryByLabelText(TEXT.calculating)).toBeNull();
    expect(save()).toBeDisabled();

    await writeAmount(MILLION);
    await wait(400);

    expect(requests()).toEqual([{ value: 1254700, installments: 1, firstPayment: '2026-11' }]);
    expect(save()).toBeEnabled();
  });

  it('CA-RNF05-163 si el valor pasa a 0 con la estimación lista no se vuelve a pedir y no se puede guardar', async () => {
    await onCard();
    preview.mockClear();

    await writeAmount('0');
    await wait(400);

    expect(preview).not.toHaveBeenCalled();
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(screen.queryByLabelText(TEXT.calculating)).toBeNull();
    expect(save()).toBeDisabled();
  });

  it.each([
    ['el valor', async () => writeAmount('2000000'), { value: 2000000 }],
    ['el mes', async () => fireEvent.press(chip('Mes siguiente')), { firstPayment: '2026-12' }],
    ['las cuotas', async () => fireEvent.press(chip('6 cuotas')), { installments: 6 }],
  ])(
    'CA-RNF05-166 al cambiar %s «Guardar» se deshabilita y no se ve la cuota vieja hasta que llega la nueva',
    async (_what, change, query) => {
      await onCard();
      const next = pending<ReturnType<typeof installmentOf>>();
      preview.mockReturnValueOnce(next.promise);

      await change();
      expect(save()).toBeDisabled();
      await wait(400);
      expect(requests().at(-1)).toMatchObject(query);
      expect(save()).toBeDisabled();
      noStale();
      await act(async () => next.resolvePromise(installmentOf(250000.4, '2027-05')));

      expect(save()).toBeEnabled();
      expect(screen.getByText(/\$ 250\.000 x/)).toBeOnTheScreen();
    },
  );

  it('CA-RNF05-166 al cambiar de Visa a Amex la estimación se pide con el id de Amex y mientras llega no se puede guardar', async () => {
    await onCard();
    const next = pending<ReturnType<typeof installmentOf>>();
    preview.mockReturnValueOnce(next.promise);

    await fireEvent.press(chip(/^Amex/));
    await wait(400);

    expect(preview.mock.calls.at(-1)?.[0]).toBe(AMEX_ID);
    expect(chip(/^Amex/, true)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    noStale();
    await act(async () => next.resolvePromise(installmentOf(250000.4, '2027-05')));
    expect(save()).toBeEnabled();
  });

  it.each([['0'], ['']])(
    'CA-RNF05-166 de «Otra» válida a %j cuotas con la estimación lista «Guardar» se deshabilita aunque el valor siga bien',
    async (digits) => {
      await onCard();
      await fireEvent.press(chip('Otra'));
      await fireEvent.changeText(screen.getByLabelText('Número de cuotas'), '24');
      await wait(400);
      expect(save()).toBeEnabled();
      preview.mockClear();

      await fireEvent.changeText(screen.getByLabelText('Número de cuotas'), digits);
      await wait(400);

      expectAmount(amountField(), '$ 1.254.700,00');
      expect(preview).not.toHaveBeenCalled();
      expect(save()).toBeDisabled();
      await fireEvent.press(save());
      expect(buy).not.toHaveBeenCalled();
    },
  );

  it('CA-RNF05-166 la respuesta atrasada de una estimación vieja no habilita «Guardar» ni muestra su cuota', async () => {
    const old = pending<ReturnType<typeof installmentOf>>();
    const current = pending<ReturnType<typeof installmentOf>>();
    preview.mockReset().mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await chooseVisa();
    await writeAmount('2000000');
    await wait(400);
    expect(requests()).toHaveLength(2);

    await act(async () => old.resolvePromise(installmentOf(119802.13, '2027-11')));

    expect(save()).toBeDisabled();
    noStale();
    await act(async () => current.resolvePromise(installmentOf(250000.4, '2027-11')));
    expect(save()).toBeEnabled();
    expect(screen.getByText(/\$ 250\.000 x/)).toBeOnTheScreen();
    noStale();
  });
});

describe('Registro en escritorio con tarjeta: la cuota estimada', () => {
  it('CA-RNF05-152 mientras el backend calcula se ve «Calculando tu cuota» y después la cuota, con la nota', async () => {
    const response = pending<ReturnType<typeof installmentOf>>();
    preview.mockReset().mockReturnValueOnce(response.promise);
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Visa Bancolombia/ }));
    await empty();

    expect(screen.getByLabelText(TEXT.calculating)).toBeOnTheScreen();
    expect(screen.queryByText('Cuota estimada')).toBeNull();
    await act(async () => response.resolvePromise(installmentOf(119802.1331718775, '2027-11')));

    expect(screen.queryByLabelText(TEXT.calculating)).toBeNull();
    // La sección de la tarjeta y el resumen (CA-154) muestran la cuota y la nota: dos veces cada una.
    expect(screen.getAllByText('Cuota estimada')).toHaveLength(2);
    expect(inSection('Cuota estimada')).toBe(1);
    expect(screen.getAllByText(INSTALLMENT_NOTE)).toHaveLength(2);
    expect(inSection(INSTALLMENT_NOTE)).toBe(1);
  });

  it('CA-RNF05-152 con 12 cuotas la cuota estimada sale en pesos enteros, tal como la calcula el backend', async () => {
    await onCard12();

    expect(screen.getByText('$ 119.802 x 12')).toBeOnTheScreen();
  });

  it('CA-RNF05-152 si el cálculo falla avisa con «Reintentar», que lo pide de nuevo, y no deja guardar', async () => {
    preview.mockReset().mockRejectedValueOnce(new ApiError(500, 'x'));
    preview.mockResolvedValue(installmentOf(119802.13, '2027-11'));
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Visa Bancolombia/ }));
    await empty();

    expect(await screen.findByText(TEXT.errorInstallment)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.press(button('Reintentar'));
    await empty();

    expect(preview).toHaveBeenCalledTimes(2);
    expect(await screen.findAllByText('Cuota estimada')).toHaveLength(2);
    expect(inSection('Cuota estimada')).toBe(1);
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
  });

  it('CA-RNF05-152 con 1 cuota y una tarjeta sin interés en la cuota única dice que es pago único, sin cuota estimada', async () => {
    preview
      .mockReset()
      .mockResolvedValue(
        installmentOf(1254700, '2026-11', { interestFreeSingleInstallment: true }),
      );
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Amex/ }));
    await wait(400);

    // En la sección de la tarjeta: el aviso de pago único y ninguna «Cuota estimada».
    expect(inOrder(['Método de pago', TEXT.paymentSingle, 'Fecha', 'Resumen'])).toEqual([
      'Método de pago',
      TEXT.paymentSingle,
      'Fecha',
      'Resumen',
    ]);
    expect(inSection('Cuota estimada')).toBe(0);
    // El resumen sí trae su fila «Cuota estimada», igual que el móvil (CA-RF27-F18): una sola vez, la suya.
    expect(screen.getAllByText('Cuota estimada')).toHaveLength(1);
    expect(inSummary(['Cuota estimada', '$ 1.254.700'])).toEqual(['Cuota estimada', '$ 1.254.700']);
  });
});

describe('Registro en escritorio con tarjeta: guardar la compra', () => {
  it('CA-RNF05-153 «Guardar» exige tarjeta, cuotas válidas y la cuota estimada a la vista', async () => {
    await showForm();
    await fillIn(MILLION, 'Alimentación', 'Tarjeta crédito');
    expect(save()).toBeDisabled();

    // La primera estimación sale de inmediato: mientras no llega, «Guardar» sigue deshabilitado.
    const first = pending<ReturnType<typeof installmentOf>>();
    preview.mockReset().mockReturnValueOnce(first.promise);
    preview.mockResolvedValue(installmentOf(119802.1331718775, '2027-11'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Visa Bancolombia/ }));
    await empty();
    expect(preview).toHaveBeenCalledTimes(1);
    expect(save()).toBeDisabled();
    await act(async () => first.resolvePromise(installmentOf(119802.1331718775, '2027-11')));
    expect(save()).toBeEnabled();

    await fireEvent.press(chip('6 cuotas'));
    expect(save()).toBeDisabled();
    await wait(400);
    expect(save()).toBeEnabled();

    await fireEvent.press(chip('Otra'));
    await fireEvent.changeText(screen.getByLabelText('Número de cuotas'), '0');
    await wait(400);
    expectAmount(amountField(), '$ 1.254.700,00');
    expect(save()).toBeDisabled();
    await fireEvent.press(save());
    expect(buy).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('CA-RNF05-153 con valor 0 «Guardar» está deshabilitado aunque la tarjeta y las cuotas estén bien', async () => {
    await onCard();

    await writeAmount('0');
    await wait(400);

    expect(save()).toBeDisabled();
    await fireEvent.press(save());
    expect(buy).not.toHaveBeenCalled();
  });

  it('CA-RNF05-169 con una tarjeta sin interés y 1 cuota «Guardar» se habilita y se guarda a 1 cuota', async () => {
    preview
      .mockReset()
      .mockResolvedValue(
        installmentOf(1254700, '2026-11', { interestFreeSingleInstallment: true }),
      );
    buy.mockResolvedValue(
      purchaseOf({
        cardId: AMEX_ID,
        installments: 1,
        installment: 1254700,
        firstPayment: '2026-11',
        lastPaymentMonth: '2026-11',
        interestFreeSingleInstallment: true,
      }),
    );
    await showForm();
    await writeAmount(MILLION);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta crédito'));
    await fireEvent.press(await screen.findByRole('button', { name: /^Amex/ }));
    await wait(400);
    expect(inOrder(['Método de pago', TEXT.paymentSingle])).toEqual([
      'Método de pago',
      TEXT.paymentSingle,
    ]);
    expect(save()).toBeEnabled();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(buy.mock.calls[0][0]).toBe(AMEX_ID);
    expect(buy.mock.calls[0][1]).toMatchObject({ installments: 1, firstPayment: '2026-11' });
    expect(screen.getByText(/con Amex, en 1 cuota/)).toBeOnTheScreen();
  });

  it('CA-RNF05-154 el resumen suma las filas de la tarjeta y la nota de la cuota', async () => {
    await onCard12();

    const rows = [
      'Valor',
      '$ 1.254.700',
      'Categoría',
      'Alimentación',
      'Método',
      'Tarjeta crédito',
      'Tarjeta',
      'Visa Bancolombia',
      'Cuotas',
      '12 cuotas',
      'Cuota estimada',
      '$ 119.802',
      'Primer pago',
      'diciembre 2026',
      'Último pago',
      'noviembre 2027',
      'Fecha',
      'Hoy',
    ];
    expect(inSummary(rows)).toEqual(rows);
    expect(screen.getAllByText(INSTALLMENT_NOTE).length).toBeGreaterThan(0);
  });

  it('CA-RNF05-155 una compra se envía como compra con tarjeta, con el cuerpo de hoy y una clave UUID, no como movimiento', async () => {
    await onCard12();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(buy).toHaveBeenCalledWith(
      VISA_ID,
      {
        description: 'Alimentación',
        categoryId: 'cat-1',
        value: 1254700,
        installments: 12,
        firstPayment: '2026-12',
        date: '2026-11-19',
      },
      expect.stringMatching(UUID),
    );
    expect(Object.keys(buy.mock.calls[0][1]).sort()).toEqual([
      'categoryId',
      'date',
      'description',
      'firstPayment',
      'installments',
      'value',
    ]);
    expect(create).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        'Registramos tu compra de $ 1.254.700 en Alimentación con Visa Bancolombia, a 12 cuotas de $ 119.802.',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RNF05-155 con nota la descripción es la nota sin espacios sobrantes', async () => {
    await onCard12();

    await fireEvent.changeText(noteField(), '  Nevera nueva  ');
    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(buy.mock.calls[0][1].description).toBe('Nevera nueva');
  });

  it('CA-RNF05-168 una nota de solo espacios en una compra usa el nombre de la categoría como descripción, también con una personal', async () => {
    await onCard12('Mascotas');

    await fireEvent.changeText(noteField(), '    ');
    expect(inSummary(['Categoría', 'Mascotas'])).toEqual(['Categoría', 'Mascotas']);
    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(buy.mock.calls[0][1]).toMatchObject({ description: 'Mascotas', categoryId: 'cat-3' });
    expect(screen.getByText(/en Mascotas con Visa Bancolombia/)).toBeOnTheScreen();
  });

  it('CA-RNF05-155 con «Ayer» la fecha es la de ayer', async () => {
    await onCard12();

    await fireEvent.press(chip('Ayer'));
    await fireEvent.press(save());

    await screen.findByText('¡Listo!');
    expect(buy.mock.calls[0][1].date).toBe('2026-11-18');
  });

  it('CA-RNF05-156 dos toques en «Guardar» envían una sola compra y el botón queda deshabilitado mientras guarda', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buy.mockReturnValueOnce(response.promise);
    await onCard12();
    const saveButton = save();

    await tapTwice(saveButton);

    expect(buy).toHaveBeenCalledTimes(1);
    expect(saveButton).toBeDisabled();
    await act(async () => response.resolvePromise(purchaseOf()));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'x'), TEXT.errorPurchase],
    ['un 409 en proceso', withCode(409, 'IDEMPOTENCY_IN_PROGRESS'), TEXT.processingPurchase],
    ['sin conexión', new NetworkError(), /No hay conexión con el servidor/],
  ])(
    'CA-RNF05-156 con %s avisa sobre los botones y el formulario queda como estaba',
    async (_case, error, message) => {
      await failOnce(error);

      await expectInWindow(message);
      expect(chip('12 cuotas', true)).toBeOnTheScreen();
      expect(chip(/^Visa Bancolombia/, true)).toBeOnTheScreen();
      expect(save()).toBeEnabled();
      expect(screen.queryByText('¡Listo!')).toBeNull();
    },
  );

  it('CA-RNF05-156 si la tarjeta ya no existe avisa sin pedir volver atrás, borra la tarjeta elegida y no deja guardar', async () => {
    await failOnce(withCode(404, 'CARD_NOT_FOUND'));

    await expectInWindow(CARD_GONE);
    expect(flat()).not.toMatch(/Vuelve atrás/);
    expect(screen.queryByRole('button', { name: /^Visa Bancolombia/, selected: true })).toBeNull();
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.press(chip(/^Amex/));
    await wait(400);
    expect(save()).toBeEnabled();
  });

  it('CA-RNF05-156 si la categoría ya no existe avisa sin pedir volver atrás, borra la categoría elegida y no deja guardar', async () => {
    await failOnce(withCode(404, 'CATEGORY_NOT_FOUND'));

    await expectInWindow(CATEGORY_GONE);
    expect(flat()).not.toMatch(/Vuelve atrás/);
    expect(screen.queryByRole('button', { name: 'Alimentación', selected: true })).toBeNull();
    expect(chip(/^Visa Bancolombia/, true)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.press(chip('Transporte'));
    expect(save()).toBeEnabled();
  });

  it('CA-RNF05-156 reintentar sin cambiar nada usa la misma clave; si cambian las cuotas, otra', async () => {
    await failOnce(new ApiError(500, 'x'));
    await dismissWindow();

    await fireEvent.press(save());
    await screen.findByText('¡Listo!');

    expect(buy).toHaveBeenCalledTimes(2);
    expect(keyOf(1)).toBe(keyOf(0));
    expect(buy.mock.calls[1][1]).toEqual(buy.mock.calls[0][1]);
  });

  it('CA-RNF05-156 si tras un rechazo claro cambian las cuotas, la nueva solicitud lleva otra clave', async () => {
    await failOnce(new ApiError(400, 'x', 'VALIDATION_ERROR'));
    await dismissWindow();

    await fireEvent.press(chip('6 cuotas'));
    await wait(400);
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');

    expect(keyOf(1)).toMatch(UUID);
    expect(keyOf(1)).not.toBe(keyOf(0));
    expect(buy.mock.calls[1][1].installments).toBe(6);
  });

  it.each([
    ['la tarjeta', async () => fireEvent.press(chip(/^Amex/))],
    ['el valor', async () => writeAmount('2000000')],
    ['el mes', async () => fireEvent.press(chip('Mes siguiente'))],
    ['la nota', async () => fireEvent.changeText(noteField(), 'otra')],
    ['la categoría', async () => fireEvent.press(chip('Mascotas'))],
  ])(
    'CA-RNF05-167 si tras un rechazo claro cambia %s, la nueva compra lleva otra clave',
    async (_what, change) => {
      await failOnce(new ApiError(400, 'x', 'VALIDATION_ERROR'));
      await dismissWindow();

      await change();
      await wait(400);
      await fireEvent.press(save());

      expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
      expect(buy).toHaveBeenCalledTimes(2);
      expect(keyOf(1)).toMatch(UUID);
      expect(keyOf(1)).not.toBe(keyOf(0));
    },
  );

  it('CA-RNF05-167 con una clave que el backend ya usó para otra cosa, el siguiente intento de la compra lleva otra', async () => {
    await failOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await dismissWindow();

    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(keyOf(1)).toMatch(UUID);
    expect(keyOf(1)).not.toBe(keyOf(0));
  });

  it('CA-RNF05-167 si tras un rechazo claro con tarjeta se cambia a «Efectivo», se guarda un movimiento con otra clave y sin tarjeta ni cuotas', async () => {
    await failOnce(new ApiError(400, 'x', 'VALIDATION_ERROR'));
    await dismissWindow();

    await fireEvent.press(chip('Efectivo'));
    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][1]).toMatch(UUID);
    expect(create.mock.calls[0][1]).not.toBe(keyOf(0));
    expect(create.mock.calls[0][0]).not.toHaveProperty('cardId');
    expect(create.mock.calls[0][0]).not.toHaveProperty('installments');
    expect(create.mock.calls[0][0]).not.toHaveProperty('firstPayment');
    expect(create.mock.calls[0][0]).toMatchObject({ paymentMethod: 'CASH', amount: 1254700 });
  });

  it('CA-RNF05-162 mientras guarda la compra no se puede cambiar la tarjeta, las cuotas, el mes ni el valor', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buy.mockReturnValueOnce(response.promise);
    await onCard12();
    await fireEvent.press(save());

    await fireEvent.press(chip('6 cuotas'));
    await fireEvent.press(chip(/^Amex/));
    await fireEvent.press(chip('Mes anterior'));
    await fireEvent.press(chip('Mascotas'));
    await writeAmount('2000000');
    await fireEvent.changeText(noteField(), 'otra');
    await wait(400);

    expect(chip('12 cuotas', true)).toBeOnTheScreen();
    expect(chip(/^Visa Bancolombia/, true)).toBeOnTheScreen();
    expect(inSection('diciembre 2026')).toBe(1);
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    expectAmount(amountField(), '$ 1.254.700,00');
    expect(save()).toBeDisabled();
    expect(button('Cancelar')).toBeDisabled();
    await act(async () => response.resolvePromise(purchaseOf()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(buy.mock.calls[0][0]).toBe(VISA_ID);
    expect(buy.mock.calls[0][1]).toMatchObject({
      installments: 12,
      firstPayment: '2026-12',
      value: 1254700,
      categoryId: 'cat-1',
    });
    expect(
      screen.getByText(
        /Registramos tu compra de \$ 1\.254\.700 en Alimentación con Visa Bancolombia, a 12 cuotas/,
      ),
    ).toBeOnTheScreen();
  });
});

describe('Registro en escritorio con tarjeta: guardar es a prueba de cambios', () => {
  it('CA-RNF05-172 mientras guarda la compra, activar un control por su propia acción no cambia nada y no navega', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buy.mockReturnValueOnce(response.promise);
    await onCard12();
    const estimates = preview.mock.calls.length;
    await fireEvent.press(save());

    for (const name of [
      '6 cuotas',
      'Otra',
      'Mes anterior',
      'Mes siguiente',
      'Mascotas',
      'Efectivo',
      'Ayer',
      'Otra fecha',
      '+ Ingreso',
    ])
      await activate(chip(name), 'onPress');
    await activate(chip(/^Amex/), 'onPress');
    await activate(noteField(), 'onChangeText', 'otra cosa');
    await activate(amountField(), 'onChangeText', '2000000');
    await wait(400);

    expect(chip('12 cuotas', true)).toBeOnTheScreen();
    expect(chip(/^Visa Bancolombia/, true)).toBeOnTheScreen();
    expect(chip('Tarjeta crédito', true)).toBeOnTheScreen();
    expect(chip('Alimentación', true)).toBeOnTheScreen();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    expect(inSection('diciembre 2026')).toBe(1);
    expectAmount(amountField(), '$ 1.254.700,00');
    expect(noteField()).toHaveDisplayValue('');
    expect(preview).toHaveBeenCalledTimes(estimates);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(buy).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise(purchaseOf()));
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
  });

  it('CA-RNF05-174 la confirmación de la compra dice lo que se envió aunque se intente cambiar la tarjeta, las cuotas, el valor y la categoría', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buy.mockReturnValueOnce(response.promise);
    await onCard12();
    await fireEvent.press(save());

    await activate(chip(/^Amex/), 'onPress');
    await activate(chip('6 cuotas'), 'onPress');
    await activate(amountField(), 'onChangeText', '2000000');
    await activate(chip('Mascotas'), 'onPress');
    await wait(400);
    await act(async () => response.resolvePromise(purchaseOf()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).toHaveBeenCalledTimes(1);
    expect(buy.mock.calls[0][0]).toBe(VISA_ID);
    expect(buy.mock.calls[0][1]).toEqual({
      description: 'Alimentación',
      categoryId: 'cat-1',
      value: 1254700,
      installments: 12,
      firstPayment: '2026-12',
      date: '2026-11-19',
    });
    expect(
      screen.getByText(
        'Registramos tu compra de $ 1.254.700 en Alimentación con Visa Bancolombia, a 12 cuotas de $ 119.802.',
      ),
    ).toBeOnTheScreen();
    expect(create).not.toHaveBeenCalled();
  });

  it('CA-RNF05-176 «Guardar» de la compra se anuncia ocupado mientras guarda y deja de estarlo cuando termina', async () => {
    const response = pending<ReturnType<typeof purchaseOf>>();
    buy.mockReturnValueOnce(response.promise);
    await onCard12();
    expect(save()).not.toBeBusy();

    await fireEvent.press(save());
    expect(save()).toBeBusy();

    await act(async () => response.rejectPromise(new ApiError(500, 'x')));
    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    await dismissWindow();
    expect(save()).not.toBeBusy();
    expect(save()).toBeEnabled();
  });
});

describe('Registro en escritorio con tarjeta: cambiar de método', () => {
  it('CA-RNF05-157 cambiar de «Tarjeta crédito» a otro método oculta lo de la tarjeta y se guarda como movimiento normal', async () => {
    await onCard12();

    await fireEvent.press(chip('Efectivo'));

    for (const title of [CARD_TITLE, INSTALLMENTS_TITLE, MONTH_TITLE])
      expect(screen.queryByText(title)).toBeNull();
    expect(screen.queryByText('Cuota estimada')).toBeNull();
    expect(screen.queryByText('Primer pago')).toBeNull();
    expect(save()).toBeEnabled();
    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toEqual({
      type: 'EXPENSE',
      amount: 1254700,
      date: '2026-11-19',
      categoryId: 'cat-1',
      paymentMethod: 'CASH',
    });
    expect(buy).not.toHaveBeenCalled();
    expect(
      screen.getByText('Registramos tu egreso de $ 1.254.700 en Alimentación.'),
    ).toBeOnTheScreen();
  });

  it('CA-RNF05-157 al volver a «Tarjeta crédito» no queda elegida la tarjeta de antes y no se puede guardar', async () => {
    await onCard12();
    await fireEvent.press(chip('Efectivo'));

    await fireEvent.press(chip('Tarjeta crédito'));

    expect(await screen.findByRole('button', { name: /^Visa Bancolombia/ })).toBeOnTheScreen();
    expect(chip(/^Visa Bancolombia/, false)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
  });

  it('CA-RNF05-161 al cambiar de tipo con la misma pantalla el formulario se reinicia por completo y nunca se envía lo anterior', async () => {
    await onCard12();
    await fireEvent.changeText(noteField(), 'Nevera');
    mockParams = { type: 'INCOME' };

    await screen.rerender(<NewTransaction />);

    expect(await screen.findByRole('button', { name: 'Salario' })).toBeOnTheScreen();
    expect(amountField()).toHaveDisplayValue('');
    expect(noteField()).toHaveDisplayValue('');
    expect(chip('Salario', false)).toBeOnTheScreen();
    expect(hasChip('Alimentación')).toBe(false);
    expect(hasChip('Tarjeta crédito')).toBe(false);
    expect(chip('Efectivo', false)).toBeOnTheScreen();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    expect(screen.queryByText(CARD_TITLE)).toBeNull();
    expect(save()).toBeDisabled();
    await fireEvent.press(save());
    expect(buy).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();

    await fillIn('1000000', 'Salario', 'Transferencia');
    await fireEvent.press(save());

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(buy).not.toHaveBeenCalled();
    expect(create.mock.calls[0][0]).toEqual({
      type: 'INCOME',
      amount: 1000000,
      date: '2026-11-19',
      categoryId: 'cat-9',
      paymentMethod: 'TRANSFER',
    });
  });
});

describe('Registro en móvil con tarjeta: no cambia', () => {
  it('CA-RNF05-158 en móvil «Tarjeta crédito» sigue llevando al paso de la tarjeta, sin sección en el formulario', async () => {
    setWidth(MOBILE);
    await render(<NewTransaction />);
    await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), MILLION);
    await fireEvent.press(screen.getByText('Siguiente'));
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));

    expect(await screen.findByText(CARD_TITLE)).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: '+ Agregar tarjeta' })).toBeOnTheScreen();
    expect(screen.getByText('Tarjeta de crédito')).toBeOnTheScreen();
    expect(screen.queryByText(INSTALLMENTS_TITLE)).toBeNull();
  });
});
