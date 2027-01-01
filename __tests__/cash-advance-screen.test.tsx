import CashAdvance from '@/app/cash-advance';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  createCard,
  listCards,
  getInstallmentPreview,
  createCashAdvance,
  createPurchase,
  type InstallmentPreview,
  type Card,
} from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  cashAdvanceToInstallments,
  cashAdvanceToTheSummary,
  cashAdvanceToCards,
} from './helpers/cash-advance';
import {
  AMEX_T,
  back,
  fieldInstallments,
  installmentOf,
  leaveClock,
  selectInstallments,
  wait,
  toDate,
  toSummary,
  hasCalculating,
  hasEstimate,
  monthNext,
  OPTION,
  flat,
  next,
  TECHNICAL,
  TEXT,
  TYPE_CASH_ADVANCE,
  useClock,
  empty,
  VISA_ID,
  VISA_T,
} from './helpers/card-purchase';
import { createServerOfCards } from './helpers/cards-data';
import { button, pending, NETWORK, UUID, backFromSheet } from './helpers/cards';
import { expectAmount } from './helpers/amount';

// Pantalla del avance en efectivo, los pasos hasta el resumen (criteria/05-compra-con-tarjeta.md, CA-RF28-F03 a F07
// y F16). El backend se simula en el borde de los adaptadores; hoy es el 19 de noviembre de 2026.
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({}),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
  createCashAdvance: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const listMock = jest.mocked(listCards);
const createMock = jest.mocked(createCard);
const installmentPreview = jest.mocked(getInstallmentPreview);
const advance = jest.mocked(createCashAdvance);
const buy = jest.mocked(createPurchase);
const transaction = jest.mocked(createTransaction);

const option = (text: string) => screen.getByRole('button', { name: text });
const calls = () => installmentPreview.mock.calls.length;
const lastCall = () => installmentPreview.mock.calls[installmentPreview.mock.calls.length - 1];
const nothingSent = () => {
  expect(advance).not.toHaveBeenCalled();
  expect(buy).not.toHaveBeenCalled();
  expect(transaction).not.toHaveBeenCalled();
};

beforeEach(() => {
  useClock();
  mockBack.mockClear();
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  createMock.mockReset();
  installmentPreview.mockReset().mockResolvedValue(installmentOf(500000, '2026-11'));
  advance.mockReset();
  buy.mockReset();
  transaction.mockReset();
});

afterEach(() => {
  leaveClock();
});

describe('Avance en efectivo: el valor', () => {
  it('CA-RF28-F03 empieza por el valor: título, "1 de 5", la pregunta, el campo del monto y "Siguiente" apagado mientras esté vacío o en cero', async () => {
    await render(<CashAdvance />);

    expect(screen.getByText('Avance en efectivo')).toBeOnTheScreen();
    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expect(screen.getByText('¿Cuánto dinero necesitas?')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
    expect(next()).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '0');
    expect(next()).toBeDisabled();
    await fireEvent.press(next());
    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expect(listMock).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 500.000,00');
    expect(next()).toBeEnabled();
  });

  it('CA-RF28-F03 el campo solo acepta dígitos', async () => {
    await render(<CashAdvance />);

    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '12a.3b00');

    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 123,00');
  });

  it('CA-RF28-F03 el botón "Cerrar" vuelve a la pantalla anterior sin enviar nada', async () => {
    await render(<CashAdvance />);
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');

    await fireEvent.press(screen.getByLabelText('Cerrar'));

    expect(mockBack).toHaveBeenCalledTimes(1);
    nothingSent();
  });

  it('CA-RF28-F03 con un valor, "Siguiente" lleva a elegir la tarjeta (paso 2 de 5)', async () => {
    await cashAdvanceToCards();

    expect(screen.getByText('2 de 5')).toBeOnTheScreen();
    expect(screen.getByText('Avance en efectivo')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cuánto dinero necesitas?')).toBeNull();
  });
});

describe('Avance en efectivo: elegir la tarjeta', () => {
  it('CA-RF28-F04 pregunta "¿Con cuál tarjeta necesitas el avance?" y muestra una opción por tarjeta con su nombre y su tasa', async () => {
    await cashAdvanceToCards();

    expect(screen.getByText('¿Con cuál tarjeta necesitas el avance?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: OPTION.amex })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: OPTION.visa })).toBeOnTheScreen();
    expect(button('+ Agregar tarjeta')).toBeOnTheScreen();
    expect(button('Atrás')).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it('CA-RF28-F04 mientras no responde la lista solo se ve el indicador y "Atrás"', async () => {
    const load = pending<Card[]>();
    listMock.mockReturnValue(load.promise);
    await render(<CashAdvance />);
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');
    await fireEvent.press(next());

    expect(await screen.findByLabelText(TEXT.loadingCards)).toBeOnTheScreen();
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: '+ Agregar tarjeta' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Atrás')).toBeOnTheScreen();

    await act(async () => load.resolvePromise([AMEX_T]));

    expect(await screen.findByRole('button', { name: OPTION.amex })).toBeOnTheScreen();
  });

  it.each([
    ['un error del servidor', new ApiError(500, 'x'), TEXT.errorCards],
    ['no hay conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF28-F04 cuando %s avisa y "Reintentar" vuelve a consultar',
    async (_case, failure, message) => {
      listMock.mockRejectedValueOnce(failure);
      await render(<CashAdvance />);
      await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '50000000');
      await fireEvent.press(next());

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(message);

      await fireEvent.press(button('Reintentar'));

      expect(await screen.findByRole('button', { name: OPTION.visa })).toBeOnTheScreen();
      expect(listMock).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF28-F04 sin tarjetas invita a agregar la primera', async () => {
    listMock.mockResolvedValue([]);

    await cashAdvanceToCards();

    expect(screen.getByText(TEXT.withoutCards)).toBeOnTheScreen();
    expect(button('+ Agregar tarjeta')).toBeOnTheScreen();
  });

  it('CA-RF28-F04 "+ Agregar tarjeta" abre la hoja "Nueva tarjeta" sin salir del avance, y al crearla aparece como una opción más', async () => {
    const server = createServerOfCards([AMEX_T, VISA_T]);
    listMock.mockImplementation(server.listMock);
    createMock.mockImplementation(server.createMock);
    await cashAdvanceToCards();

    await fireEvent.press(button('+ Agregar tarjeta'));
    await screen.findByText('Nueva tarjeta');
    await fireEvent.press(backFromSheet('Nueva tarjeta'));
    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    expect(createMock).not.toHaveBeenCalled();

    await fireEvent.press(button('+ Agregar tarjeta'));
    await screen.findByText('Nueva tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Alias'), 'Nu');
    await fireEvent.changeText(screen.getByLabelText('Tasa de interés E.A.'), '20');
    await fireEvent.press(button('Guardar tarjeta'));

    expect(await screen.findByRole('button', { name: 'Nu, Tasa 20 % E.A.' })).toBeOnTheScreen();
    expect(screen.getByText('¿Con cuál tarjeta necesitas el avance?')).toBeOnTheScreen();
    expect(createMock).toHaveBeenCalledWith(
      { name: 'Nu', effectiveAnnualRate: 0.2, interestFreeSingleInstallment: false },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF28-F04 "Atrás" vuelve al valor, conservado, y tocar una tarjeta avanza a las cuotas (paso 3 de 5)', async () => {
    await cashAdvanceToCards();

    await fireEvent.press(button('Atrás'));

    expect(await screen.findByText('¿Cuánto dinero necesitas?')).toBeOnTheScreen();
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 500.000,00');

    await fireEvent.press(next());
    await screen.findByRole('button', { name: OPTION.visa });
    await fireEvent.press(button(OPTION.visa));

    expect(await screen.findByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    nothingSent();
  });
});

describe('Avance en efectivo: cuotas, mes del primer pago y cuota estimada', () => {
  it('CA-RF28-F05 muestra el título "Avance en efectivo", las cuotas 1, 3, 6, 12 y "Otra", el mes del primer pago desde hoy y pide la cuota una vez con el valor del avance', async () => {
    await cashAdvanceToInstallments();

    expect(screen.getByText('Avance en efectivo')).toBeOnTheScreen();
    expect(screen.queryByText('Tarjeta de crédito')).toBeNull();
    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    for (const text of ['1 cuota', '3 cuotas', '6 cuotas', '12 cuotas', 'Otra']) {
      expect(option(text)).toBeOnTheScreen();
    }
    expect(option('1 cuota')).toBeSelected();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(installmentPreview).toHaveBeenCalledTimes(1);
    expect(installmentPreview).toHaveBeenCalledWith(VISA_ID, {
      value: 500000,
      installments: 1,
      firstPayment: '2026-11',
    });
  });

  it('CA-RF28-F05 con 6 cuotas y la cuota 89741,0851 ve "$ 89.741 x 6" con la nota', async () => {
    installmentPreview.mockImplementation(async (_id, { installments }) =>
      installments === 6 ? installmentOf(89741.0851, '2027-05') : installmentOf(500000, '2026-11'),
    );
    await cashAdvanceToInstallments();

    await selectInstallments(6);

    expect(flat()).toContain('$ 89.741 x 6');
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
  });

  it('CA-RF28-F05 al cambiar las cuotas espera 400 ms y consulta una sola vez; al cambiar el mes también', async () => {
    await cashAdvanceToInstallments();

    await fireEvent.press(option('6 cuotas'));
    await wait(399);
    expect(calls()).toBe(1);
    expect(hasCalculating()).toBe(true);
    expect(next()).toBeDisabled();
    await wait(1);
    expect(calls()).toBe(2);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 500000, installments: 6, firstPayment: '2026-11' },
    ]);

    await monthNext();
    await wait(399);
    expect(calls()).toBe(2);
    await wait(1);
    expect(calls()).toBe(3);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 500000, installments: 6, firstPayment: '2026-12' },
    ]);
  });

  it('CA-RF28-F05 "Otra" pide un número de 1 a 60: con 61 avisa y no consulta; con 60 consulta', async () => {
    await cashAdvanceToInstallments();
    await fireEvent.press(option('Otra'));

    await fireEvent.changeText(fieldInstallments(), '61');
    await wait(1000);

    expect(screen.getByText(TEXT.rangeInstallments)).toBeOnTheScreen();
    expect(next()).toBeDisabled();
    expect(calls()).toBe(1);

    await fireEvent.changeText(fieldInstallments(), '60');
    await wait(400);

    expect(screen.queryByText(TEXT.rangeInstallments)).toBeNull();
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 500000, installments: 60, firstPayment: '2026-11' },
    ]);
  });

  it('CA-RF28-F05 si la cuota estimada falla avisa y "Reintentar" consulta de nuevo; sin estimación no se avanza', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(500, 'x'));
    await cashAdvanceToInstallments();

    expect(screen.getByText(TEXT.errorInstallment)).toBeOnTheScreen();
    expect(next()).toBeDisabled();
    await fireEvent.press(next());
    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();

    await fireEvent.press(button('Reintentar'));

    expect(calls()).toBe(2);
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(next()).toBeEnabled();
  });

  it('CA-RF28-F05 una respuesta atrasada de otras cuotas no pisa la actual', async () => {
    await cashAdvanceToInstallments();
    const of6 = pending<InstallmentPreview>();
    const of12 = pending<InstallmentPreview>();
    installmentPreview.mockReturnValueOnce(of6.promise).mockReturnValueOnce(of12.promise);
    await fireEvent.press(option('6 cuotas'));
    await wait(400);
    await fireEvent.press(option('12 cuotas'));
    await wait(400);

    await act(async () => of12.resolvePromise(installmentOf(50000, '2027-11')));
    await act(async () => of6.resolvePromise(installmentOf(99999, '2027-05')));

    expect(flat()).toContain('$ 50.000 x 12');
    expect(flat()).not.toContain('99.999');
    expect(hasEstimate()).toBe(true);
  });

  it('CA-RF28-F05 con 1 cuota y la cuota única sin interés explica el pago único', async () => {
    installmentPreview.mockResolvedValue(
      installmentOf(500000, '2026-11', {
        interestFreeSingleInstallment: true,
        appliedEffectiveAnnualRate: 0.2421,
      }),
    );
    await cashAdvanceToInstallments(OPTION.amex);

    expect(screen.getByText(TEXT.paymentSingle)).toBeOnTheScreen();
    expect(hasEstimate()).toBe(false);
  });
});

describe('Avance en efectivo: fecha, nota y resumen', () => {
  it('CA-RF28-F06 la fecha es la de siempre: paso 4 de 5, "Hoy" elegida, "Ayer" y "Otra fecha", "Atrás" y "Siguiente"', async () => {
    await cashAdvanceToInstallments();
    await toDate();

    expect(screen.getByText('¿Cuándo fue?')).toBeOnTheScreen();
    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Hoy' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Ayer' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Otra fecha' })).toBeOnTheScreen();
    expect(back()).toBeOnTheScreen();
    expect(next()).toBeOnTheScreen();
  });

  it('CA-RF28-F07 la nota opcional y el resumen: valor, tarjeta, cuotas, cuota estimada, primer y último pago, fecha, la nota del extracto y la aclaración del dinero recibido; sin categoría ni método', async () => {
    await cashAdvanceToTheSummary();

    expect(screen.getByText('¿Quieres agregar una nota?')).toBeOnTheScreen();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    const text = flat();
    expect(text).toContain('Valor $ 500.000');
    expect(text).toContain('Tarjeta Visa Bancolombia');
    expect(text).toContain('Cuotas 6 cuotas');
    expect(text).toContain('Cuota estimada $ 89.741');
    expect(text).toContain('Primer pago diciembre 2026');
    expect(text).toContain('Último pago mayo 2027');
    expect(text).toContain('Fecha Hoy');
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.borrowedMoney)).toBeOnTheScreen();
    expect(text).not.toMatch(/Categoría/);
    expect(text).not.toMatch(/Método/);
  });

  it('CA-RF28-F07 la fecha del resumen es la elegida', async () => {
    await cashAdvanceToTheSummary({ yesterday: true });

    expect(flat()).toContain('Fecha Ayer');
  });
});

describe('Avance en efectivo: lenguaje y accesibilidad', () => {
  it('CA-RF28-F16 los pasos y el resumen hablan de avance, dinero recibido, tarjeta, cuotas, sin términos técnicos', async () => {
    installmentPreview.mockResolvedValue(installmentOf(89741.0851, '2027-05'));
    await cashAdvanceToCards();
    expect(flat()).not.toMatch(TECHNICAL);
    await fireEvent.press(button(OPTION.visa));
    await screen.findByText('¿Cuántas cuotas?');
    await empty();
    expect(flat()).not.toMatch(TECHNICAL);
    await selectInstallments(6);
    expect(flat()).not.toMatch(TECHNICAL);
    await toDate();
    await toSummary();

    expect(flat()).not.toMatch(TECHNICAL);
    expect(flat()).not.toMatch(TYPE_CASH_ADVANCE);
    expect(flat()).toMatch(/dinero recibido/);
    expect(flat()).toMatch(/Avance en efectivo/);
  });

  it('CA-RF28-F16 las opciones de cuotas, el campo y el selector del mes se anuncian como en la compra, y los avisos como alerta', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(500, 'x'));
    await cashAdvanceToInstallments();

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorInstallment);
    expect(flat()).not.toMatch(TECHNICAL);
    expect(option('1 cuota')).toBeSelected();
    expect(option('3 cuotas')).not.toBeSelected();
    expect(option('Mes anterior')).toBeOnTheScreen();
    expect(option('Mes siguiente')).toBeOnTheScreen();
    await fireEvent.press(option('Otra'));
    expect(option('Otra')).toBeSelected();
    expect(screen.getByLabelText('Número de cuotas')).toBeOnTheScreen();
  });
});
