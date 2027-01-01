import { ApiError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCardPayments,
  listCards,
  type CardProjection,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  previous,
  WITH_INSTALLMENTS,
  leaveToday,
  setToday,
  hasLoading,
  hasText,
  month,
  monthsOfPaymentsRequested,
  monthsRequested,
  showDetail,
  flat,
  flatWithoutDebt,
  projectionOf,
  projectionRequested,
  serveDetail,
  next,
  cardRequested,
  TEXT,
  VISA_ID,
} from './helpers/card-detail';
import { resetRouter, returnOnFocus } from './helpers/router-mock';
import { button, pending } from './helpers/cards';
import { dismissWindow } from './helpers/feedback';

// Detalle de la tarjeta: cambiar de mes, rótulos según el mes, meses siguientes de cada mes y volver a la
// pantalla (criteria/05-detalle-de-tarjeta.md, CA-RF30-F07 a F10, F12 y F28, CA-RF31-F02 y F08). El backend se
// simula en el borde del adaptador. Hoy es el 19 de noviembre de 2026.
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

const NEW = projectionOf('2026-12', {
  installments: 100000,
  fixedCharges: 20000,
  total: 120000,
  outstandingBalance: 599010.665859,
  projection: [
    month('2027-01', 119802.13317188, 55000, 174802.13317188, 119802.13317188),
    month('2027-02', 119802.13317188, 55000, 174802.13317188, 0),
  ],
});

describe('Detalle de la tarjeta: cambiar de mes', () => {
  it('CA-RF30-F07 "Mes anterior" muestra octubre y pide ese mes una sola vez más, sin volver a pedir la tarjeta', async () => {
    await showDetail();

    await fireEvent.press(previous());

    expect(screen.getByText('octubre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('noviembre 2026')).toBeNull();
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-10');
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    // CA-RF32-F30: los pagos registrados también se piden, del mismo mes y una sola vez más
    expect(listCardPayments).toHaveBeenCalledTimes(2);
    expect(listCardPayments).toHaveBeenLastCalledWith(VISA_ID, '2026-10');
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F07 "Mes siguiente" muestra diciembre y pide ese mes una sola vez más', async () => {
    await showDetail();

    await fireEvent.press(next());

    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(monthsRequested()).toEqual(['2026-11', '2026-12']);
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-12']);
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F08 "Mes siguiente" pasa de diciembre a enero del año siguiente y sigue disponible', async () => {
    await showDetail();
    await fireEvent.press(next());
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();

    await fireEvent.press(next());

    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2027-01');
    expect(next()).toBeEnabled();
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F08 "Mes siguiente" no tiene tope: un año y medio después sigue pidiendo meses', async () => {
    await showDetail();

    for (let i = 0; i < 20; i++) await fireEvent.press(next());

    expect(screen.getByText('julio 2028')).toBeOnTheScreen();
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2028-07');
    expect(next()).toBeEnabled();
    expect(monthsRequested()).toHaveLength(21);
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F08 "Mes anterior" no tiene tope y cruza de enero a diciembre del año anterior', async () => {
    await showDetail();

    for (let i = 0; i < 11; i++) await fireEvent.press(previous());

    expect(screen.getByText('diciembre 2025')).toBeOnTheScreen();
    expect(monthsRequested()).toEqual([
      '2026-11',
      '2026-10',
      '2026-09',
      '2026-08',
      '2026-07',
      '2026-06',
      '2026-05',
      '2026-04',
      '2026-03',
      '2026-02',
      '2026-01',
      '2025-12',
    ]);
    expect(previous()).toBeEnabled();
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F08 siguiente y anterior se compensan: se vuelve al mes de partida y se pide de nuevo', async () => {
    await showDetail();

    await fireEvent.press(next());
    await fireEvent.press(previous());

    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(monthsRequested()).toEqual(['2026-11', '2026-12', '2026-11']);
    await waitFor(() => expect(hasLoading()).toBe(false));
  });

  it('CA-RF30-F09 al cambiar de mes se ocultan las cifras del mes anterior y se ve el indicador hasta que llegan las nuevas', async () => {
    await showDetail();
    const december = pending<CardProjection>();
    projectionRequested().mockReturnValueOnce(december.promise);

    await fireEvent.press(next());

    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText('$ 346.270')).toBeNull();
    expect(screen.queryByText('$ 1.766.529')).toBeNull();
    expect(screen.queryByText('$ 264.543')).toBeNull();
    expect(screen.queryByText('febrero 2027')).toBeNull();
    // CAMBIA con el paquete #131: con la tarjeta cargada el detalle muestra su deuda total (CA-RF48-F22)
    expect(flatWithoutDebt()).not.toContain('$');
    expect(screen.queryByText(TEXT.thisMonth)).toBeNull();
    expect(screen.queryByText(TEXT.next)).toBeNull();

    await act(async () => december.resolvePromise({ ...NEW }));

    expect(await screen.findByText('$ 120.000')).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
  });

  it('CA-RF30-F10 una respuesta vieja no pisa a la última: si la de diciembre llega después que la de enero, se ven las cifras de enero', async () => {
    await showDetail();
    const december = pending<CardProjection>();
    const january = pending<CardProjection>();
    projectionRequested()
      .mockReturnValueOnce(december.promise)
      .mockReturnValueOnce(january.promise);

    await fireEvent.press(next());
    await fireEvent.press(next());
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    await act(async () =>
      january.resolvePromise(projectionOf('2027-01', { total: 111000, installments: 111000 })),
    );
    expect(await screen.findByText('$ 111.000')).toBeOnTheScreen();
    await act(async () =>
      december.resolvePromise(projectionOf('2026-12', { total: 222000, installments: 222000 })),
    );

    expect(screen.getByText('$ 111.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 222.000')).toBeNull();
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.queryByText('diciembre 2026')).toBeNull();
  });

  it('CA-RF30-F10 una respuesta vieja que falla tarde tampoco muestra un aviso sobre las cifras de la última', async () => {
    await showDetail();
    const december = pending<CardProjection>();
    const january = pending<CardProjection>();
    projectionRequested()
      .mockReturnValueOnce(december.promise)
      .mockReturnValueOnce(january.promise);
    await fireEvent.press(next());
    await fireEvent.press(next());
    await act(async () =>
      january.resolvePromise(projectionOf('2027-01', { total: 111000, installments: 111000 })),
    );
    await screen.findByText('$ 111.000');

    await act(async () => december.rejectPromise(new ApiError(500, 'x')));
    await dismissWindow();

    expect(screen.getByText('$ 111.000')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
  });
});

describe('Detalle de la tarjeta: los rótulos dicen el mes', () => {
  it('CA-RF30-F12 en el mes de hoy dice "Este mes pagas" y en otro mes "Pagas en diciembre 2026"', async () => {
    await showDetail();
    expect(screen.getByText('Este mes pagas')).toBeOnTheScreen();
    expect(screen.queryByText(/^Pagas en /)).toBeNull();

    await fireEvent.press(next());

    expect(await screen.findByText('Pagas en diciembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Este mes pagas')).toBeNull();
  });

  it('CA-RF30-F12 con un mes pasado sigue diciendo "Pagas en octubre 2026", sin otro texto', async () => {
    await showDetail();

    await fireEvent.press(previous());

    expect(await screen.findByText('Pagas en octubre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Este mes pagas')).toBeNull();
  });

  it('CA-RF30-F12 al volver al mes de hoy el rótulo vuelve a decir "Este mes pagas"', async () => {
    await showDetail();
    await fireEvent.press(next());
    await screen.findByText('Pagas en diciembre 2026');

    await fireEvent.press(previous());

    expect(await screen.findByText('Este mes pagas')).toBeOnTheScreen();
    expect(screen.queryByText(/^Pagas en /)).toBeNull();
  });

  it('CA-RF31-F02 en otro mes lo que queda por pagar dice "después de diciembre 2026" y en el de hoy "después de este mes"', async () => {
    await showDetail();
    expect(screen.getByText('Te queda por pagar después de este mes')).toBeOnTheScreen();

    await fireEvent.press(next());

    expect(
      await screen.findByText('Te queda por pagar después de diciembre 2026'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Te queda por pagar después de este mes')).toBeNull();
  });
});

describe('Detalle de la tarjeta: los meses siguientes de cada mes', () => {
  it('CA-RF31-F08 al cambiar de mes se ve lo que responde el backend para ese mes y solo sus meses siguientes', async () => {
    await showDetail({
      projection: (period) => (period === '2026-12' ? NEW : WITH_INSTALLMENTS),
    });
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 264.543')).toBeOnTheScreen();

    await fireEvent.press(next());

    expect(await screen.findByText('Pagas en diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 120.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 100.000')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 20.000')).toBeOnTheScreen();
    expect(screen.getByText('Te queda por pagar después de diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 599.011')).toBeOnTheScreen();
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(screen.getByText('febrero 2027')).toBeOnTheScreen();
    // "diciembre 2026" ya solo está en el selector: la fila de la lista anterior desapareció
    expect(screen.getAllByText('diciembre 2026')).toHaveLength(1);
    expect(screen.queryByText('$ 264.543')).toBeNull();
    expect(screen.queryByText('$ 346.270')).toBeNull();
  });
});

describe('Detalle de la tarjeta: al volver a la pantalla', () => {
  it('CA-RF30-F28 al recuperar el foco vuelve a pedir los pagos del mismo mes y muestra las cifras nuevas', async () => {
    await showDetail();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    // Desactivó un cargo fijo en "Cargos fijos": el total del mes es menor
    projectionRequested().mockImplementation(async (_id, period) =>
      projectionOf(period, {
        installments: 291270.05016469,
        fixedCharges: 10000,
        total: 301270.05016469,
      }),
    );

    await returnOnFocus();

    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(2));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    // CA-RF32-F30: los pagos registrados se vuelven a pedir con el mismo mes
    await waitFor(() => expect(listCardPayments).toHaveBeenCalledTimes(2));
    expect(listCardPayments).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    expect(await screen.findByText('$ 301.270')).toBeOnTheScreen();
    expect(screen.queryByText('$ 346.270')).toBeNull();
    expect(screen.getByText('Cargos fijos $ 10.000')).toBeOnTheScreen();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
  });

  it('CA-RF30-F28 si el usuario estaba en otro mes, vuelve a pedir ese mes y el selector no cambia', async () => {
    await showDetail();
    await fireEvent.press(next());
    await fireEvent.press(next());
    await screen.findByText('Pagas en enero 2027');

    await returnOnFocus();

    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(4));
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2027-01');
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(monthsRequested()).toEqual(['2026-11', '2026-12', '2027-01', '2027-01']);
    await waitFor(() => expect(listCardPayments).toHaveBeenCalledTimes(4));
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-12', '2027-01', '2027-01']);
  });

  it('CA-RF30-F28 mientras llega la respuesta nueva se siguen viendo las cifras que ya estaban, sin indicador', async () => {
    await showDetail();
    const newItem = pending<CardProjection>();
    projectionRequested().mockReturnValueOnce(newItem.promise);

    await returnOnFocus();

    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.766.529')).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);

    await act(async () =>
      newItem.resolvePromise(projectionOf('2026-11', { total: 77000, installments: 77000 })),
    );

    expect(await screen.findByText('$ 77.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 346.270')).toBeNull();
  });

  it('CA-RF30-F28 si la consulta nueva falla, se ve el aviso de error en vez de las cifras viejas', async () => {
    await showDetail();
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));

    await returnOnFocus();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
    expect(screen.queryByText('$ 346.270')).toBeNull();
    expect(hasText(TEXT.thisMonth)).toBe(false);
    expect(button('Reintentar')).toBeOnTheScreen();
  });
});
