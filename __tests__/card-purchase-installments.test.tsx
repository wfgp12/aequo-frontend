import NewTransaction from '@/app/new-transaction';
import { listCategories } from '@/lib/api/categories';
import {
  listCards,
  getInstallmentPreview,
  createPurchase,
  type InstallmentPreview,
} from '@/lib/api/cards';
import { longDate } from '@/lib/utils/dates';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  AMEX_ID,
  AMEX_T,
  back,
  fieldInstallments,
  installmentOf,
  leaveClock,
  selectInstallments,
  isNumeric,
  wait,
  toInstallments,
  toDate,
  purchaseToSummary as toSummary,
  toCards,
  hasCalculating,
  hasEstimate,
  monthPrevious,
  monthNext,
  OPTION,
  flat,
  next,
  TEXT,
  useClock,
  VISA_ID,
  VISA_T,
  selectCard,
} from './helpers/card-purchase';

// Registro de un egreso con tarjeta, segunda parte: las cuotas, el mes del primer pago y la cuota estimada
// (criteria/05-compra-con-tarjeta.md, CA-RF26-F02 y F11 a F14, CA-RF27-F03 a F06). Hoy es el 19 de noviembre de
// 2026 (reloj simulado).
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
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
const installmentPreview = jest.mocked(getInstallmentPreview);
const buy = jest.mocked(createPurchase);
const categories = jest.mocked(listCategories);

const BY_INSTALLMENTS: Record<number, number> = {
  1: 1254700,
  3: 418233.5,
  6: 45000.4,
  12: 119802.1331718775,
};

const call = (n: number) => installmentPreview.mock.calls[n];
const lastCall = () => installmentPreview.mock.calls[installmentPreview.mock.calls.length - 1];
const optionOfInstallments = (text: string) => screen.getByRole('button', { name: text });

beforeEach(() => {
  useClock();
  categories.mockReset().mockResolvedValue([FOOD]);
  listMock.mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  buy.mockReset();
  installmentPreview
    .mockReset()
    .mockImplementation(async (_id, { installments }) =>
      installmentOf(BY_INSTALLMENTS[installments] ?? 5000),
    );
});

afterEach(() => {
  leaveClock();
});

async function reach(option = OPTION.visa, value?: string) {
  await render(<NewTransaction />);
  await toInstallments(option, value);
}

describe('Registro con tarjeta: encabezado de los pasos', () => {
  it('CA-RF26-F02 tarjeta y cuotas cuentan como el paso 3 de 5 con el título "Tarjeta de crédito"; la fecha es el 4 y la nota con el resumen, el 5', async () => {
    await render(<NewTransaction />);
    await toCards();

    expect(screen.getByText('Tarjeta de crédito')).toBeOnTheScreen();
    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    expect(screen.queryByText('Nuevo egreso')).toBeNull();

    await selectCard(OPTION.visa);

    expect(screen.getByText('Tarjeta de crédito')).toBeOnTheScreen();
    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Paso 3 de 5')).toBeOnTheScreen();

    await toDate();

    expect(screen.getByText('Nuevo egreso')).toBeOnTheScreen();
    expect(screen.getByText('4 de 5')).toBeOnTheScreen();

    await toSummary();

    expect(screen.getByText('Nuevo egreso')).toBeOnTheScreen();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
  });
});

describe('Cuotas: lo que contiene el paso', () => {
  it('CA-RF26-F11 muestra el título, la tarjeta con su tasa, las cuotas 1, 3, 6, 12 y "Otra" (con "1" elegida), el mes del primer pago, "Atrás" y "Siguiente"', async () => {
    await reach();

    expect(screen.getByText('Tarjeta de crédito')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia · Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    for (const text of ['1 cuota', '3 cuotas', '6 cuotas', '12 cuotas', 'Otra']) {
      expect(optionOfInstallments(text)).toBeOnTheScreen();
    }
    expect(optionOfInstallments('1 cuota')).toBeSelected();
    expect(optionOfInstallments('3 cuotas')).not.toBeSelected();
    expect(optionOfInstallments('Otra')).not.toBeSelected();
    expect(screen.getByText('¿En qué mes pagas la primera cuota?')).toBeOnTheScreen();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(back()).toBeOnTheScreen();
    expect(next()).toBeOnTheScreen();
    expect(screen.queryByLabelText('Número de cuotas')).toBeNull();
  });

  it('CA-RF26-F11 con otra tarjeta el subtítulo dice su nombre y su tasa', async () => {
    await reach(OPTION.amex);

    expect(screen.getByText('Amex · Tasa 24,21 % E.A.')).toBeOnTheScreen();
  });

  it('CA-RF26-F12 al tocar 3, 6 o 12 esa opción queda elegida y la anterior deja de estarlo', async () => {
    await reach();

    await fireEvent.press(optionOfInstallments('6 cuotas'));
    expect(optionOfInstallments('6 cuotas')).toBeSelected();
    expect(optionOfInstallments('1 cuota')).not.toBeSelected();

    await fireEvent.press(optionOfInstallments('3 cuotas'));
    expect(optionOfInstallments('3 cuotas')).toBeSelected();
    expect(optionOfInstallments('6 cuotas')).not.toBeSelected();

    await fireEvent.press(optionOfInstallments('12 cuotas'));
    expect(optionOfInstallments('12 cuotas')).toBeSelected();
    expect(optionOfInstallments('3 cuotas')).not.toBeSelected();
    expect(optionOfInstallments('1 cuota')).not.toBeSelected();
  });
});

describe('Cuotas: "Otra"', () => {
  it('CA-RF26-F13 "Otra" queda elegida, muestra el campo "Número de cuotas" vacío y numérico, deja "Siguiente" apagado y no pide ninguna cuota', async () => {
    await reach();
    expect(installmentPreview).toHaveBeenCalledTimes(1);

    await fireEvent.press(optionOfInstallments('Otra'));
    await wait(1000);

    expect(optionOfInstallments('Otra')).toBeSelected();
    expect(optionOfInstallments('1 cuota')).not.toBeSelected();
    expect(fieldInstallments().props.value ?? '').toBe('');
    expect(isNumeric(fieldInstallments())).toBe(true);
    expect(next()).toBeDisabled();
    expect(screen.queryByText(TEXT.rangeInstallments)).toBeNull();
    expect(installmentPreview).toHaveBeenCalledTimes(1);
  });

  it('CA-RF26-F13 el campo solo acepta dígitos y como máximo dos, y con "24" se pide la cuota de 24 cuotas', async () => {
    await reach();
    await fireEvent.press(optionOfInstallments('Otra'));

    await fireEvent.changeText(fieldInstallments(), '2a4');
    expect(fieldInstallments().props.value).toBe('24');

    await fireEvent.changeText(fieldInstallments(), '245');
    expect(fieldInstallments().props.value).toBe('24');

    await wait(400);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 24, firstPayment: '2026-11' },
    ]);
  });

  it.each(['0', '61', '99'])(
    'CA-RF26-F13 con "%s" avisa "Las cuotas van de 1 a 60." y "Siguiente" queda deshabilitado',
    async (text) => {
      await reach();
      await fireEvent.press(optionOfInstallments('Otra'));

      await fireEvent.changeText(fieldInstallments(), text);
      await wait(1000);

      expect(screen.getByText(TEXT.rangeInstallments)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.rangeInstallments);
      expect(next()).toBeDisabled();
      expect(installmentPreview).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['1', '60'])(
    'CA-RF26-F13 con "%s" es válido: sin aviso y se pide esa cantidad de cuotas',
    async (text) => {
      await reach();
      await selectInstallments(3);
      const before = installmentPreview.mock.calls.length;
      await fireEvent.press(optionOfInstallments('Otra'));

      await fireEvent.changeText(fieldInstallments(), text);
      await wait(400);

      expect(screen.queryByText(TEXT.rangeInstallments)).toBeNull();
      expect(installmentPreview).toHaveBeenCalledTimes(before + 1);
      expect(lastCall()).toEqual([
        VISA_ID,
        { value: 1254700, installments: Number(text), firstPayment: '2026-11' },
      ]);
      expect(next()).toBeEnabled();
    },
  );

  it('CA-RF26-F13 el aviso se va al corregir el número', async () => {
    await reach();
    await fireEvent.press(optionOfInstallments('Otra'));
    await fireEvent.changeText(fieldInstallments(), '61');
    expect(screen.getByText(TEXT.rangeInstallments)).toBeOnTheScreen();

    await fireEvent.changeText(fieldInstallments(), '6');

    expect(screen.queryByText(TEXT.rangeInstallments)).toBeNull();
  });

  it('CA-RF26-F13 al volver a tocar una opción fija esa queda elegida y el campo se oculta', async () => {
    await reach();
    await fireEvent.press(optionOfInstallments('Otra'));
    await fireEvent.changeText(fieldInstallments(), '24');

    await fireEvent.press(optionOfInstallments('12 cuotas'));

    expect(optionOfInstallments('12 cuotas')).toBeSelected();
    expect(optionOfInstallments('Otra')).not.toBeSelected();
    expect(screen.queryByLabelText('Número de cuotas')).toBeNull();
    expect(screen.queryByText(TEXT.rangeInstallments)).toBeNull();
  });
});

describe('Cuotas: mes del primer pago', () => {
  it('CA-RF26-F14 empieza en noviembre 2026 (el mes de hoy) y se mueve con "Mes siguiente" y "Mes anterior"', async () => {
    await reach();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();

    await monthNext();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('noviembre 2026')).toBeNull();

    await monthPrevious();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
  });

  it('CA-RF26-F14 puede ir hacia atrás y hacia adelante sin tope y cruza el año en los dos sentidos', async () => {
    await reach();

    await monthNext();
    await monthNext();
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    await monthNext(13);
    expect(screen.getByText('febrero 2028')).toBeOnTheScreen();

    await monthPrevious(15);
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    await monthPrevious(10);
    expect(screen.getByText('enero 2026')).toBeOnTheScreen();
    await monthPrevious();
    expect(screen.getByText('diciembre 2025')).toBeOnTheScreen();
  });

  it('CA-RF26-F14 lo que se envía es el mes como texto YYYY-MM, con el cero de los meses de un dígito', async () => {
    await reach();

    await monthNext();
    await wait(400);
    expect(lastCall()[1]).toEqual({ value: 1254700, installments: 1, firstPayment: '2026-12' });

    await monthNext();
    await wait(400);
    expect(lastCall()[1].firstPayment).toBe('2027-01');

    await monthPrevious(11);
    await wait(400);
    expect(lastCall()[1].firstPayment).toBe('2026-02');

    await monthPrevious(2);
    await wait(400);
    expect(lastCall()[1].firstPayment).toBe('2025-12');
  });

  it('CA-RF26-F14 al elegir una fecha de otro mes el mes del primer pago no cambia solo, ni al volver con "Atrás"', async () => {
    await reach();
    await monthNext();
    await wait(400);
    await toDate();

    await fireEvent.press(screen.getByText('Otra fecha'));
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    await fireEvent.press(screen.getByLabelText(longDate('2026-10-06')));
    await fireEvent.press(back());

    expect(await screen.findByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
  });
});

describe('Cuota estimada: cuándo se pide', () => {
  it('CA-RF27-F03 antes de las cuotas no se pide nada y al llegar se pide una sola vez con el valor, 1 cuota y el mes de hoy', async () => {
    await render(<NewTransaction />);
    await toCards();

    expect(installmentPreview).not.toHaveBeenCalled();

    await selectCard(OPTION.visa);

    expect(installmentPreview).toHaveBeenCalledTimes(1);
    expect(installmentPreview).toHaveBeenCalledWith(VISA_ID, {
      value: 1254700,
      installments: 1,
      firstPayment: '2026-11',
    });
    expect(Object.keys(call(0)[1]).sort()).toEqual(['firstPayment', 'installments', 'value']);
  });

  it('CA-RF27-F03 el valor y la tarjeta que se piden son los elegidos', async () => {
    await reach(OPTION.amex, '80000');

    expect(installmentPreview).toHaveBeenCalledTimes(1);
    expect(installmentPreview).toHaveBeenCalledWith(AMEX_ID, {
      value: 80000,
      installments: 1,
      firstPayment: '2026-11',
    });
  });
});

describe('Cuota estimada: lo que se ve', () => {
  it('CA-RF27-F04 mientras no llega la respuesta ve "Calculando tu cuota" en lugar del bloque, "Siguiente" deshabilitado y lo demás funciona', async () => {
    installmentPreview.mockReturnValue(new Promise<InstallmentPreview>(() => undefined));

    await reach();

    expect(hasCalculating()).toBe(true);
    expect(hasEstimate()).toBe(false);
    expect(next()).toBeDisabled();
    expect(back()).toBeEnabled();

    await fireEvent.press(optionOfInstallments('6 cuotas'));
    expect(optionOfInstallments('6 cuotas')).toBeSelected();
    await monthNext();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
  });

  it.each([
    [1254700, 6, 45000.4, '$ 45.000 x 6'],
    [1254700, 12, 119802.1331718775, '$ 119.802 x 12'],
    [1254700, 6, 45000.6, '$ 45.001 x 6'],
    [100, 3, 12345.6, '$ 12.346 x 3'],
  ])(
    'CA-RF27-F05 con valor %s y %s cuotas, si el backend responde %s ve "%s" y la nota',
    async (value, installments, installment, expected) => {
      installmentPreview.mockImplementation(async (_id, query) =>
        query.installments === installments ? installmentOf(installment) : installmentOf(value),
      );
      await reach(OPTION.visa, String(value));

      await selectInstallments(installments);

      expect(screen.getByText(/Cuota estimada/)).toBeOnTheScreen();
      expect(flat()).toContain(expected);
      expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
      expect(hasCalculating()).toBe(false);
      expect(next()).toBeEnabled();
    },
  );

  it('CA-RF27-F05 con una cuota estimada que no coincide con ninguna fórmula muestra la del backend: la pantalla no calcula', async () => {
    installmentPreview.mockImplementation(async () => installmentOf(7));
    await reach(OPTION.visa, '1000000');

    await selectInstallments(12);

    expect(flat()).toContain('$ 7 x 12');
  });

  it('CA-RF27-F06 con 1 cuota y la cuota única sin interés explica el pago único y no muestra el bloque', async () => {
    installmentPreview.mockImplementation(async (_id, { value }) =>
      installmentOf(value, '2026-11', {
        interestFreeSingleInstallment: true,
        appliedEffectiveAnnualRate: 0.2421,
      }),
    );
    await reach(OPTION.amex, '80000');

    expect(screen.getByText(TEXT.paymentSingle)).toBeOnTheScreen();
    expect(hasEstimate()).toBe(false);
    expect(screen.queryByText(/Se paga el próximo ciclo/)).toBeNull();
    expect(next()).toBeEnabled();
  });

  it('CA-RF27-F06 con 1 cuota y sin esa bandera muestra la cuota con interés ("x 1") y no el pago único', async () => {
    installmentPreview.mockImplementation(async () => installmentOf(81726.8319, '2026-11'));
    await reach(OPTION.visa, '80000');

    expect(screen.queryByText(TEXT.paymentSingle)).toBeNull();
    expect(screen.getByText(/Cuota estimada/)).toBeOnTheScreen();
    expect(flat()).toContain('$ 81.727 x 1');
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
  });

  it.each([
    [3, '$ 30.000 x 3'],
    [6, '$ 15.000 x 6'],
    [12, '$ 7.500 x 12'],
  ])(
    'CA-RF27-F06 con %s cuotas siempre ve el bloque (%s) y no la frase del pago único',
    async (installments, expected) => {
      installmentPreview.mockImplementation(async (_id, { value, installments: n }) =>
        installmentOf(value / n, '2027-04', { interestFreeSingleInstallment: true }),
      );
      await reach(OPTION.amex, '90000');
      expect(screen.getByText(TEXT.paymentSingle)).toBeOnTheScreen();

      await selectInstallments(installments);

      expect(screen.queryByText(TEXT.paymentSingle)).toBeNull();
      expect(screen.getByText(/Cuota estimada/)).toBeOnTheScreen();
      expect(flat()).toContain(expected);
    },
  );

  it('CA-RF27-F06 con "Otra" y más de una cuota ve el bloque', async () => {
    await reach(OPTION.amex, '90000');
    await fireEvent.press(optionOfInstallments('Otra'));

    await fireEvent.changeText(fieldInstallments(), '24');
    await wait(400);

    expect(screen.getByText(/Cuota estimada/)).toBeOnTheScreen();
    expect(flat()).toContain('x 24');
    expect(screen.queryByText(TEXT.paymentSingle)).toBeNull();
  });
});
