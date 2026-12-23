import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCardPayment,
  deleteCard,
  listCardPayments,
  listCards,
  getProjection,
  getCard,
  createCardPayment,
  type CardProjection,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  previous,
  WITH_INSTALLMENTS,
  renderDetail,
  setToday,
  leaveToday,
  hasButton,
  hasLoading,
  showDetail,
  flat,
  flatWithoutDebt,
  ScreenOfDetail,
  projectionRequested,
  serveDetail,
  next,
  WITHOUT_DATA_OF_THE_API,
  cardRequested,
  TECHNICAL_OF_DETAIL,
  TEXT,
  EMPTY,
  VISA,
  VISA_ID,
} from './helpers/card-detail';
import { resetRouter, router, setRouteParams } from './helpers/router-mock';
import { button, pending, NETWORK } from './helpers/cards';

// Detalle de la tarjeta (ruta /tarjetas/[id]): entrada, título, carga, selector de mes y accesibilidad
// (criteria/05-detalle-de-tarjeta.md, CA-RF30-F03 a F06, F31 a F33). El backend se simula en el borde del
// adaptador (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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

const listMock = jest.mocked(listCards);

beforeEach(() => {
  setToday();
  resetRouter();
  listMock.mockReset();
  jest.mocked(createCard).mockReset();
  jest.mocked(updateCard).mockReset();
  jest.mocked(deleteCard).mockReset();
  serveDetail();
});
afterEach(() => leaveToday());

/** Las dos consultas sin respuesta todavía: el arranque en frío de Render (RNF-02). */
async function renderWithoutResponses() {
  const card = pending<Card>();
  const payments = pending<CardProjection>();
  cardRequested().mockReturnValue(card.promise);
  projectionRequested().mockReturnValue(payments.promise);
  await renderDetail();
  return { card, payments };
}

describe('Detalle de la tarjeta: título', () => {
  it('CA-RF30-F03 muestra el nombre de la tarjeta como título y "Volver" regresa a la pantalla anterior', async () => {
    await showDetail();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    await fireEvent.press(button('Volver'));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF30-F03 cuando carga la tarjeta ve debajo del título su tasa, con el mismo texto de la lista', async () => {
    await showDetail();

    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    const text = flat();
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('Tasa 29,21 % E.A.'));
  });

  it('CA-RF30-F03 la tasa solo aparece cuando llega la tarjeta: el título ya está desde el principio', async () => {
    const { card, payments } = await renderWithoutResponses();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText(/^Tasa /)).toBeNull();

    await act(async () => {
      card.resolvePromise({ ...VISA });
      payments.resolvePromise({ ...WITH_INSTALLMENTS });
    });

    expect(await screen.findByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
  });

  it('CA-RF30-F03 sin nombre en la ruta el título es "Tarjeta" hasta que llega la tarjeta y entonces su nombre', async () => {
    setRouteParams({ id: VISA_ID });
    const card = pending<Card>();
    cardRequested().mockReturnValue(card.promise);

    await render(<ScreenOfDetail />);

    expect(screen.getByText('Tarjeta')).toBeOnTheScreen();
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(button('Volver')).toBeOnTheScreen();

    await act(async () => card.resolvePromise({ ...VISA }));

    expect(await screen.findByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText('Tarjeta')).toBeNull();
  });

  it('CA-RF30-F03 si el nombre del backend es distinto del de la ruta, se ve el del backend', async () => {
    setRouteParams({ id: VISA_ID, name: 'Visa Vieja' });
    const card = pending<Card>();
    cardRequested().mockReturnValue(card.promise);

    await render(<ScreenOfDetail />);
    expect(screen.getByText('Visa Vieja')).toBeOnTheScreen();

    await act(async () => card.resolvePromise({ ...VISA }));

    expect(await screen.findByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText('Visa Vieja')).toBeNull();
  });
});

describe('Detalle de la tarjeta: carga', () => {
  it('CA-RF30-F04 al entrar pide la tarjeta y los pagos del mes de hoy, una sola vez cada una y a la vez', async () => {
    const { card, payments } = await renderWithoutResponses();

    // Salen las tres sin esperar a que otra responda (CA-RF32-F30: ahora también los pagos registrados del mes)
    expect(getProjection).toHaveBeenCalledTimes(1);
    expect(getProjection).toHaveBeenCalledWith(VISA_ID, '2026-11');
    expect(getCard).toHaveBeenCalledTimes(1);
    expect(getCard).toHaveBeenCalledWith(VISA_ID);
    expect(listCardPayments).toHaveBeenCalledTimes(1);
    expect(listCardPayments).toHaveBeenCalledWith(VISA_ID, '2026-11');

    await act(async () => {
      card.resolvePromise({ ...VISA });
      payments.resolvePromise({ ...WITH_INSTALLMENTS });
    });
  });

  it('CA-RF30-F04 una vez cargado no pide nada más: ni la lista de tarjetas, ni otros meses, ni guarda o elimina', async () => {
    await showDetail();
    await act(async () => {});

    expect(getProjection).toHaveBeenCalledTimes(1);
    expect(getCard).toHaveBeenCalledTimes(1);
    // Solo se suman los pagos registrados del mes (CA-RF32-F30): nada de registrar ni eliminar pagos
    expect(listCardPayments).toHaveBeenCalledTimes(1);
    expect(createCardPayment).not.toHaveBeenCalled();
    expect(deleteCardPayment).not.toHaveBeenCalled();
    expect(listMock).not.toHaveBeenCalled();
    expect(updateCard).not.toHaveBeenCalled();
    expect(createCard).not.toHaveBeenCalled();
    expect(deleteCard).not.toHaveBeenCalled();
  });

  it('CA-RF30-F04 el mes se pide con el mes del dispositivo, no con uno fijo (en enero pide 2026-01)', async () => {
    jest.setSystemTime(new Date(2026, 0, 15, 12));

    await showDetail();

    expect(getProjection).toHaveBeenCalledWith(VISA_ID, '2026-01');
    expect(listCardPayments).toHaveBeenCalledWith(VISA_ID, '2026-01');
    expect(screen.getByText('enero 2026')).toBeOnTheScreen();
  });

  it('CA-RF30-F04 la tarjeta que se pide es la de la ruta, no una fija', async () => {
    await showDetail({ params: { id: 'otra-tarjeta', name: 'Amex' } });

    expect(getProjection).toHaveBeenCalledWith('otra-tarjeta', '2026-11');
    expect(getCard).toHaveBeenCalledWith('otra-tarjeta');
    expect(listCardPayments).toHaveBeenCalledWith('otra-tarjeta', '2026-11');
  });

  it('CA-RF30-F05 mientras carga solo se ve el indicador con el título, "Volver" y el selector, sin montos ni avisos ni botones de la tarjeta', async () => {
    const { card, payments } = await renderWithoutResponses();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    // CAMBIA con el paquete #131: con la tarjeta cargada el detalle muestra su deuda total (CA-RF48-F22)
    expect(flatWithoutDebt()).not.toContain('$');
    expect(screen.queryByText(TEXT.thisMonth)).toBeNull();
    expect(screen.queryByText(TEXT.next)).toBeNull();
    expect(screen.queryByText(TEXT.empty)).toBeNull();
    expect(screen.queryByText(TEXT.byPayThisMonth)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(hasButton('Editar tarjeta')).toBe(false);
    expect(hasButton('Ver cargos fijos')).toBe(false);

    await act(async () => {
      card.resolvePromise({ ...VISA });
      payments.resolvePromise({ ...WITH_INSTALLMENTS });
    });

    expect(await screen.findByText(TEXT.thisMonth)).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
  });

  it('CA-RF30-F05 con una tarjeta sin pagos tampoco se ve el aviso de "sin pagos" mientras carga', async () => {
    const { card, payments } = await renderWithoutResponses();

    expect(screen.queryByText(TEXT.empty)).toBeNull();

    await act(async () => {
      card.resolvePromise({ ...VISA });
      payments.resolvePromise({ ...EMPTY });
    });

    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
    expect(hasLoading()).toBe(false);
  });
});

describe('Detalle de la tarjeta: selector de mes', () => {
  it('CA-RF30-F06 empieza en el mes de hoy ("noviembre 2026") con "Mes anterior" y "Mes siguiente"', async () => {
    await showDetail();

    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(previous()).toBeEnabled();
    expect(next()).toBeEnabled();
  });

  it('CA-RF30-F06 el selector se ve y se puede usar incluso mientras carga', async () => {
    await renderWithoutResponses();

    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
    expect(previous()).toBeEnabled();
    expect(next()).toBeEnabled();
    expect(screen.queryByText('2026-11')).toBeNull();
  });
});

describe('Detalle de la tarjeta: accesibilidad (RNF-06)', () => {
  it('CA-RF30-F31 los botones se anuncian como botones y el mes del selector es texto legible', async () => {
    await showDetail();

    for (const name of [
      'Volver',
      'Mes anterior',
      'Mes siguiente',
      'Editar tarjeta',
      'Ver cargos fijos',
    ]) {
      expect(screen.getByRole('button', { name: name })).toBeOnTheScreen();
    }
    expect(screen.getByText('noviembre 2026')).toBeOnTheScreen();
  });

  it('CA-RF30-F31 el resumen se anuncia en una sola frase con su cifra', async () => {
    await showDetail();

    expect(screen.getByLabelText('Este mes pagas, $ 346.270')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Te queda por pagar después de este mes, $ 1.766.529'),
    ).toBeOnTheScreen();
  });

  it('CA-RF30-F31 el indicador de carga se anuncia como "Cargando tu tarjeta"', async () => {
    await renderWithoutResponses();

    expect(screen.getByLabelText('Cargando tu tarjeta')).toBeOnTheScreen();
  });

  it('CA-RF30-F31 los avisos de error se anuncian como alerta y "Reintentar" como botón', async () => {
    projectionRequested().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorLoad);
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
  });

  it('CA-RF30-F31 el aviso de que la tarjeta ya no existe también se anuncia como alerta', async () => {
    projectionRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));

    await renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.isResourceGone);
  });
});

describe('Detalle de la tarjeta: lenguaje cotidiano (RNF-04, RNF-11)', () => {
  const states: [string, () => Promise<void>][] = [
    ['cargando', async () => void (await renderWithoutResponses())],
    ['con cifras', async () => showDetail()],
    [
      'sin pagos',
      async () => {
        serveDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await renderDetail();
        await screen.findByText(TEXT.empty);
      },
    ],
    [
      'con un error de la consulta',
      async () => {
        projectionRequested().mockRejectedValue(new ApiError(500, 'Internal server error'));
        await renderDetail();
        await screen.findByText(TEXT.errorLoad);
      },
    ],
    [
      'sin conexión',
      async () => {
        projectionRequested().mockRejectedValue(new NetworkError());
        await renderDetail();
        await screen.findByText(NETWORK);
      },
    ],
    [
      'con la tarjeta que ya no existe',
      async () => {
        cardRequested().mockRejectedValue(new ApiError(404, 'Tarjeta no encontrada'));
        await renderDetail();
        await screen.findByText(TEXT.isResourceGone);
      },
    ],
  ];

  it.each(states)(
    'CA-RF30-F32 los textos del detalle %s no tienen términos técnicos, datos crudos ni mensajes del backend',
    async (_status, show) => {
      await show();

      const text = flat();
      expect(text).not.toMatch(TECHNICAL_OF_DETAIL);
      expect(text).not.toMatch(/Tarjeta no encontrada|Internal server error/i);
    },
  );

  it.each(states)(
    'CA-RF30-F33 el detalle %s no muestra cupo, deuda total, próximo pago, vencimientos ni fechas de día y mes',
    async (_status, show) => {
      await show();

      expect(flat()).not.toMatch(WITHOUT_DATA_OF_THE_API);
    },
  );

  it('CA-RF30-F32 el total se llama "Este mes pagas" y lo demás habla de cuotas, cargos fijos y próximos meses', async () => {
    await showDetail();

    for (const text of [
      'Este mes pagas',
      'Cuotas $ 291.270',
      'Cargos fijos $ 55.000',
      'Te queda por pagar después de este mes',
      'Próximos meses',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });
});
