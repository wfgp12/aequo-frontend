import Cards from '@/app/cards';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  getProjection,
  getCard,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AMEX, createServerOfCards, VISA, VISA_ID } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';
import {
  toggle,
  button,
  switchItem,
  pending,
  NETWORK,
  textOfScreen,
  UUID,
  backFromSheet,
} from './helpers/cards';

// Guardar una tarjeta nueva o editar una existente, y los errores al guardar
// (criterios/05-tarjetas-pantallas.md, CA-RF24-F25 a F39). El backend se simula con un servidor en memoria en el
// borde del adaptador: así las pruebas solo miran lo que ve el usuario. Editar una tarjeta se hace desde su detalle
// (criterios/05-detalle-de-tarjeta.md, CA-RF30-F24 y F25); crear, desde "Mis tarjetas".
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => require('./helpers/router-mock').params,
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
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
const createMock = jest.mocked(createCard);
const updateMock = jest.mocked(updateCard);
const deleteMock = jest.mocked(deleteCard);

const TEXT = {
  repeated: 'Ya tienes una tarjeta con ese alias. Elige otro.',
  isResourceGone: 'Esta tarjeta ya no existe.',
  errorSave: 'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',
};
const INSTALLMENT = 'Compras a 1 cuota sin intereses';

let server: ReturnType<typeof createServerOfCards>;

const fieldAlias = () => screen.getByLabelText('Alias');
const fieldRate = () => screen.getByLabelText('Tasa de interés E.A.');
const save = () => button('Guardar tarjeta');
const writeAlias = (text: string) => fireEvent.changeText(fieldAlias(), text);
const writeRate = (text: string) => fireEvent.changeText(fieldRate(), text);

async function show(cards: Card[]) {
  server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(async (data) => server.createMock(data));
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  await render(<Cards />);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
}
/** Hoja "Nueva tarjeta" con un alias y una tasa ya escritos (la lista de fondo solo tiene a Amex). */
async function newFilled(alias = 'Visa Bancolombia', rate = '29,21') {
  await show([AMEX]);
  await fireEvent.press(button('+ Agregar tarjeta'));
  await screen.findByText('Nueva tarjeta');
  await writeAlias(alias);
  await writeRate(rate);
}
/** La hoja de editar se abre desde el detalle de la tarjeta (botón "Editar tarjeta"). */
async function openEdit() {
  server = createServerOfCards([VISA, AMEX]);
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  await showDetail({ server });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}
const keysUsed = () => createMock.mock.calls.map(([, key]) => key);

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Guardar una tarjeta nueva', () => {
  it('CA-RF24-F25 "Guardar tarjeta" crea con el cuerpo exacto y una clave UUID, y nada más', async () => {
    await newFilled('  Visa Bancolombia  ', '29,21');
    await toggle(INSTALLMENT);

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      {
        name: 'Visa Bancolombia',
        effectiveAnnualRate: 0.2921,
        interestFreeSingleInstallment: true,
      },
      expect.stringMatching(UUID),
    );
    expect(Object.keys(createMock.mock.calls[0][0]).sort()).toEqual([
      'effectiveAnnualRate',
      'interestFreeSingleInstallment',
      'name',
    ]);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F25 con el interruptor apagado envía cuotaUnicaSinInteres: false (el campo siempre va)', async () => {
    await newFilled('Visa Bancolombia', '29,21');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({
      name: 'Visa Bancolombia',
      effectiveAnnualRate: 0.2921,
      interestFreeSingleInstallment: false,
    });
  });

  it('CA-RF24-F26 al crear, la hoja se cierra, la lista se vuelve a pedir y muestra la tarjeta una sola vez, sin aviso de guardada', async () => {
    await newFilled();

    await fireEvent.press(save());

    await waitFor(() => expect(screen.queryByText('Nueva tarjeta')).toBeNull());
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText('Visa Bancolombia')).toHaveLength(1);
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(/guardad/i);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF24-F26 la lista usa la respuesta del backend y su orden, sin ordenar ni insertar nada a mano', async () => {
    await newFilled('Visa Oro', '29,21');
    // El backend devuelve la nueva primero y con el nombre que él guardó
    listMock.mockReset().mockResolvedValue([{ ...VISA, id: 'n1', name: 'VISA ORO' }, { ...AMEX }]);

    await fireEvent.press(save());

    expect(await screen.findByText('VISA ORO')).toBeOnTheScreen();
    expect(screen.queryByText('Visa Oro')).toBeNull();
    const text = textOfScreen();
    expect(text.indexOf('VISA ORO')).toBeLessThan(text.indexOf('Amex'));
  });

  it('CA-RF24-F27 mientras guarda, el botón muestra un indicador, no se puede tocar y la hoja sigue abierta con lo escrito', async () => {
    const response = pending<Card>();
    await newFilled('Visa Oro', '29,21');
    createMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);

    expect(screen.queryByText('Guardar tarjeta')).toBeNull();
    expect(buttonSave).toBeDisabled();
    expect(screen.getByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(fieldAlias()).toHaveDisplayValue('Visa Oro');
    expect(fieldRate()).toHaveDisplayValue('29,21');
    await act(async () => response.resolvePromise({ ...VISA }));
  });

  it('CA-RF24-F28 dos toques seguidos en "Guardar tarjeta" envían una sola solicitud con una sola clave', async () => {
    const response = pending<Card>();
    await newFilled();
    createMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(createMock).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({ ...VISA }));
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(keysUsed()).toHaveLength(1);
  });
});

describe('Editar una tarjeta (y cambiar su tasa)', () => {
  it('CA-RF24-F29 al cambiar solo el alias envía solo el alias, sin clave', async () => {
    await openEdit();
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { name: 'Visa Oro' });
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F29 al apagar solo el interruptor envía solo cuotaUnicaSinInteres: false', async () => {
    await openEdit();
    await toggle(INSTALLMENT);

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { interestFreeSingleInstallment: false });
  });

  it('CA-RF24-F29 al cambiar el alias y el interruptor envía los dos juntos', async () => {
    await openEdit();
    await writeAlias('Visa Oro');
    await toggle(INSTALLMENT);

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, {
      name: 'Visa Oro',
      interestFreeSingleInstallment: false,
    });
  });

  it('CA-RF24-F29 el mismo alias con espacios sobrantes y la misma tasa con otro formato no cuentan como cambio', async () => {
    await openEdit();
    await writeAlias('  Visa Bancolombia  ');
    await writeRate('29.21');

    await fireEvent.press(save());

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F30 al cambiar la tasa envía solo la tasa nueva y el detalle muestra la nueva', async () => {
    await openEdit();
    await writeRate('31,5');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { effectiveAnnualRate: 0.315 });
    await sheetClosedThen();
    expect(await screen.findByText('Tasa 31,5 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText('Tasa 29,21 % E.A.')).toBeNull();
  });

  it('CA-RF24-F31 guardar sin cambios no llama al backend y cierra la hoja', async () => {
    await openEdit();

    await fireEvent.press(save());

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F32 al editar con éxito la hoja se cierra, se vuelve a pedir la tarjeta y el detalle muestra el nombre nuevo, sin duplicar', async () => {
    await openEdit();
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    await sheetClosedThen();
    await waitFor(() => expect(getCard).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText('Visa Oro')).toHaveLength(1);
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(screen.getAllByText(/^Tasa /)).toHaveLength(1);
  });

  it('CA-RF24-F33 dos toques seguidos al editar envían una sola solicitud y muestran el indicador', async () => {
    const response = pending<Card>();
    await openEdit();
    await writeAlias('Visa Oro');
    updateMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Guardar tarjeta')).toBeNull();
    await act(async () => response.resolvePromise({ ...VISA, name: 'Visa Oro' }));
    expect(updateMock).toHaveBeenCalledTimes(1);
  });
});

// El campo "Alias" solo está en la hoja: el título "Editar tarjeta" también lo dice el botón del detalle
async function sheetClosedThen() {
  await waitFor(() => expect(screen.queryByLabelText('Alias')).toBeNull());
}
const sheetOpen = () => screen.queryByLabelText('Alias') !== null;

describe('Errores al guardar una tarjeta', () => {
  it('CA-RF24-F34 un alias repetido (409) al crear avisa dentro de la hoja, que sigue abierta con lo escrito', async () => {
    createWithError(new ApiError(409, 'Ya existe una tarjeta con ese nombre'));
    await newFilled('Amex', '24');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.repeated);
    expect(screen.queryByText('Ya existe una tarjeta con ese nombre')).toBeNull();
    expect(screen.getByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(fieldAlias()).toHaveDisplayValue('Amex');
    expect(fieldRate()).toHaveDisplayValue('24');
    expect(save()).toBeEnabled();
  });

  it('CA-RF24-F34 un alias repetido (409) al renombrar avisa igual y el aviso desaparece al cambiar el alias', async () => {
    await openEdit();
    updateMock.mockRejectedValueOnce(new ApiError(409, 'Ya existe una tarjeta con ese nombre'));
    await writeAlias('Amex');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.repeated);
    expect(screen.getAllByText('Editar tarjeta')).toHaveLength(2);
    expect(fieldAlias()).toHaveDisplayValue('Amex');

    await writeAlias('Amex 2');

    expect(screen.queryByText(TEXT.repeated)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF24-F35 si la tarjeta ya no existe (404 al editar) avisa y, al cerrar la hoja, el detalle dice que ya no existe', async () => {
    await openEdit();
    updateMock.mockImplementationOnce(async () => {
      server.items = server.items.filter((t) => t.id !== VISA_ID);
      throw new ApiError(404, 'Tarjeta no encontrada');
    });
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    // El aviso de la hoja (y, detrás, el del detalle, que ya volvió a pedir la tarjeta)
    expect((await screen.findAllByText(TEXT.isResourceGone)).length).toBeGreaterThan(0);
    const alerts = screen.getAllByRole('alert');
    expect(alerts[alerts.length - 1]).toHaveTextContent(TEXT.isResourceGone);
    expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();

    await fireEvent.press(backFromSheet('Editar tarjeta'));

    await sheetClosedThen();
    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Editar tarjeta' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes siguiente' })).toBeNull();
    expect(getCard).toHaveBeenCalledTimes(2);
  });

  it('CA-RF24-F36 sin conexión al crear avisa, conserva lo escrito y reintenta con la misma clave y el mismo cuerpo', async () => {
    createWithError(new NetworkError());
    await newFilled();

    await fireEvent.press(save());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
    expect(fieldRate()).toHaveDisplayValue('29,21');
    expect(save()).toBeEnabled();

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
    expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
    expect(createMock.mock.calls[1][0]).toEqual(createMock.mock.calls[0][0]);
    await waitFor(() => expect(screen.queryByText(NETWORK)).toBeNull());
    await sheetClosedThen();
  });

  it('CA-RF24-F36 sin conexión al editar avisa, conserva lo escrito y reintenta el mismo cambio', async () => {
    await openEdit();
    updateMock.mockRejectedValueOnce(new NetworkError());
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(fieldAlias()).toHaveDisplayValue('Visa Oro');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(updateMock.mock.calls[1]).toEqual(updateMock.mock.calls[0]);
    await sheetClosedThen();
    expect(screen.queryByText(NETWORK)).toBeNull();
  });

  it.each([400, 422, 500])(
    'CA-RF24-F37 ante un %s al crear muestra el mensaje general, sin textos del backend, y reintenta con la misma clave',
    async (status) => {
      createWithError(new ApiError(status, 'effectiveAnnualRate debe ser un número'));
      await newFilled();

      await fireEvent.press(save());

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorSave);
      expect(screen.queryByText(/effectiveAnnualRate/)).toBeNull();
      expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
      expect(fieldRate()).toHaveDisplayValue('29,21');

      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][1]).toBe(createMock.mock.calls[0][1]);
    },
  );

  it.each([400, 500])(
    'CA-RF24-F37 ante un %s al editar muestra el mensaje general con la hoja abierta y lo escrito intacto',
    async (status) => {
      await openEdit();
      updateMock.mockRejectedValueOnce(new ApiError(status, 'x'));
      await writeAlias('Visa Oro');

      await fireEvent.press(save());

      expect(await screen.findByText(TEXT.errorSave)).toBeOnTheScreen();
      expect(screen.getAllByText('Editar tarjeta')).toHaveLength(2);
      expect(fieldAlias()).toHaveDisplayValue('Visa Oro');
      expect(save()).toBeEnabled();
    },
  );

  it.each([
    ['falta de conexión', () => new NetworkError(), NETWORK],
    ['un alias repetido', () => new ApiError(409, 'x'), TEXT.repeated],
    ['un error del servidor (500)', () => new ApiError(500, 'x'), TEXT.errorSave],
  ])(
    'CA-RF24-F38 si el primer intento falló por %s y el usuario cambia el alias, es una acción nueva con otra clave',
    async (_case, error, notice) => {
      createWithError(error());
      await newFilled('Visa Oro', '24');
      await fireEvent.press(save());
      await screen.findByText(notice);

      await writeAlias('Visa Plata');
      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][0]).toEqual({
        name: 'Visa Plata',
        effectiveAnnualRate: 0.24,
        interestFreeSingleInstallment: false,
      });
      expect(createMock.mock.calls[1][1]).toMatch(UUID);
      expect(createMock.mock.calls[1][1]).not.toBe(createMock.mock.calls[0][1]);
    },
  );

  it.each([
    [
      'la tasa',
      () => writeRate('30'),
      { name: 'Visa Oro', effectiveAnnualRate: 0.3, interestFreeSingleInstallment: false },
    ],
    [
      'el interruptor',
      () => toggle(INSTALLMENT),
      { name: 'Visa Oro', effectiveAnnualRate: 0.24, interestFreeSingleInstallment: true },
    ],
  ])(
    'CA-RF24-F38 si el primer intento falló y el usuario cambia %s, es una acción nueva con otra clave',
    async (_field, change, body) => {
      createWithError(new ApiError(500, 'x'));
      await newFilled('Visa Oro', '24');
      await fireEvent.press(save());
      await screen.findByText(TEXT.errorSave);

      await change();
      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][0]).toEqual(body);
      expect(createMock.mock.calls[1][1]).not.toBe(createMock.mock.calls[0][1]);
    },
  );

  it('CA-RF24-F39 ante un 401 al guardar la hoja no muestra un aviso de error propio', async () => {
    createWithError(new ApiError(401, 'Sesión inválida o vencida'));
    await newFilled();

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Guardar tarjeta')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorSave)).toBeNull();
    expect(switchItem(INSTALLMENT)).toBeOnTheScreen();
  });
});

function createWithError(error: Error) {
  createMock.mockRejectedValueOnce(error);
}

// criterios/08-codigos-de-error.md
describe('Guardar una tarjeta: códigos de error', () => {
  async function failOnCreate(failure: Error) {
    await newFilled();
    createWithError(failure);
    await fireEvent.press(save());
    return screen.findByRole('alert');
  }

  async function retry() {
    await fireEvent.press(save());
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar, no dice que está repetida, y reintenta con la misma clave', async () => {
    const alert = await failOnCreate(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(
      'Tu tarjeta todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    );
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
    await retry();
    expect(keysUsed()[1]).toBe(keysUsed()[0]);
  });

  it('CA-RNF04-08 si la clave ya se usó muestra el texto general y el siguiente intento lleva otra clave', async () => {
    const alert = await failOnCreate(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));

    expect(alert).toHaveTextContent(TEXT.errorSave);
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
    await retry();
    expect(keysUsed()[1]).toMatch(UUID);
    expect(keysUsed()[1]).not.toBe(keysUsed()[0]);
  });

  it('CA-RNF04-09 con TARJETA_DUPLICADA dice que el alias está repetido', async () => {
    const alert = await failOnCreate(withCode(409, 'CARD_ALREADY_EXISTS'));

    expect(alert).toHaveTextContent(TEXT.repeated);
  });

  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA al editar dice que la tarjeta ya no existe', async () => {
    await openEdit();
    updateMock.mockRejectedValueOnce(withCode(404, 'CARD_NOT_FOUND'));
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.isResourceGone);
  });

  it('CA-RNF04-15 una dirección que no existe al editar no dice que la tarjeta ya no existe', async () => {
    await openEdit();
    updateMock.mockRejectedValueOnce(routeNotFound());
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorSave);
    expect(screen.queryByText(TEXT.isResourceGone)).toBeNull();
    expect(fieldAlias()).toHaveDisplayValue('Visa Oro');
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor, y reintenta con la misma clave',
    async (_id, _code, failure) => {
      const alert = await failOnCreate(failure);

      expect(alert).toHaveTextContent(TEXT.errorSave);
      expect(textOfScreen()).not.toContain(failure.message);
      await retry();
      expect(keysUsed()[1]).toBe(keysUsed()[0]);
    },
  );

  it('CA-RNF04-18 con un 409 sin texto propio muestra el message y el action, no que está repetida', async () => {
    const alert = await failOnCreate(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
    await retry();
  });
});
