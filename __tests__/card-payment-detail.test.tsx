import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  type CardPayment,
  type CardProjection,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BEFORE_OF_FIRST_PAYMENT,
  WITH_INSTALLMENTS,
  leaveToday,
  renderDetail,
  setToday,
  hasButton,
  hasLoading,
  hasText,
  monthsOfPaymentsRequested,
  showDetail,
  PAYMENT_2,
  PAYMENT_3,
  PAYMENT_OF_MORE,
  PAYMENT_EXACT,
  PAYMENT_PARTIAL,
  PAYMENT_WITHOUT_DEBT,
  paymentOf,
  paymentsRequested,
  flat,
  flatWithoutDebt,
  projectionOf,
  projectionRequested,
  serveDetail,
  WITHOUT_PAYMENTS,
  cardRequested,
  TEXT,
  EMPTY,
  VISA_ID,
} from './helpers/card-detail';
import { deletePaymentMock, registerPaymentMock } from './helpers/card-payment';
import { resetRouter, router, returnOnFocus } from './helpers/router-mock';
import { button, pending, NETWORK } from './helpers/cards';
import { dismissWindow } from './helpers/feedback';

// Lo pagado frente a lo estimado y la lista de pagos del mes en el detalle de la tarjeta
// (criteria/05-pago-de-tarjeta.md, CA-RF32-F25 a F33). El backend se simula en el borde del adaptador
// (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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
  deletePaymentMock().mockReset();
  registerPaymentMock().mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

const hasAlert = () => screen.queryByRole('alert') !== null;
const ofMonth = (base: CardProjection) => (month: string) => ({ ...base, month });
const DELETE_PAYMENT_3 = 'Eliminar el pago de $ 100.000, 15 de noviembre de 2026';

describe('Lo pagado frente a lo estimado', () => {
  it('CA-RF32-F25 con un pago parcial ve "Este mes has pagado" con "$ 100.000" y debajo "Te falta pagar $ 246.270"', async () => {
    await showDetail({ projection: ofMonth(PAYMENT_PARTIAL) });

    expect(screen.getByText('Este mes has pagado')).toBeOnTheScreen();
    expect(screen.getByText('$ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 246.270')).toBeOnTheScreen();
    const text = flat();
    const order = ['Este mes has pagado', '$ 100.000', 'Te falta pagar $ 246.270'].map((part) =>
      text.indexOf(part),
    );
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('CA-RF32-F25 sigue mostrando "Este mes pagas", la nota y "Te queda por pagar después de este mes" como antes', async () => {
    await showDetail({ projection: ofMonth(PAYMENT_PARTIAL) });

    expect(screen.getByLabelText('Este mes pagas, $ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 291.270')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.noteOfTotal)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.byPayThisMonth)).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Te queda por pagar después de este mes, $ 1.766.529'),
    ).toBeOnTheScreen();
    expect(screen.getByText(TEXT.next)).toBeOnTheScreen();
  });

  it.each([
    ['sin pagos', '$ 0', 'Te falta pagar $ 346.270', WITHOUT_PAYMENTS],
    ['con un pago parcial', '$ 100.000', 'Te falta pagar $ 246.270', PAYMENT_PARTIAL],
    ['con el pago exacto', '$ 346.270', 'Pagaste justo lo estimado', PAYMENT_EXACT],
    ['con un pago de más', '$ 400.000', 'Pagaste de más $ 53.730', PAYMENT_OF_MORE],
  ])(
    'CA-RF32-F25 %s: lo pagado dice "%s" y la diferencia "%s"',
    async (_case, paid, difference, response) => {
      await showDetail({ projection: ofMonth(response) });

      expect(screen.getByLabelText(`Este mes has pagado, ${paid}`)).toBeOnTheScreen();
      expect(screen.getByText(difference)).toBeOnTheScreen();
      expect(flat()).not.toMatch(/−|diferencia|difference|NaN|undefined/i);
    },
  );

  it('CA-RF32-F26 en otro mes el rótulo dice "Has pagado en diciembre 2026" y en el mes de hoy sigue diciendo "Este mes has pagado"', async () => {
    await showDetail({
      projection: (period) =>
        period === '2026-12'
          ? { ...WITH_INSTALLMENTS, month: period, paid: 150000, difference: -114543.21823395 }
          : { ...WITH_INSTALLMENTS, month: period },
    });
    expect(screen.getByText('Este mes has pagado')).toBeOnTheScreen();
    expect(screen.queryByText(/^Has pagado en /)).toBeNull();

    await fireEvent.press(button('Mes siguiente'));

    expect(await screen.findByText('Has pagado en diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Has pagado en diciembre 2026, $ 150.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 114.543')).toBeOnTheScreen();
    expect(screen.queryByText('Este mes has pagado')).toBeNull();
  });

  it('CA-RF32-F27 un mes sin deuda pero con pagos sí se muestra, sin el aviso de "sin pagos pendientes"', async () => {
    await showDetail({ projection: ofMonth(PAYMENT_WITHOUT_DEBT) });

    expect(screen.getByLabelText('Este mes pagas, $ 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Este mes has pagado, $ 50.000')).toBeOnTheScreen();
    expect(screen.getByText('Pagaste de más $ 50.000')).toBeOnTheScreen();
    expect(hasText(TEXT.empty)).toBe(false);
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF32-F28 sin deuda ni pagos pero con cuotas más adelante no se muestra el bloque de lo pagado', async () => {
    await showDetail({ projection: ofMonth(BEFORE_OF_FIRST_PAYMENT) });

    expect(screen.queryByText(/has pagado/i)).toBeNull();
    expect(screen.queryByText(/Te falta pagar/)).toBeNull();
    expect(screen.queryByText('Pagaste justo lo estimado')).toBeNull();
    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 1.437.626')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.next)).toBeOnTheScreen();
    expect(hasText(TEXT.empty)).toBe(false);
  });

  it('CA-RF32-F28 con todo en cero tampoco se muestra el bloque y se ve el aviso de "sin pagos pendientes"', async () => {
    await showDetail({ projection: ofMonth(EMPTY) });

    expect(screen.queryByText(/has pagado/i)).toBeNull();
    expect(screen.queryByText(/Te falta pagar/)).toBeNull();
    expect(screen.queryByText('Pagaste justo lo estimado')).toBeNull();
    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
  });

  it('CA-RF32-F18 el detalle muestra lo que responde el backend aunque las cifras no cuadren', async () => {
    await showDetail({
      projection: (month) =>
        projectionOf(month, {
          installments: 100000,
          fixedCharges: 20000,
          total: 150000,
          outstandingBalance: 999999,
          paid: 100000,
          difference: 5,
        }),
    });

    expect(screen.getByText('Pagaste de más $ 5')).toBeOnTheScreen();
    expect(screen.queryByText(/Te falta pagar/)).toBeNull();
    expect(screen.getByLabelText('Este mes has pagado, $ 100.000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Este mes pagas, $ 150.000')).toBeOnTheScreen();
    // Los pagos no descuentan lo que queda por pagar después de este mes
    expect(
      screen.getByLabelText('Te queda por pagar después de este mes, $ 999.999'),
    ).toBeOnTheScreen();
  });

  it('CA-RF32-F29 al cambiar de mes se ocultan lo pagado y la lista del mes anterior y se ve el indicador hasta que llegan los nuevos', async () => {
    await showDetail({
      projection: ofMonth(PAYMENT_PARTIAL),
      payments: () => [PAYMENT_3, PAYMENT_2],
    });
    expect(screen.getByText('Te falta pagar $ 246.270')).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de este mes')).toBeOnTheScreen();
    const projection = pending<CardProjection>();
    const payments = pending<CardPayment[]>();
    projectionRequested().mockReturnValueOnce(projection.promise);
    paymentsRequested().mockReturnValueOnce(payments.promise);

    await fireEvent.press(button('Mes siguiente'));

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(/has pagado/i)).toBeNull();
    expect(screen.queryByText(/Te falta pagar/)).toBeNull();
    expect(screen.queryByText(/Tus pagos de/)).toBeNull();
    expect(hasButton(DELETE_PAYMENT_3)).toBe(false);
    // CAMBIA con el paquete #131: con la tarjeta cargada el detalle ya muestra su «Deuda total» (CA-RF48-F22).
    expect(flatWithoutDebt()).not.toContain('$');

    await act(async () => {
      projection.resolvePromise({ ...PAYMENT_OF_MORE, month: '2026-12' });
      payments.resolvePromise([paymentOf('pago-d', { value: 70000, date: '2026-12-05' })]);
    });

    expect(await screen.findByText('Has pagado en diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('Pagaste de más $ 53.730')).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de diciembre 2026')).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
  });

  it('CA-RF32-F29 una respuesta tardía de un mes viejo no pisa la del último, tampoco en la lista de pagos', async () => {
    await showDetail();
    const projectionDec = pending<CardProjection>();
    const projectionJan = pending<CardProjection>();
    const paymentsDec = pending<CardPayment[]>();
    const paymentsJan = pending<CardPayment[]>();
    projectionRequested()
      .mockReturnValueOnce(projectionDec.promise)
      .mockReturnValueOnce(projectionJan.promise);
    paymentsRequested()
      .mockReturnValueOnce(paymentsDec.promise)
      .mockReturnValueOnce(paymentsJan.promise);
    await fireEvent.press(button('Mes siguiente'));
    await fireEvent.press(button('Mes siguiente'));
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();

    await act(async () => {
      projectionJan.resolvePromise(
        projectionOf('2027-01', {
          total: 111000,
          installments: 111000,
          paid: 25000,
          difference: -86000,
        }),
      );
      paymentsJan.resolvePromise([paymentOf('pago-e', { value: 25000, date: '2027-01-05' })]);
    });
    expect(await screen.findByText('Has pagado en enero 2027')).toBeOnTheScreen();
    await act(async () => {
      projectionDec.resolvePromise(
        projectionOf('2026-12', {
          total: 222000,
          installments: 222000,
          paid: 35000,
          difference: -187000,
        }),
      );
      paymentsDec.resolvePromise([paymentOf('pago-d', { value: 35000, date: '2026-12-05' })]);
    });

    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.getByLabelText('Has pagado en enero 2027, $ 25.000')).toBeOnTheScreen();
    expect(screen.getByText('Te falta pagar $ 86.000')).toBeOnTheScreen();
    expect(screen.getByText('Tus pagos de enero 2027')).toBeOnTheScreen();
    expect(hasButton('Eliminar el pago de $ 25.000, 5 de enero de 2027')).toBe(true);
    expect(hasButton('Eliminar el pago de $ 35.000, 5 de diciembre de 2026')).toBe(false);
    expect(screen.queryByText('Has pagado en diciembre 2026')).toBeNull();
    expect(screen.queryByText('Tus pagos de diciembre 2026')).toBeNull();
  });
});

describe('Los pagos del mes: cuándo se piden', () => {
  it('CA-RF32-F30 al abrir el detalle se piden los pagos del mes de hoy, una sola vez y a la vez que las otras consultas', async () => {
    cardRequested().mockReturnValue(pending<Card>().promise);
    projectionRequested().mockReturnValue(pending<CardProjection>().promise);
    paymentsRequested().mockReturnValue(pending<CardPayment[]>().promise);

    await renderDetail();

    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledWith(VISA_ID, '2026-11');
  });

  it('CA-RF32-F30 "Mes anterior" pide los pagos del mes nuevo una vez más y nunca se piden sin mes', async () => {
    await showDetail();

    await fireEvent.press(button('Mes anterior'));

    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(2));
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-10');
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-10']);
    expect(monthsOfPaymentsRequested().every((month) => typeof month === 'string')).toBe(true);
  });

  it('CA-RF32-F30 al recuperar el foco se vuelven a pedir con el mes que se estaba viendo', async () => {
    await showDetail();
    await fireEvent.press(button('Mes siguiente'));
    await screen.findByText('Pagas en diciembre 2026');

    await returnOnFocus();

    await waitFor(() => expect(paymentsRequested()).toHaveBeenCalledTimes(3));
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-12', '2026-12']);
  });
});

describe('Los pagos del mes: la lista', () => {
  it('CA-RF32-F31 con pagos ve "Tus pagos de este mes" y una fila por pago, con su valor, su fecha y su método', async () => {
    await showDetail({ payments: () => [PAYMENT_3, PAYMENT_2] });

    expect(screen.getByText('Tus pagos de este mes')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta')).toBeOnTheScreen();
    expect(screen.getByText('$ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('15 de noviembre de 2026 · Transferencia')).toBeOnTheScreen();
    expect(screen.getByText('Abono de la quincena')).toBeOnTheScreen();
    expect(screen.getByText('$ 50.000')).toBeOnTheScreen();
    expect(screen.getByText('10 de noviembre de 2026 · Efectivo')).toBeOnTheScreen();
  });

  it('CA-RF32-F31 las filas salen en el orden del backend: la pantalla no reordena ni agrupa', async () => {
    await showDetail({ payments: () => [PAYMENT_2, PAYMENT_3] });

    const text = flat();
    expect(text.indexOf('Abono de la quincena')).toBeGreaterThan(-1);
    expect(text.indexOf('Abono de la quincena')).toBeLessThan(text.indexOf('Pago de tarjeta'));
  });

  it('CA-RF32-F31 un pago de hoy dice "Hoy" y uno de ayer dice "Ayer"', async () => {
    await showDetail({
      payments: () => [
        paymentOf('pago-hoy', { value: 30000, date: '2026-11-19', description: 'Pago de hoy' }),
        paymentOf('pago-ayer', {
          value: 20000,
          date: '2026-11-18',
          paymentMethod: 'DEBIT',
          description: 'Pago de ayer',
        }),
      ],
    });

    expect(screen.getByText('Hoy · Transferencia')).toBeOnTheScreen();
    expect(screen.getByText('Ayer · Tarjeta débito')).toBeOnTheScreen();
    expect(screen.queryByText(/19 de noviembre de 2026 ·/)).toBeNull();
    expect(screen.queryByText(/18 de noviembre de 2026 ·/)).toBeNull();
  });

  it('CA-RF32-F31 en otro mes el encabezado dice "Tus pagos de diciembre 2026"', async () => {
    await showDetail({
      payments: (month) =>
        month === '2026-12' ? [paymentOf('pago-d', { date: '2026-12-05' })] : [],
    });

    await fireEvent.press(button('Mes siguiente'));

    expect(await screen.findByText('Tus pagos de diciembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Tus pagos de este mes')).toBeNull();
    expect(screen.getByText('5 de diciembre de 2026 · Transferencia')).toBeOnTheScreen();
  });

  it('CA-RF32-F31 tocar una fila no abre nada: los pagos no se editan', async () => {
    await showDetail({ payments: () => [PAYMENT_3, PAYMENT_2] });

    await fireEvent.press(screen.getByText('Abono de la quincena'));
    await act(async () => {});

    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByText('Nuevo pago')).toBeNull();
    expect(screen.queryByText('Editar pago')).toBeNull();
    expect(screen.queryByText(/^¿Eliminar/)).toBeNull();
    expect(registerPaymentMock()).not.toHaveBeenCalled();
    expect(deletePaymentMock()).not.toHaveBeenCalled();
  });

  it('CA-RF32-F31 cada monto se redondea al peso, sin decimales ni "NaN"', async () => {
    await showDetail({
      payments: () => [paymentOf('pago-d', { value: 100000.5, date: '2026-11-15' })],
    });

    expect(screen.getByText('$ 100.001')).toBeOnTheScreen();
    const text = flat();
    expect(text).not.toMatch(/\$ [\d.]*,/);
    expect(text).not.toMatch(/\d\.\d{1,2}(?!\d|\.)/);
    expect(text).not.toMatch(/NaN|undefined|null/);
  });

  it('CA-RF32-F32 sin pagos en el mes no hay encabezado, ni filas, ni un aviso de "sin pagos"; lo demás sigue igual', async () => {
    await showDetail({ payments: () => [] });

    expect(screen.queryByText(/Tus pagos de/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Eliminar el pago/ })).toBeNull();
    expect(screen.queryByText(/sin pagos|no has registrado|todavía no pagaste/i)).toBeNull();
    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(hasAlert()).toBe(false);
  });
});

describe('Los pagos del mes: si la lista no carga', () => {
  it.each([
    ['un error del servidor (500)', new ApiError(500, 'x'), TEXT.errorLoad],
    ['un error de datos (400)', new ApiError(400, 'x'), TEXT.errorLoad],
    ['falta de conexión', new NetworkError(), NETWORK],
  ])(
    'CA-RF32-F33 si la lista falla por %s avisa como cualquier otra consulta, con "Reintentar" y sin montos ni lista',
    async (_cause, error, notice) => {
      paymentsRequested().mockRejectedValue(error);

      await renderDetail();

      expect(await screen.findByText(notice)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(notice);
      expect(button('Reintentar')).toBeOnTheScreen();
      // CAMBIA con el paquete #131: con la tarjeta cargada el detalle ya muestra su «Deuda total» (CA-RF48-F22).
      expect(flatWithoutDebt()).not.toContain('$');
      expect(screen.queryByText(/Tus pagos de/)).toBeNull();
      expect(hasLoading()).toBe(false);
    },
  );

  it('CA-RF32-F33 si la lista responde 404 ve "Esta tarjeta ya no existe." sin "Reintentar"', async () => {
    paymentsRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));

    await renderDetail();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(hasButton('Reintentar')).toBe(false);
    // CAMBIA con el paquete #131: con la tarjeta cargada el detalle ya muestra su «Deuda total» (CA-RF48-F22).
    expect(flatWithoutDebt()).not.toContain('$');
    expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();
  });

  it('CA-RF32-F33 "Reintentar" vuelve a pedir solo la lista, una vez aunque se toque dos veces', async () => {
    paymentsRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);
    const newItem = pending<CardPayment[]>();
    paymentsRequested().mockReturnValueOnce(newItem.promise);
    const retry = button('Reintentar');

    await fireEvent.press(retry);
    await dismissWindow();
    await fireEvent.press(retry);

    expect(paymentsRequested()).toHaveBeenCalledTimes(2);
    expect(paymentsRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(cardRequested()).toHaveBeenCalledTimes(1);

    await act(async () => newItem.resolvePromise([{ ...PAYMENT_3 }]));

    expect(await screen.findByText('Tus pagos de este mes')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(hasAlert()).toBe(false);
    expect(paymentsRequested()).toHaveBeenCalledTimes(2);
  });
});
