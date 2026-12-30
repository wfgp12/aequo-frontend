import { createCard, deleteCard, listCards, updateCard, type Card } from '@/lib/api/cards';
import { ApiError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  cardRequested,
  leaveToday,
  paramsOfVisa,
  PAYMENT_3,
  PAYMENT_PARTIAL,
  projectionRequested,
  renderDetail,
  serveDetail,
  setToday,
  showDetail,
  TEXT,
  waitLoad,
} from './helpers/card-detail';
import { AMEX, VISA, withDebtData } from './helpers/cards-data';
import { button, pending, textsInOrder } from './helpers/cards';
import {
  deletePaymentMock,
  fieldValue,
  showSheetEmpty,
  paymentRegisteredOf,
  registerPaymentMock,
  saveAndConfirm,
  waitSheetClosed,
  writeValue,
} from './helpers/card-payment';
import { resetRouter, returnOnFocus } from './helpers/router-mock';

// Lo que el detalle de la tarjeta dice de su deuda, cupo, próximo pago y días (criteria/05-card-debt.md, CA-RF48-F22 a
// F28). El backend se simula en el borde del adaptador de tarjetas. Hoy es el 19 de noviembre de 2026.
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

const DEBT = 'Deuda total';
const CREDIT = 'Cupo disponible (estimado)';
const NEXT = 'Próximo pago estimado';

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

/** El detalle de esta tarjeta, ya cargado. */
async function showCard(card: Card) {
  serveDetail();
  cardRequested()
    .mockReset()
    .mockResolvedValue({ ...card });
  await renderDetail({ id: card.id, name: card.name });
  await waitLoad();
}
/** El texto que sigue a una etiqueta (su monto). */
const valueOf = (label: string) => {
  const texts = textsInOrder();
  return texts.indexOf(label) < 0 ? null : texts[texts.indexOf(label) + 1];
};
const hasText = (text: string) => textsInOrder().includes(text);

describe('Detalle de la tarjeta: la deuda total', () => {
  it('CA-RF48-F22 muestra «Deuda total» con la deuda de la tarjeta redondeada al peso', async () => {
    await showCard(VISA);

    expect(screen.getByText(DEBT)).toBeOnTheScreen();
    expect(valueOf(DEBT)).toBe('$ 1.234.568');
  });

  it('CA-RF48-F22 una tarjeta sin deuda muestra «$ 0»', async () => {
    await showCard(withDebtData(AMEX, { totalDebt: 0 }));

    expect(valueOf(DEBT)).toBe('$ 0');
  });

  it('CA-RF48-F22 mientras la tarjeta carga no se ve nada de esto', async () => {
    cardRequested().mockReset().mockReturnValue(pending<Card>().promise);

    await renderDetail(paramsOfVisa);
    await act(async () => {});

    expect(screen.queryByText(DEBT)).toBeNull();
    expect(screen.queryByText(CREDIT)).toBeNull();
    expect(screen.queryByText(NEXT)).toBeNull();
  });

  it('CA-RF48-F22 si la tarjeta ya no existe no se ve nada de esto', async () => {
    cardRequested().mockReset().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));

    await renderDetail(paramsOfVisa);
    await screen.findByText(TEXT.isResourceGone);

    expect(screen.queryByText(DEBT)).toBeNull();
    expect(screen.queryByText(CREDIT)).toBeNull();
    expect(screen.queryByText(NEXT)).toBeNull();
  });
});

describe('Detalle de la tarjeta: el cupo disponible (estimado)', () => {
  it.each([
    ['con cupo disponible', 1265432.11, '$ 1.265.432'],
    ['con el cupo agotado', 0, '$ 0'],
    ['pasado del cupo (negativo)', -200000, '-$ 200.000'],
    ['pasado del cupo, con decimales', -200000.6, '-$ 200.001'],
  ])('CA-RF48-F23 %s se ve en su ficha', async (_case, availableCredit, shown) => {
    await showCard(withDebtData(VISA, { creditLimit: 2500000, availableCredit }));

    expect(screen.getByText(CREDIT)).toBeOnTheScreen();
    expect(valueOf(CREDIT)).toBe(shown);
  });

  it('CA-RF48-F23 sin cupo (null) no muestra esa ficha ni un monto suelto de cupo', async () => {
    await showCard(withDebtData(VISA, { creditLimit: null, availableCredit: null }));

    expect(screen.queryByText(CREDIT)).toBeNull();
    expect(screen.queryByText(/Cupo/)).toBeNull();
    expect(screen.getByText(DEBT)).toBeOnTheScreen();
  });
});

describe('Detalle de la tarjeta: el próximo pago estimado', () => {
  it.each([
    ['con monto', { amount: 310000.4, date: '2026-10-28' }, '$ 310.000 · 28 de octubre'],
    ['con monto 0', { amount: 0, date: '2026-12-28' }, '$ 0 · 28 de diciembre'],
    [
      'de un día de un solo dígito',
      { amount: 150000, date: '2027-01-05' },
      '$ 150.000 · 5 de enero',
    ],
  ])('CA-RF48-F24 %s se ve en su ficha', async (_case, nextPayment, shown) => {
    await showCard(withDebtData(VISA, { paymentDay: 28, nextPayment }));

    expect(screen.getByText(NEXT)).toBeOnTheScreen();
    expect(valueOf(NEXT)).toBe(shown);
  });

  it('CA-RF48-F24 sin próximo pago (null) no muestra esa ficha ni una fecha suelta', async () => {
    await showCard(withDebtData(VISA, { paymentDay: null, nextPayment: null }));

    expect(screen.queryByText(NEXT)).toBeNull();
    expect(
      screen.queryByText(
        /\bde (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/,
      ),
    ).toBeNull();
  });
});

describe('Detalle de la tarjeta: el corte y el pago', () => {
  it.each([
    ['con los dos días', { cutoffDay: 15, paymentDay: 28 }, 'Corte 15 · Pago 28'],
    ['solo con el corte', { cutoffDay: 15, paymentDay: null }, 'Corte 15'],
    ['solo con el pago', { cutoffDay: null, paymentDay: 28 }, 'Pago 28'],
    ['con los días 1 y 31', { cutoffDay: 1, paymentDay: 31 }, 'Corte 1 · Pago 31'],
  ])('CA-RF48-F25 %s se ve en su ficha', async (_case, days, shown) => {
    await showCard(withDebtData(VISA, days));

    expect(screen.getByText(shown)).toBeOnTheScreen();
  });

  it('CA-RF48-F25 sin días no muestra «Corte» ni «Pago» (más que los botones de siempre)', async () => {
    await showCard(withDebtData(VISA, { cutoffDay: null, paymentDay: null }));

    expect(hasText('Corte 15 · Pago 28')).toBe(false);
    expect(textsInOrder().some((text) => /^Corte \d|^Pago \d/.test(text))).toBe(false);
  });
});

describe('Detalle de la tarjeta: se actualiza al cambiar', () => {
  it('CA-RF48-F26 tras registrar un pago vuelve a pedir la tarjeta y muestra la deuda nueva, sin la vieja', async () => {
    serveDetail();
    cardRequested()
      .mockReset()
      .mockResolvedValueOnce({ ...VISA })
      .mockResolvedValue({ ...VISA, totalDebt: 934567.89 });
    registerPaymentMock().mockResolvedValue(paymentRegisteredOf());
    await renderDetail(paramsOfVisa);
    await waitLoad();
    expect(valueOf(DEBT)).toBe('$ 1.234.568');

    await fireEvent.press(button('Registrar un pago'));
    await screen.findByText('Nuevo pago');
    await writeValue('300000');
    await saveAndConfirm();
    await fireEvent.press(button('Listo'));
    await waitSheetClosed();

    await waitFor(() => expect(valueOf(DEBT)).toBe('$ 934.568'));
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('$ 1.234.568')).toBeNull();
  });

  it('CA-RF48-F27 tras editar la tarjeta vuelve a pedirla y muestra el corte, el pago y el cupo nuevos', async () => {
    serveDetail();
    cardRequested()
      .mockReset()
      .mockResolvedValueOnce({ ...VISA })
      .mockResolvedValue(
        withDebtData(VISA, {
          creditLimit: 2500000,
          cutoffDay: 15,
          paymentDay: 28,
          availableCredit: 1265432.11,
        }),
      );
    jest.mocked(updateCard).mockResolvedValue({ ...VISA });
    await renderDetail(paramsOfVisa);
    await waitLoad();
    expect(screen.queryByText(CREDIT)).toBeNull();
    expect(screen.queryByText('Corte 15 · Pago 28')).toBeNull();

    await fireEvent.press(button('Editar tarjeta'));
    await screen.findByText('Guardar tarjeta');
    await fireEvent.changeText(screen.getByLabelText('Cupo (opcional)'), '250000000');
    await fireEvent.changeText(screen.getByLabelText('Día de corte (opcional)'), '15');
    await fireEvent.changeText(screen.getByLabelText('Día de pago (opcional)'), '28');
    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(screen.getByText('Corte 15 · Pago 28')).toBeOnTheScreen());
    expect(jest.mocked(updateCard)).toHaveBeenCalledWith(VISA.id, {
      creditLimit: 2500000,
      cutoffDay: 15,
      paymentDay: 28,
    });
    expect(valueOf(CREDIT)).toBe('$ 1.265.432');
    expect(cardRequested()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF48-F28 si falla la proyección, el detalle avisa con «Reintentar» y conserva la deuda total de la tarjeta', async () => {
    serveDetail();
    projectionRequested().mockReset().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail(paramsOfVisa);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(screen.getByText(DEBT)).toBeOnTheScreen();
    expect(valueOf(DEBT)).toBe('$ 1.234.568');
  });

  it('CA-RF48-F22 el detalle con datos normales (showDetail) también muestra la deuda de la tarjeta', async () => {
    await showDetail();

    expect(valueOf(DEBT)).toBe('$ 1.234.568');
  });
});

const NEW_DEBT = { ...VISA, totalDebt: 934567.89 };
const OLD_DEBT = '$ 1.234.568';
const DELETE_PAYMENT_3 = 'Eliminar el pago de $ 100.000, 15 de noviembre de 2026';

/** El detalle de Visa con la primera respuesta de la tarjeta y las siguientes dadas por `after`. */
async function showWithReload(after: () => Promise<Card> | Card) {
  serveDetail();
  cardRequested()
    .mockReset()
    .mockResolvedValueOnce({ ...VISA })
    .mockImplementation(async () => after());
  await renderDetail(paramsOfVisa);
  await waitLoad();
  expect(valueOf(DEBT)).toBe(OLD_DEBT);
}
async function pay() {
  registerPaymentMock().mockResolvedValue(paymentRegisteredOf());
  await fireEvent.press(button('Registrar un pago'));
  await screen.findByText('Nuevo pago');
  await writeValue('300000');
  await saveAndConfirm();
  await fireEvent.press(button('Listo'));
  await waitSheetClosed();
}
async function edit() {
  jest.mocked(updateCard).mockResolvedValue({ ...VISA });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
  await fireEvent.changeText(screen.getByLabelText('Alias'), 'Visa Oro');
  await fireEvent.press(button('Guardar tarjeta'));
}
const failed = () => new ApiError(500, 'Error interno del servidor');
const expectNoOldDebt = async () => {
  expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
  expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
  expect(button('Reintentar')).toBeOnTheScreen();
  expect(screen.queryByText(OLD_DEBT)).toBeNull();
  expect(screen.queryByText(DEBT)).toBeNull();
};

describe('Detalle de la tarjeta: más momentos en que se actualiza (D13)', () => {
  it('CA-RF48-F26 tras eliminar un pago vuelve a pedir la tarjeta y muestra la deuda nueva, sin la vieja', async () => {
    serveDetail({
      payments: () => [{ ...PAYMENT_3 }],
      projection: (month) => ({ ...PAYMENT_PARTIAL, month }),
    });
    cardRequested()
      .mockReset()
      .mockResolvedValueOnce({ ...VISA })
      .mockResolvedValue({ ...NEW_DEBT });
    deletePaymentMock().mockResolvedValue(undefined);
    await renderDetail(paramsOfVisa);
    await waitLoad();
    expect(valueOf(DEBT)).toBe(OLD_DEBT);

    await fireEvent.press(button(DELETE_PAYMENT_3));
    await screen.findByText('¿Eliminar este pago?');
    await fireEvent.press(button('Eliminar'));

    await waitFor(() => expect(valueOf(DEBT)).toBe('$ 934.568'));
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(OLD_DEBT)).toBeNull();
  });

  it('CA-RF48-F26 si la tarjeta falla al recargarse tras pagar, avisa con «Reintentar» y no deja la deuda vieja; al reintentar sale la nueva', async () => {
    let answer: () => Card = () => {
      throw failed();
    };
    await showWithReload(async () => answer());

    await pay();

    await expectNoOldDebt();
    answer = () => ({ ...NEW_DEBT });
    await fireEvent.press(button('Reintentar'));
    await waitFor(() => expect(valueOf(DEBT)).toBe('$ 934.568'));
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
  });

  it('CA-RF48-F27 si la tarjeta falla al recargarse tras editar, avisa con «Reintentar» y no deja la deuda vieja', async () => {
    await showWithReload(async () => {
      throw failed();
    });

    await edit();

    await expectNoOldDebt();
  });

  it('CA-RF48-F26 si la tarjeta falla al recargarse tras eliminar un pago, avisa con «Reintentar» y no deja la deuda vieja', async () => {
    serveDetail({
      payments: () => [{ ...PAYMENT_3 }],
      projection: (month) => ({ ...PAYMENT_PARTIAL, month }),
    });
    cardRequested()
      .mockReset()
      .mockResolvedValueOnce({ ...VISA })
      .mockRejectedValue(failed());
    deletePaymentMock().mockResolvedValue(undefined);
    await renderDetail(paramsOfVisa);
    await waitLoad();

    await fireEvent.press(button(DELETE_PAYMENT_3));
    await screen.findByText('¿Eliminar este pago?');
    await fireEvent.press(button('Eliminar'));

    await expectNoOldDebt();
  });
});

describe('Detalle de la tarjeta: al volver a la pantalla y respuestas atrasadas (D13)', () => {
  it('CA-RF48-F31 al volver a la pantalla (por ejemplo desde cargos fijos) vuelve a pedir la tarjeta y muestra la deuda nueva', async () => {
    await showWithReload(() => ({ ...NEW_DEBT }));

    await returnOnFocus();

    await waitFor(() => expect(valueOf(DEBT)).toBe('$ 934.568'));
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(cardRequested()).toHaveBeenLastCalledWith(VISA.id);
    expect(screen.queryByText(OLD_DEBT)).toBeNull();
  });

  it('CA-RF48-F31 mientras llega la tarjeta nueva se sigue viendo la anterior, sin indicador, y se reemplaza al llegar', async () => {
    const second = pending<Card>();
    await showWithReload(() => second.promise);

    await returnOnFocus();

    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(valueOf(DEBT)).toBe(OLD_DEBT);
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();

    await act(async () => second.resolvePromise({ ...NEW_DEBT }));

    expect(valueOf(DEBT)).toBe('$ 934.568');
    expect(screen.queryByText(OLD_DEBT)).toBeNull();
  });

  it('CA-RF48-F31 si al volver la tarjeta falla, avisa con «Reintentar» y no deja la deuda vieja', async () => {
    await showWithReload(async () => {
      throw failed();
    });

    await returnOnFocus();

    await expectNoOldDebt();
  });

  it('CA-RF48-F32 una respuesta atrasada de la tarjeta no pisa la más nueva', async () => {
    serveDetail();
    const first = pending<Card>();
    cardRequested()
      .mockReset()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValue({ ...NEW_DEBT });
    await renderDetail(paramsOfVisa);
    await returnOnFocus();
    await waitLoad();
    expect(valueOf(DEBT)).toBe('$ 934.568');

    await act(async () => first.resolvePromise({ ...VISA }));

    expect(valueOf(DEBT)).toBe('$ 934.568');
    expect(screen.queryByText(OLD_DEBT)).toBeNull();
  });
});

describe('Otros campos de monto no cambian (D10)', () => {
  it('CA-RF48-F09 el valor del pago vacío sigue mostrando la ayuda «$ 0»', async () => {
    await showSheetEmpty();

    expect(fieldValue()).toHaveDisplayValue('');
    expect(fieldValue().props.placeholder).toBe('$ 0,00');
  });
});
