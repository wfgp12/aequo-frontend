import { ApiError, NetworkError } from '@/lib/api/client';
import { updateCard, createCard, deleteCard, listCards } from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AMEX, createServerOfCards } from './helpers/cards-data';
import {
  leaveToday,
  setToday,
  hasLoading,
  hasText,
  showDetail,
  projectionRequested,
  serveDetail,
  cardRequested,
  TEXT,
  VISA,
  VISA_ID,
} from './helpers/card-detail';
import { resetRouter, router } from './helpers/router-mock';
import { button, switchItem, NETWORK, VIEW_ALL, backFromSheet } from './helpers/cards';
import { expectInWindow } from './helpers/feedback';

// Detalle de la tarjeta: lo que se hace desde él, "Editar tarjeta" (la misma hoja de 5.1.3), eliminar y "Ver
// cargos fijos" (criteria/05-detalle-de-tarjeta.md, CA-RF30-F24 a F27). El backend se simula en el borde del
// adaptador. Hoy es el 19 de noviembre de 2026.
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

const updateMock = jest.mocked(updateCard);
const deleteMock = jest.mocked(deleteCard);

beforeEach(() => {
  setToday();
  resetRouter();
  jest.mocked(listCards).mockReset();
  jest.mocked(createCard).mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

const fieldAlias = () => screen.getByLabelText('Alias');
const fieldRate = () => screen.getByLabelText('Tasa de interés E.A.');
const INSTALLMENT = 'Compras a 1 cuota sin intereses';
const sheetOpen = () => screen.queryByLabelText('Alias', VIEW_ALL) !== null;
const dialogOpen = () => screen.queryByText('¿Eliminar esta tarjeta?') !== null;

/** El detalle de "Visa Bancolombia" con un servidor en memoria: lo que se guarda o elimina es lo que se vuelve a pedir. */
async function withServer() {
  const server = createServerOfCards([VISA, AMEX]);
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  deleteMock.mockImplementation(async (id) => server.deleteMock(id));
  await showDetail({ server });
  return server;
}
async function openSheet() {
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}
async function openDialog() {
  await openSheet();
  await fireEvent.press(button('Eliminar tarjeta'));
  await screen.findByText('¿Eliminar esta tarjeta?');
}

describe('Detalle de la tarjeta: "Editar tarjeta"', () => {
  it('CA-RF30-F24 abre la hoja con los datos de la tarjeta, sus botones y la nota de la tasa, sin llamar al backend', async () => {
    await showDetail();

    await fireEvent.press(button('Editar tarjeta'));

    expect(await screen.findByText('Guardar tarjeta')).toBeOnTheScreen();
    // El título de la hoja y el botón del detalle dicen igual
    expect(screen.getAllByText('Editar tarjeta')).toHaveLength(2);
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
    expect(fieldRate()).toHaveDisplayValue('29,21');
    expect(switchItem(INSTALLMENT)).toBeChecked();
    expect(button('Guardar tarjeta')).toBeOnTheScreen();
    expect(button('Cargos fijos')).toBeOnTheScreen();
    expect(button('Eliminar tarjeta')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían.',
      ),
    ).toBeOnTheScreen();
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF30-F24 con otra tarjeta (sin cuota única) muestra los datos de esa tarjeta', async () => {
    const server = createServerOfCards([VISA, AMEX]);
    await showDetail({ server, params: { id: AMEX.id, name: 'Amex' } });

    await openSheet();

    expect(fieldAlias()).toHaveDisplayValue('Amex');
    expect(fieldRate()).toHaveDisplayValue('24,21');
    expect(switchItem(INSTALLMENT)).not.toBeChecked();
  });

  it('CA-RF30-F24 "Volver" de la hoja la cierra sin guardar y deja el detalle como estaba', async () => {
    await showDetail();
    await openSheet();
    await fireEvent.changeText(fieldAlias(), 'Cambio sin guardar');

    await fireEvent.press(backFromSheet('Editar tarjeta'));

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateMock).not.toHaveBeenCalled();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF30-F24 lo escrito y no guardado se descarta: al volver a abrir la hoja se ven los datos de la tarjeta', async () => {
    await showDetail();
    await openSheet();
    await fireEvent.changeText(fieldAlias(), 'Cambio sin guardar');
    await fireEvent.press(backFromSheet('Editar tarjeta'));
    await waitFor(() => expect(sheetOpen()).toBe(false));

    await openSheet();

    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
  });

  it('CA-RF30-F25 al guardar el alias y la tasa nuevos, la hoja se cierra, se vuelve a pedir la tarjeta y el detalle muestra el título y la tasa nuevos', async () => {
    await withServer();
    await openSheet();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');
    await fireEvent.changeText(fieldRate(), '31,5');

    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, {
      name: 'Visa Oro',
      effectiveAnnualRate: 0.315,
    });
    await waitFor(() => expect(cardRequested()).toHaveBeenCalledTimes(2));
    expect(cardRequested()).toHaveBeenLastCalledWith(VISA_ID);
    expect(await screen.findByText('Visa Oro')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 31,5 % E.A.')).toBeOnTheScreen();
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(screen.queryByText('Tasa 29,21 % E.A.')).toBeNull();
  });

  it('CA-RF30-F25 al guardar solo se vuelve a pedir la tarjeta: los pagos del mes no cambian', async () => {
    await withServer();
    await openSheet();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');

    await fireEvent.press(button('Guardar tarjeta'));

    await waitFor(() => expect(cardRequested()).toHaveBeenCalledTimes(2));
    await screen.findByText('Visa Oro');
    await act(async () => {});
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
  });

  it('CA-RF30-F25 al volver a abrir "Editar tarjeta" la hoja muestra los datos guardados', async () => {
    await withServer();
    await openSheet();
    await fireEvent.changeText(fieldAlias(), 'Visa Oro');
    await fireEvent.changeText(fieldRate(), '31,5');
    await fireEvent.press(button('Guardar tarjeta'));
    await screen.findByText('Visa Oro');
    await waitFor(() => expect(sheetOpen()).toBe(false));

    await openSheet();

    expect(fieldAlias()).toHaveDisplayValue('Visa Oro');
    expect(fieldRate()).toHaveDisplayValue('31,5');
  });
});

describe('Detalle de la tarjeta: eliminar desde el detalle', () => {
  it.each([
    ['204', async () => undefined],
    [
      '404 (ya estaba eliminada)',
      async () => {
        throw new ApiError(404, 'Tarjeta no encontrada');
      },
    ],
  ])(
    'CA-RF30-F26 si el backend responde %s, cierra diálogo y hoja y regresa a "Mis tarjetas" sin volver a pedir nada ni avisar',
    async (_response, respond) => {
      await withServer();
      deleteMock.mockImplementation(respond);
      await openDialog();

      await fireEvent.press(button('Eliminar'));

      await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(dialogOpen()).toBe(false));
      await waitFor(() => expect(sheetOpen()).toBe(false));
      await act(async () => {});
      expect(deleteMock).toHaveBeenCalledTimes(1);
      expect(deleteMock).toHaveBeenCalledWith(VISA_ID);
      expect(router.back).toHaveBeenCalledTimes(1);
      expect(cardRequested()).toHaveBeenCalledTimes(1);
      expect(projectionRequested()).toHaveBeenCalledTimes(1);
      expect(hasText(TEXT.isResourceGone)).toBe(false);
      expect(hasText(TEXT.errorLoad)).toBe(false);
      expect(screen.queryByRole('alert')).toBeNull();
      expect(hasLoading()).toBe(false);
    },
  );

  it.each([
    ['con pagos registrados (409)', new ApiError(409, 'x'), /ya tiene compras o pagos registrados/],
    ['sin conexión', new NetworkError(), new RegExp(NETWORK)],
    ['con un error del servidor (500)', new ApiError(500, 'x'), /No pudimos eliminar tu tarjeta/],
  ])(
    'CA-RF30-F26 si falla %s, avisa en la ventana, la confirmación se cierra y no se regresa',
    async (_case, error, notice) => {
      await withServer();
      deleteMock.mockRejectedValueOnce(error);
      await openDialog();

      await fireEvent.press(button('Eliminar'));

      await expectInWindow(notice);
      expect(dialogOpen()).toBe(false);
      expect(router.back).not.toHaveBeenCalled();
      expect(screen.queryByText(TEXT.isResourceGone, VIEW_ALL)).toBeNull();
      expect(screen.getByText('Visa Bancolombia', VIEW_ALL)).toBeOnTheScreen();
    },
  );
});

describe('Detalle de la tarjeta: "Ver cargos fijos"', () => {
  it('CA-RF30-F27 lleva a los cargos fijos de la tarjeta, una sola vez, sin enviar nada al backend y sin cambiar el detalle', async () => {
    await showDetail();

    await fireEvent.press(button('Ver cargos fijos'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/cards/[id]/charges',
      params: { id: VISA_ID, name: 'Visa Bancolombia' },
    });
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('$ 346.270')).toBeOnTheScreen();
    expect(sheetOpen()).toBe(false);
  });

  it('CA-RF30-F27 lleva el nombre real de la tarjeta (el que responde el backend), no el de la ruta', async () => {
    await showDetail({ params: { id: VISA_ID, name: 'Visa Vieja' } });

    await fireEvent.press(button('Ver cargos fijos'));

    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/cards/[id]/charges',
      params: { id: VISA_ID, name: 'Visa Bancolombia' },
    });
  });
});
