import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCardPayments,
  listCards,
  type CardProjection,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  previous,
  BEFORE_OF_FIRST_PAYMENT,
  leaveToday,
  renderDetail,
  setToday,
  hasButton,
  hasLoading,
  hasText,
  monthsOfPaymentsRequested,
  monthsRequested,
  showDetail,
  flat,
  flatWithoutDebt,
  projectionRequested,
  serveDetail,
  next,
  ONLY_CHARGES,
  cardRequested,
  TEXT,
  EMPTY,
  VISA,
  VISA_ID,
} from './helpers/card-detail';
import { withCode, routeNotFound } from './helpers/errors';
import { resetRouter, router } from './helpers/router-mock';
import { button, pending, NETWORK } from './helpers/cards';
import { dismissWindow } from './helpers/feedback';

// Detalle de la tarjeta: casos con ceros, errores, reintentos, tarjeta que ya no existe y cuándo aparecen los
// botones de la tarjeta (criteria/05-detalle-de-tarjeta.md, CA-RF30-F15 a F23 y F30). El backend se simula en el
// borde del adaptador. Hoy es el 19 de noviembre de 2026.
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

const hasAlert = () => screen.queryByRole('alert') !== null;
const withoutFigures = () => {
  // CAMBIA con el paquete #131: con la tarjeta cargada el detalle muestra su deuda total (CA-RF48-F22)
  expect(flatWithoutDebt()).not.toContain('$');
  expect(hasText(TEXT.thisMonth)).toBe(false);
  expect(hasText(TEXT.next)).toBe(false);
  expect(hasText(TEXT.empty)).toBe(false);
};
const withTitle = () => {
  expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
  expect(button('Volver')).toBeOnTheScreen();
  expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
};
const withoutButtonsOfTheCard = () => {
  expect(hasButton('Editar tarjeta')).toBe(false);
  expect(hasButton('Ver cargos fijos')).toBe(false);
};

describe('Detalle de la tarjeta: casos con ceros', () => {
  it('CA-RF30-F15 un mes sin pagos pero con cuotas más adelante muestra "$ 0" y lo que queda por pagar, sin el aviso de "sin pagos"', async () => {
    await showDetail({ projection: (month) => ({ ...BEFORE_OF_FIRST_PAYMENT, month }) });

    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 0')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 0')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 0')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.byPayThisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 1.437.626')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.next)).toBeOnTheScreen();
    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    expect(hasText(TEXT.empty)).toBe(false);
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF30-F16 una tarjeta con solo cargos fijos muestra el total, "$ 0" por pagar después y no "Próximos meses"', async () => {
    await showDetail({ projection: (month) => ({ ...ONLY_CHARGES, month }) });

    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(screen.getByText('$ 55.000')).toBeOnTheScreen();
    expect(screen.getByText('Cuotas $ 0')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos $ 55.000')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.byPayThisMonth)).toBeOnTheScreen();
    expect(screen.getByLabelText('Te queda por pagar después de este mes, $ 0')).toBeOnTheScreen();
    expect(hasText(TEXT.next)).toBe(false);
    expect(hasText(TEXT.empty)).toBe(false);
  });

  it('CA-RF30-F17 una tarjeta sin compras ni cargos muestra un texto amigable y el selector, sin tablas vacías', async () => {
    await showDetail({ projection: (month) => ({ ...EMPTY, month }) });

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.thisMonth)).toBeNull();
    expect(screen.queryByText('$ 0')).toBeNull();
    // CAMBIA con el paquete #131: con la tarjeta cargada el detalle muestra su deuda total (CA-RF48-F22)
    expect(flatWithoutDebt()).not.toContain('$');
    expect(screen.queryByText(/^Cuotas/)).toBeNull();
    expect(screen.queryByText(/^Cargos fijos/)).toBeNull();
    expect(screen.queryByText(/Te queda por pagar/)).toBeNull();
    expect(screen.queryByText(TEXT.next)).toBeNull();
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF30-F17 en una tarjeta sin pagos los botones "Editar tarjeta" y "Ver cargos fijos" siguen disponibles', async () => {
    await showDetail({ projection: (month) => ({ ...EMPTY, month }) });

    expect(button('Editar tarjeta')).toBeOnTheScreen();
    expect(button('Ver cargos fijos')).toBeOnTheScreen();
  });
});

describe('Detalle de la tarjeta: cuando una consulta falla', () => {
  it.each([500, 400])(
    'CA-RF30-F18 si la proyección responde %s avisa con "Reintentar", sin montos, y el título, "Volver" y el selector siguen',
    async (status) => {
      projectionRequested().mockRejectedValue(new ApiError(status, 'mensaje del backend'));

      await renderDetail();

      expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
      expect(button('Reintentar')).toBeOnTheScreen();
      withoutFigures();
      withTitle();
      expect(screen.queryByText('mensaje del backend')).toBeNull();
      expect(hasLoading()).toBe(false);
    },
  );

  it.each([500, 400])(
    'CA-RF30-F18 si la tarjeta responde %s avisa igual y tampoco se ven "Editar tarjeta" ni "Ver cargos fijos"',
    async (status) => {
      cardRequested().mockRejectedValue(new ApiError(status, 'mensaje del backend'));

      await renderDetail();

      expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
      expect(button('Reintentar')).toBeOnTheScreen();
      withoutFigures();
      withTitle();
      withoutButtonsOfTheCard();
      expect(screen.queryByText('mensaje del backend')).toBeNull();
    },
  );

  it('CA-RF30-F19 sin conexión avisa con "Reintentar" y el título, "Volver" y el selector siguen visibles', async () => {
    projectionRequested().mockRejectedValue(new NetworkError());

    await renderDetail();

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(NETWORK);
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(hasText(TEXT.errorLoad)).toBe(false);
    withTitle();
    withoutFigures();
  });

  it('CA-RF30-F19 sin conexión al pedir la tarjeta avisa igual', async () => {
    cardRequested().mockRejectedValue(new NetworkError());

    await renderDetail();

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    withTitle();
  });
});

describe('Detalle de la tarjeta: "Reintentar"', () => {
  it('CA-RF30-F20 si falló la proyección, "Reintentar" vuelve a pedir solo la proyección de ese mes, una vez aunque se toque dos veces', async () => {
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);
    const newItem = pending<CardProjection>();
    projectionRequested().mockReturnValueOnce(newItem.promise);
    const retry = button('Reintentar');

    await fireEvent.press(retry);
    await fireEvent.press(retry);

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(hasText(TEXT.errorLoad)).toBe(false);
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-11');
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    // Solo se vuelve a pedir lo que falló: los pagos del mes ya habían llegado (CA-RF32-F33)
    expect(listCardPayments).toHaveBeenCalledTimes(1);

    await act(async () => newItem.resolvePromise({ ...BEFORE_OF_FIRST_PAYMENT }));

    expect(await screen.findByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
    expect(hasAlert()).toBe(false);
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF30-F20 si falló la tarjeta, "Reintentar" vuelve a pedir solo la tarjeta, una vez aunque se toque dos veces', async () => {
    cardRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);
    const retry = button('Reintentar');

    await fireEvent.press(retry);
    await fireEvent.press(retry);

    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(cardRequested()).toHaveBeenLastCalledWith(VISA_ID);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Editar tarjeta' })).toBeOnTheScreen();
    expect(await screen.findByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(listCardPayments).toHaveBeenCalledTimes(1);
  });

  it('CA-RF30-F20 si fallaron las dos, "Reintentar" las vuelve a pedir una vez cada una', async () => {
    cardRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    await fireEvent.press(button('Reintentar'));

    await screen.findByRole('button', { name: 'Editar tarjeta' });
    expect(cardRequested()).toHaveBeenCalledTimes(2);
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
    expect(listCardPayments).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(TEXT.thisMonth)).toBeOnTheScreen();
  });

  it('CA-RF30-F20 pide el mes que se estaba viendo, no el de hoy', async () => {
    await showDetail();
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await fireEvent.press(previous());
    await screen.findByText(TEXT.errorLoad);

    await fireEvent.press(button('Reintentar'));

    await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(3));
    expect(monthsRequested()).toEqual(['2026-11', '2026-10', '2026-10']);
    // Los pagos de octubre llegaron bien: no se vuelven a pedir al reintentar (CA-RF32-F33)
    expect(monthsOfPaymentsRequested()).toEqual(['2026-11', '2026-10']);
    expect(screen.getByText('octubre 2026')).toBeOnTheScreen();
    expect(await screen.findByText('Pagas en octubre 2026')).toBeOnTheScreen();
  });

  it('CA-RF30-F20 si al reintentar vuelve a fallar, se ve de nuevo el aviso', async () => {
    projectionRequested().mockRejectedValue(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
  });

  it('CA-RF30-F21 con un aviso de error, cambiar de mes lo intenta de nuevo: el aviso se va, se ve el indicador y se pide el mes nuevo', async () => {
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);
    const newItem = pending<CardProjection>();
    projectionRequested().mockReturnValueOnce(newItem.promise);

    await fireEvent.press(previous());

    expect(hasText(TEXT.errorLoad)).toBe(false);
    expect(hasAlert()).toBe(false);
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.getByText('octubre 2026')).toBeOnTheScreen();
    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-10');

    await act(async () => newItem.resolvePromise({ ...BEFORE_OF_FIRST_PAYMENT, month: '2026-10' }));

    expect(await screen.findByText('Pagas en octubre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.437.626')).toBeOnTheScreen();
  });

  it('CA-RF30-F21 con un aviso de error, "Mes siguiente" también pide el mes nuevo', async () => {
    projectionRequested().mockRejectedValueOnce(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    await fireEvent.press(next());

    expect(projectionRequested()).toHaveBeenLastCalledWith(VISA_ID, '2026-12');
    expect(await screen.findByText('Pagas en diciembre 2026')).toBeOnTheScreen();
    expect(hasAlert()).toBe(false);
  });
});

describe('Detalle de la tarjeta: la tarjeta ya no existe', () => {
  const noExistsIn: [string, () => void][] = [
    [
      'la proyección',
      () => projectionRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada')),
    ],
    [
      'la tarjeta',
      () => cardRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada')),
    ],
  ];

  it.each(noExistsIn)(
    'CA-RF30-F22 si el backend responde 404 a %s, avisa que ya no existe, sin reintentar, sin selector, sin cifras y sin botones de la tarjeta',
    async (_query, fail) => {
      fail();

      await renderDetail();

      expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
      await waitFor(() => expect(hasLoading()).toBe(false));
      expect(screen.queryByText('Reintentar')).toBeNull();
      expect(hasButton('Reintentar')).toBe(false);
      expect(hasButton('Mes anterior')).toBe(false);
      expect(hasButton('Mes siguiente')).toBe(false);
      expect(screen.queryByText('noviembre 2026')).toBeNull();
      withoutFigures();
      withoutButtonsOfTheCard();
      expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();
    },
  );

  it.each(noExistsIn)(
    'CA-RF30-F22 con 404 en %s, "Volver" sigue disponible y regresa a "Mis tarjetas"',
    async (_query, fail) => {
      fail();
      await renderDetail();
      await screen.findByText(TEXT.isResourceGone);

      await fireEvent.press(button('Volver'));
      await dismissWindow();

      expect(router.back).toHaveBeenCalledTimes(1);
    },
  );

  it('CA-RF30-F22 si ya había cargado y al cambiar de mes el backend responde 404, no queda nada de lo anterior', async () => {
    await showDetail();
    projectionRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));

    await fireEvent.press(next());

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(hasButton('Mes siguiente')).toBe(false);
    withoutFigures();
    withoutButtonsOfTheCard();
  });

  it.each([
    ['la proyección', () => projectionRequested().mockRejectedValue(new ApiError(401, 'x'))],
    ['la tarjeta', () => cardRequested().mockRejectedValue(new ApiError(401, 'x'))],
  ])(
    'CA-RF30-F23 ante un 401 en %s la pantalla no muestra un aviso de error propio',
    async (_query, fail) => {
      fail();

      await renderDetail();
      await waitFor(() => expect(projectionRequested()).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(cardRequested()).toHaveBeenCalledTimes(1));
      await act(async () => {});

      expect(hasAlert()).toBe(false);
      expect(hasText(TEXT.errorLoad)).toBe(false);
      expect(hasText(TEXT.isResourceGone)).toBe(false);
      expect(hasText(NETWORK)).toBe(false);
      expect(hasButton('Reintentar')).toBe(false);
    },
  );
});

describe('Detalle de la tarjeta: cuándo aparecen "Editar tarjeta" y "Ver cargos fijos"', () => {
  it('CA-RF30-F30 mientras la tarjeta no responde no se ven, aunque ya hayan llegado los pagos; al llegar se ven los dos', async () => {
    const card = pending<Card>();
    cardRequested().mockReturnValue(card.promise);

    await renderDetail();
    await screen.findByText(TEXT.thisMonth);

    withoutButtonsOfTheCard();

    await act(async () => card.resolvePromise({ ...VISA }));

    expect(await screen.findByRole('button', { name: 'Editar tarjeta' })).toBeOnTheScreen();
    expect(button('Ver cargos fijos')).toBeOnTheScreen();
  });

  it('CA-RF30-F30 si la tarjeta falló no se ven, aunque hayan llegado los pagos', async () => {
    cardRequested().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    withoutButtonsOfTheCard();
  });

  it('CA-RF30-F30 si la tarjeta llegó, se ven los dos aunque la proyección haya fallado', async () => {
    projectionRequested().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    expect(button('Editar tarjeta')).toBeOnTheScreen();
    expect(button('Ver cargos fijos')).toBeOnTheScreen();
  });

  it('CA-RF30-F30 si la tarjeta llegó, se ven los dos también mientras se carga otro mes', async () => {
    await showDetail();
    projectionRequested().mockReturnValueOnce(pending<CardProjection>().promise);

    await fireEvent.press(next());

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(button('Editar tarjeta')).toBeOnTheScreen();
    expect(button('Ver cargos fijos')).toBeOnTheScreen();
  });
});

// criteria/08-codigos-de-error.md
describe('Detalle de la tarjeta: códigos de error al cargar', () => {
  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA dice que ya no existe, sin "Reintentar"', async () => {
    projectionRequested().mockRejectedValue(withCode(404, 'CARD_NOT_FOUND'));

    await renderDetail();

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(hasButton('Reintentar')).toBe(false);
  });

  it.each([
    ['CA-RNF04-15', 'una dirección que no existe', routeNotFound()],
    ['CA-RNF04-17', 'HTTP_ERROR', withCode(429, 'HTTP_ERROR', 'Too Many Requests')],
    ['CA-RNF04-17', 'INTERNAL_ERROR', withCode(500, 'INTERNAL_ERROR', 'Internal server error')],
  ])('%s con %s muestra el texto general y deja reintentar', async (_id, _case, failure) => {
    projectionRequested().mockRejectedValueOnce(failure);
    await renderDetail();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.isResourceGone)).toBeNull();
    expect(screen.queryByText(failure.message)).toBeNull();

    await fireEvent.press(button('Reintentar'));

    await waitFor(() => expect(screen.queryByText(TEXT.errorLoad)).toBeNull());
    expect(projectionRequested()).toHaveBeenCalledTimes(2);
  });
});
