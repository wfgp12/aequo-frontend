import NewTransaction from '@/app/new-transaction';
import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  listCards,
  getInstallmentPreview,
  createPurchase,
  type InstallmentPreview,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  AMEX_T,
  back,
  fieldInstallments,
  installmentOf,
  leaveClock,
  selectInstallments,
  selectCard,
  writeValue,
  wait,
  toInstallments,
  toDate,
  purchaseToSummary as toSummary,
  hasCalculating,
  hasEstimate,
  monthNext,
  OPTION,
  flat,
  next,
  TEXT,
  useClock,
  empty,
  VISA_ID,
  VISA_T,
} from './helpers/card-purchase';
import { withCode, routeNotFound } from './helpers/errors';
import { button, pending, NETWORK } from './helpers/cards';

// Registro de un egreso con tarjeta: cómo se pide la cuota estimada, qué pasa si falla y cómo se pasa a la fecha
// (criteria/05-compra-con-tarjeta.md, CA-RF26-F15 y CA-RF27-F07 a F16). Hoy es el 19 de noviembre de 2026 y la
// espera de 400 ms se controla con relojes simulados.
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

const installment = (n: number) => option(`${n} cuotas`);
const option = (text: string) => screen.getByRole('button', { name: text });
const calls = () => installmentPreview.mock.calls.length;
const lastCall = () => installmentPreview.mock.calls[installmentPreview.mock.calls.length - 1];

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

async function reach(optionOfCard = OPTION.visa, value?: string) {
  await render(<NewTransaction />);
  await toInstallments(optionOfCard, value);
}

describe('Cuota estimada: la espera de 400 ms al cambiar', () => {
  it('CA-RF27-F07 al cambiar de 6 a 12 antes de 400 ms no consulta, deja de ver la estimación anterior y consulta una sola vez, 400 ms después del último cambio', async () => {
    await reach();
    expect(calls()).toBe(1);
    expect(hasEstimate()).toBe(true);

    await fireEvent.press(installment(6));
    await wait(399);

    expect(calls()).toBe(1);
    expect(hasCalculating()).toBe(true);
    expect(hasEstimate()).toBe(false);

    await fireEvent.press(installment(12));
    await wait(399);

    // Pasaron 798 ms desde el primer cambio, pero solo 399 desde el último: todavía no consulta
    expect(calls()).toBe(1);
    expect(hasCalculating()).toBe(true);

    await wait(1);

    expect(calls()).toBe(2);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 12, firstPayment: '2026-11' },
    ]);
    expect(flat()).toContain('$ 119.802 x 12');

    await wait(5000);
    expect(calls()).toBe(2);
  });

  it('CA-RF27-F07 al escribir "2" y luego "4" en "Otra" consulta una sola vez con 24 cuotas', async () => {
    await reach();
    await fireEvent.press(option('Otra'));

    await fireEvent.changeText(fieldInstallments(), '2');
    await wait(399);
    await fireEvent.changeText(fieldInstallments(), '24');
    await wait(399);

    expect(calls()).toBe(1);

    await wait(1);

    expect(calls()).toBe(2);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 24, firstPayment: '2026-11' },
    ]);
  });

  it('CA-RF27-F08 al tocar "Mes siguiente" consulta pasados 400 ms con el mes nuevo y las mismas cuotas, y muestra la respuesta nueva', async () => {
    await reach();
    await selectInstallments(12);
    expect(calls()).toBe(2);
    installmentPreview.mockResolvedValueOnce(installmentOf(98765.4, '2027-12'));

    await monthNext();
    await wait(399);
    expect(calls()).toBe(2);
    await wait(1);

    expect(calls()).toBe(3);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 12, firstPayment: '2026-12' },
    ]);
    expect(flat()).toContain('$ 98.765 x 12');
  });
});

describe('Cuota estimada: respuestas atrasadas y estimación vigente', () => {
  it('CA-RF27-F09 si llega la respuesta de 12 y después la atrasada de 6, queda solo la de 12, también en el resumen', async () => {
    await reach();
    const of6 = pending<InstallmentPreview>();
    const of12 = pending<InstallmentPreview>();
    installmentPreview.mockReturnValueOnce(of6.promise).mockReturnValueOnce(of12.promise);

    await fireEvent.press(installment(6));
    await wait(400);
    await fireEvent.press(installment(12));
    await wait(400);
    expect(calls()).toBe(3);

    await act(async () => of12.resolvePromise(installmentOf(10000, '2027-11')));
    expect(flat()).toContain('$ 10.000 x 12');

    await act(async () => of6.resolvePromise(installmentOf(20000, '2027-05')));

    expect(flat()).toContain('$ 10.000 x 12');
    expect(flat()).not.toContain('$ 20.000');
    await toDate();
    await toSummary();
    expect(flat()).toContain('12 cuotas');
    expect(flat()).toContain('$ 10.000');
    expect(flat()).not.toContain('$ 20.000');
    expect(flat()).toContain('noviembre 2027');
    expect(flat()).not.toContain('mayo 2027');
  });

  it('CA-RF27-F09 si la atrasada de 6 llega antes que la de 12, no la muestra: sigue calculando hasta que llega la de 12', async () => {
    await reach();
    const of6 = pending<InstallmentPreview>();
    const of12 = pending<InstallmentPreview>();
    installmentPreview.mockReturnValueOnce(of6.promise).mockReturnValueOnce(of12.promise);
    await fireEvent.press(installment(6));
    await wait(400);
    await fireEvent.press(installment(12));
    await wait(400);

    await act(async () => of6.resolvePromise(installmentOf(20000, '2027-05')));

    expect(hasCalculating()).toBe(true);
    expect(hasEstimate()).toBe(false);
    expect(next()).toBeDisabled();

    await act(async () => of12.resolvePromise(installmentOf(10000, '2027-11')));

    expect(flat()).toContain('$ 10.000 x 12');
    expect(flat()).not.toContain('$ 20.000');
    expect(next()).toBeEnabled();
  });

  it('CA-RF27-F09 una respuesta atrasada de otro mes tampoco pisa la actual', async () => {
    await reach();
    await selectInstallments(12);
    const ofNovember = pending<InstallmentPreview>();
    const ofDecember = pending<InstallmentPreview>();
    installmentPreview
      .mockReturnValueOnce(ofNovember.promise)
      .mockReturnValueOnce(ofDecember.promise);
    await monthNext();
    await wait(400);
    await monthNext();
    await wait(400);

    await act(async () => ofDecember.resolvePromise(installmentOf(30000, '2028-01')));
    await act(async () => ofNovember.resolvePromise(installmentOf(40000, '2027-12')));

    expect(flat()).toContain('$ 30.000 x 12');
    expect(flat()).not.toContain('$ 40.000');
  });

  it('CA-RF27-F10 al cambiar las cuotas o el mes la estimación anterior desaparece de inmediato y "Siguiente" se deshabilita hasta que llegue la nueva', async () => {
    await reach();
    await selectInstallments(12);
    expect(hasEstimate()).toBe(true);
    expect(next()).toBeEnabled();

    await fireEvent.press(installment(6));

    expect(hasEstimate()).toBe(false);
    expect(next()).toBeDisabled();
    await wait(400);
    expect(hasEstimate()).toBe(true);
    expect(next()).toBeEnabled();

    await monthNext();

    expect(hasEstimate()).toBe(false);
    expect(next()).toBeDisabled();
    await wait(400);
    expect(next()).toBeEnabled();
  });

  it('CA-RF27-F10 al volver con "Atrás" desde la fecha y las cuotas, se pide de nuevo con los datos actuales', async () => {
    await reach();
    await selectInstallments(6);
    await monthNext();
    await wait(400);
    expect(calls()).toBe(3);
    await toDate();

    await fireEvent.press(back());
    await screen.findByText('¿Cuántas cuotas?');
    await empty();

    expect(calls()).toBe(4);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 6, firstPayment: '2026-12' },
    ]);
    expect(flat()).toContain('$ 45.000 x 6');
  });

  it('CA-RF27-F10 si cambia el valor en el primer paso y vuelve a pasar por las cuotas, se pide con el valor nuevo', async () => {
    await reach();
    for (const step of ['¿Con cuál tarjeta fue?', '¿Cómo pagaste?', '2 de 5', '1 de 5']) {
      await fireEvent.press(back());
      await screen.findByText(step);
    }

    await writeValue('2000000');
    await fireEvent.press(await screen.findByLabelText('Alimentación'));
    await fireEvent.press(await screen.findByLabelText('Tarjeta crédito'));
    await screen.findByRole('button', { name: OPTION.visa });
    await selectCard(OPTION.visa);

    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 2000000, installments: 1, firstPayment: '2026-11' },
    ]);
  });
});

describe('Cuota estimada: cuando "Otra" no tiene un número válido', () => {
  it.each(['', '0', '61'])(
    'CA-RF27-F11 con "Otra" y el campo en "%s" no pide nada, no muestra el bloque ni "Calculando" y "Siguiente" está deshabilitado',
    async (text) => {
      await reach();
      await fireEvent.press(option('Otra'));

      if (text) await fireEvent.changeText(fieldInstallments(), text);
      await wait(2000);

      expect(calls()).toBe(1);
      expect(hasEstimate()).toBe(false);
      expect(hasCalculating()).toBe(false);
      expect(next()).toBeDisabled();
    },
  );

  it('CA-RF27-F16 con cuotas inválidas "Siguiente" no hace nada y no avanza', async () => {
    await reach();
    await fireEvent.press(option('Otra'));
    await fireEvent.changeText(fieldInstallments(), '0');

    await fireEvent.press(next());

    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cuándo fue?')).toBeNull();
  });
});

describe('Cuota estimada: si la vista previa falla', () => {
  it.each([
    ['500', new ApiError(500, 'x')],
    ['400', new ApiError(400, 'cuotas debe ser un entero')],
    ['422', new ApiError(422, 'x')],
  ])(
    'CA-RF27-F12 con un %s avisa en lugar del bloque, deja "Siguiente" apagado y "Reintentar" vuelve a consultar con los mismos datos',
    async (_code, failure) => {
      installmentPreview.mockRejectedValueOnce(failure);
      await reach();

      expect(screen.getByText(TEXT.errorInstallment)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorInstallment);
      expect(hasEstimate()).toBe(false);
      expect(hasCalculating()).toBe(false);
      expect(next()).toBeDisabled();
      expect(screen.queryByText(/cuotas debe ser/)).toBeNull();

      const second = pending<InstallmentPreview>();
      installmentPreview.mockReturnValueOnce(second.promise);
      await fireEvent.press(button('Reintentar'));

      expect(hasCalculating()).toBe(true);
      expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
      expect(calls()).toBe(2);
      expect(installmentPreview.mock.calls[1]).toEqual(installmentPreview.mock.calls[0]);
      expect(next()).toBeDisabled();

      await act(async () => second.resolvePromise(installmentOf(1254700, '2026-11')));

      expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
      expect(next()).toBeEnabled();
    },
  );

  it('CA-RF27-F12 si cambia las cuotas el aviso se va y se pide de nuevo con los datos nuevos', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(500, 'x'));
    await reach();
    expect(screen.getByText(TEXT.errorInstallment)).toBeOnTheScreen();

    await fireEvent.press(installment(6));

    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
    await wait(400);
    expect(calls()).toBe(2);
    expect(lastCall()).toEqual([
      VISA_ID,
      { value: 1254700, installments: 6, firstPayment: '2026-11' },
    ]);
    expect(flat()).toContain('$ 45.000 x 6');
  });

  it('CA-RF27-F12 si cambia el mes el aviso se va y se pide de nuevo con el mes nuevo', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(500, 'x'));
    await reach();

    await monthNext();

    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    await wait(400);
    expect(lastCall()[1].firstPayment).toBe('2026-12');
    expect(next()).toBeEnabled();
  });

  it('CA-RF27-F13 sin conexión avisa con el mensaje de red, ofrece "Reintentar" y deja "Siguiente" apagado', async () => {
    installmentPreview.mockRejectedValueOnce(new NetworkError());
    await reach();

    expect(screen.getByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK);
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(next()).toBeDisabled();
  });

  it('CA-RF27-F14 si la tarjeta ya no existe (404) lo dice sin "Reintentar", deja "Siguiente" apagado y "Atrás" lleva a la lista de tarjetas', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(404, 'Tarjeta no encontrada'));
    await reach();

    expect(screen.getByText(TEXT.cardAlreadyDoesNotExist)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.cardAlreadyDoesNotExist);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(next()).toBeDisabled();

    await fireEvent.press(back());

    expect(await screen.findByText('¿Con cuál tarjeta fue?')).toBeOnTheScreen();
  });

  it('CA-RF27-F15 ante un 401 el paso no muestra un aviso de error propio', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));
    await reach();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorInstallment)).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Cuota estimada: pasar a la fecha y a la nota', () => {
  it('CA-RF27-F16 con la estimación a la vista "Siguiente" avanza a la fecha sin consultar de nuevo', async () => {
    await reach();
    await selectInstallments(6);
    const before = calls();

    await fireEvent.press(next());

    expect(await screen.findByText('¿Cuándo fue?')).toBeOnTheScreen();
    expect(calls()).toBe(before);
    await wait(2000);
    expect(calls()).toBe(before);
  });

  it('CA-RF27-F16 mientras calcula "Siguiente" no hace nada y no avanza', async () => {
    installmentPreview.mockReturnValue(new Promise<InstallmentPreview>(() => undefined));
    await reach();

    await fireEvent.press(next());

    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cuándo fue?')).toBeNull();
  });

  it('CA-RF27-F16 con error "Siguiente" no hace nada y no avanza', async () => {
    installmentPreview.mockRejectedValueOnce(new ApiError(500, 'x'));
    await reach();

    await fireEvent.press(next());

    expect(screen.getByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(screen.queryByText('¿Cuándo fue?')).toBeNull();
  });

  it('CA-RF26-F15 tras "Siguiente" ve "¿Cuándo fue?" con "Hoy" elegida, "Ayer" y "Otra fecha", y después la nota con el resumen', async () => {
    await reach();
    await toDate();

    expect(screen.getByRole('button', { name: 'Hoy' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Ayer' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'Otra fecha' })).toBeOnTheScreen();

    await toSummary();

    expect(screen.getByText('Resumen')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota')).toBeOnTheScreen();
  });

  it('CA-RF26-F15 "Atrás" en la fecha vuelve a las cuotas con las cuotas y el mes conservados', async () => {
    await reach();
    await selectInstallments(6);
    await monthNext();
    await wait(400);
    await toDate();

    await fireEvent.press(back());

    expect(await screen.findByText('¿Cuántas cuotas?')).toBeOnTheScreen();
    expect(option('6 cuotas')).toBeSelected();
    expect(option('1 cuota')).not.toBeSelected();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
  });
});

// criteria/08-codigos-de-error.md
describe('Cuota estimada: códigos de error', () => {
  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA dice que elija otra tarjeta, sin "Reintentar"', async () => {
    installmentPreview.mockRejectedValueOnce(withCode(404, 'CARD_NOT_FOUND', 'otro texto'));

    await reach();

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.cardAlreadyDoesNotExist);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(flat()).not.toContain('otro texto');
  });

  it('CA-RNF04-15 una dirección que no existe muestra el texto general con "Reintentar"', async () => {
    installmentPreview.mockRejectedValueOnce(routeNotFound());
    await reach();

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorInstallment);
    expect(flat()).not.toContain('ya no existe');

    await fireEvent.press(button('Reintentar'));
    await empty();

    expect(calls()).toBe(2);
    expect(hasEstimate()).toBe(true);
  });

  it('CA-RNF04-17 con ERROR_INTERNO muestra el texto general con "Reintentar", sin el message ni el action', async () => {
    installmentPreview.mockRejectedValueOnce(
      withCode(
        500,
        'INTERNAL_ERROR',
        'Internal server error',
        'Inténtalo de nuevo en unos minutos',
      ),
    );

    await reach();

    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorInstallment);
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Internal server error|unos minutos/);
  });
});
