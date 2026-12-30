import Cards from '@/app/cards';
import { ApiError } from '@/lib/api/client';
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
import { Dimensions } from 'react-native';
import { AMEX, createServerOfCards, VISA, VISA_ID, withDebtData } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import { button, pending, textsInOrder, theSheet, UUID } from './helpers/cards';
import { keys } from './helpers/amount';

// El formulario de la tarjeta con cupo, día de corte y día de pago (criteria/05-card-debt.md, CA-RF48-F06 a F13).
// El backend se simula en el borde del adaptador de tarjetas, con un servidor en memoria. «Mis tarjetas» pide además
// el total de la deuda; aquí no se simula (sin sesión, esa consulta falla en silencio) porque no es lo que se mira.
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

const TEXT = {
  invalidDay: 'El día debe estar entre 1 y 31.',
  errorSave: 'No pudimos guardar tu tarjeta. Revisa los datos e inténtalo de nuevo.',
};
const LIMIT = 'Cupo (opcional)';
const CUTOFF = 'Día de corte (opcional)';
const PAYMENT = 'Día de pago (opcional)';

const field = (label: string) => screen.getByLabelText(label);
const write = (label: string, text: string) =>
  fireEvent.changeText(field(label), label === LIMIT ? keys(text) : text);
const save = () => button('Guardar tarjeta');
const BODY_OF_VISA = {
  name: 'Visa Bancolombia',
  effectiveAnnualRate: 0.2921,
  interestFreeSingleInstallment: false,
};

let server: ReturnType<typeof createServerOfCards>;

async function openNew() {
  server = createServerOfCards([AMEX]);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(async (data) => server.createMock(data));
  await render(<Cards />);
  await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar tarjeta' }));
  await screen.findByText('Nueva tarjeta');
}
/** Hoja «Nueva tarjeta» con alias y tasa escritos. */
async function newFilled() {
  await openNew();
  await write('Alias', 'Visa Bancolombia');
  await write('Tasa de interés E.A.', '29,21');
}
/** La hoja de editar se abre desde el detalle de la tarjeta. */
async function openEdit(card: Card) {
  server = createServerOfCards([card]);
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  await showDetail({ server, params: { id: card.id, name: card.name } });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}

const WITH_DATA = withDebtData(VISA, { creditLimit: 2500000, cutoffDay: 15, paymentDay: 28 });
const WITH_DECIMALS = withDebtData(VISA, { creditLimit: 1500000.5, cutoffDay: 15, paymentDay: 28 });

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  jest.mocked(deleteCard).mockReset();
});

describe('«Nueva tarjeta» con cupo y días opcionales', () => {
  it('CA-RF48-F06 la hoja trae «Cupo (opcional)», «Día de corte (opcional)» y «Día de pago (opcional)», vacíos y después de la tasa', async () => {
    await openNew();

    expect(theSheet().getByLabelText(LIMIT)).toHaveDisplayValue('');
    expect(theSheet().getByLabelText(CUTOFF)).toHaveDisplayValue('');
    expect(theSheet().getByLabelText(PAYMENT)).toHaveDisplayValue('');
    const texts = textsInOrder();
    const rate = texts.indexOf('Tasa de interés E.A.');
    expect(rate).toBeGreaterThanOrEqual(0);
    expect(texts.indexOf(LIMIT)).toBeGreaterThan(rate);
    expect(texts.indexOf(CUTOFF)).toBeGreaterThan(texts.indexOf(LIMIT));
    expect(texts.indexOf(PAYMENT)).toBeGreaterThan(texts.indexOf(CUTOFF));
    expect(screen.queryByText(/Cupo total/)).toBeNull();
  });

  it('CA-RF48-F06 el campo del cupo vacío no muestra la ayuda «$ 0» (parecería un cero)', async () => {
    await openNew();

    expect(field(LIMIT)).toHaveDisplayValue('');
    expect(field(LIMIT).props.placeholder).toBe('');
    expect(screen.queryByPlaceholderText('$ 0,00')).toBeNull();
  });

  it('CA-RF48-F07 al crear envía el cupo y los días que se llenaron', async () => {
    await newFilled();
    await write(LIMIT, '2500000');
    await write(CUTOFF, '15');
    await write(PAYMENT, '28');
    expect(field(LIMIT)).toHaveDisplayValue('$ 2.500.000,00');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      { ...BODY_OF_VISA, creditLimit: 2500000, cutoffDay: 15, paymentDay: 28 },
      expect.stringMatching(UUID),
    );
  });

  it.each([
    ['solo el cupo', { [LIMIT]: '800000' }, { creditLimit: 800000 }],
    ['solo el corte', { [CUTOFF]: '5' }, { cutoffDay: 5 }],
    ['solo el pago', { [PAYMENT]: '20' }, { paymentDay: 20 }],
    ['ninguno', {}, {}],
  ])(
    'CA-RF48-F07 con %s, el cuerpo lleva solo ese dato y no las claves vacías',
    async (_case, written, expected) => {
      await newFilled();
      for (const [label, text] of Object.entries(written)) await write(label, text);

      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      expect(createMock.mock.calls[0][0]).toEqual({ ...BODY_OF_VISA, ...expected });
      expect(Object.keys(createMock.mock.calls[0][0]).sort()).toEqual(
        Object.keys({ ...BODY_OF_VISA, ...expected }).sort(),
      );
    },
  );

  it('CA-RF48-F07 un campo escrito y luego borrado no se envía', async () => {
    await newFilled();
    await write(LIMIT, '2500000');
    await write(LIMIT, '');
    await write(CUTOFF, '15');
    await write(CUTOFF, '');
    await write(PAYMENT, '28');
    await write(PAYMENT, '');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual(BODY_OF_VISA);
    expect(Object.keys(createMock.mock.calls[0][0]).sort()).toEqual(
      Object.keys(BODY_OF_VISA).sort(),
    );
  });

  it.each([
    ['letras', 'abc', ''],
    ['letras y números', '1a5', '15'],
    ['más de dos dígitos', '123', '12'],
    ['un punto', '3.5', '35'],
    ['un signo', '-5', '5'],
  ])(
    'CA-RF48-F08 en los días solo se escriben dígitos, máximo dos (%s)',
    async (_case, written, shown) => {
      await newFilled();

      await write(CUTOFF, written);
      await write(PAYMENT, written);

      expect(field(CUTOFF)).toHaveDisplayValue(shown);
      expect(field(PAYMENT)).toHaveDisplayValue(shown);
    },
  );

  it('CA-RF48-F08 lo que se envía es lo que se ve: «123» se ve y se envía como 12', async () => {
    await newFilled();
    await write(CUTOFF, '123');
    await write(PAYMENT, '1a5');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toMatchObject({ cutoffDay: 12, paymentDay: 15 });
  });

  it.each([
    ['el corte', '0', CUTOFF],
    ['el corte', '32', CUTOFF],
    ['el pago', '0', PAYMENT],
    ['el pago', '32', PAYMENT],
  ])(
    'CA-RF48-F08 si %s es %s avisa que el día va de 1 a 31, no llama al backend y deja la hoja abierta',
    async (_case, day, label) => {
      await newFilled();
      await write(label, day);

      await fireEvent.press(save());

      expect(await screen.findByText(TEXT.invalidDay)).toBeOnTheScreen();
      expect(createMock).not.toHaveBeenCalled();
      expect(screen.getByText('Nueva tarjeta')).toBeOnTheScreen();
      expect(field(label)).toHaveDisplayValue(day);
    },
  );

  it.each([
    ['1', 1],
    ['31', 31],
  ])('CA-RF48-F08 el día %s es válido y se guarda', async (day, expected) => {
    await newFilled();
    await write(CUTOFF, day);
    await write(PAYMENT, day);

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toMatchObject({
      cutoffDay: expected,
      paymentDay: expected,
    });
    expect(screen.queryByText(TEXT.invalidDay)).toBeNull();
  });

  it('CA-RF48-F08 al corregir el día el aviso desaparece y se puede guardar', async () => {
    await newFilled();
    await write(CUTOFF, '32');
    await fireEvent.press(save());
    await screen.findByText(TEXT.invalidDay);

    await write(CUTOFF, '30');
    expect(screen.queryByText(TEXT.invalidDay)).toBeNull();
    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toMatchObject({ cutoffDay: 30 });
  });

  it('CA-RF48-F12 si el backend rechaza el cupo o un día con un 400 avisa como cualquier fallo de guardar, sin su texto', async () => {
    await newFilled();
    await write(LIMIT, '2500000');
    createMock.mockRejectedValueOnce(
      new ApiError(400, 'creditLimit must not be greater than 999999999999', 'VALIDATION_ERROR'),
    );

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorSave);
    expect(screen.queryByText(/creditLimit|VALIDATION|999999999999/)).toBeNull();
    expect(screen.getByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(field(LIMIT)).toHaveDisplayValue('$ 2.500.000,00');
    expect(save()).toBeEnabled();
  });

  it('CA-RF48-F13 dos toques seguidos en «Guardar tarjeta» con cupo y días envían una sola solicitud', async () => {
    const response = pending<Card>();
    await newFilled();
    await write(LIMIT, '2500000');
    await write(CUTOFF, '15');
    createMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(createMock).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({ ...VISA }));
    expect(createMock).toHaveBeenCalledTimes(1);
  });
});

describe('«Editar tarjeta» con cupo y días', () => {
  it('CA-RF48-F09 muestra lo guardado: el cupo en pesos y los días', async () => {
    await openEdit(WITH_DATA);

    expect(theSheet().getByLabelText(LIMIT)).toHaveDisplayValue('$ 2.500.000,00');
    expect(theSheet().getByLabelText(CUTOFF)).toHaveDisplayValue('15');
    expect(theSheet().getByLabelText(PAYMENT)).toHaveDisplayValue('28');
  });

  it('CA-RF48-F09 un cupo con decimales se ve con sus centavos y un cupo 0 se ve «$ 0,00»', async () => {
    await openEdit(WITH_DECIMALS);
    expect(theSheet().getByLabelText(LIMIT)).toHaveDisplayValue('$ 1.500.000,50');
    await screen.unmount();

    await openEdit(withDebtData(AMEX, { creditLimit: 0 }));
    expect(theSheet().getByLabelText(LIMIT)).toHaveDisplayValue('$ 0,00');
  });

  it('CA-RF48-F09 una tarjeta sin cupo ni días los muestra vacíos', async () => {
    await openEdit(VISA);

    expect(theSheet().getByLabelText(LIMIT)).toHaveDisplayValue('');
    expect(theSheet().getByLabelText(CUTOFF)).toHaveDisplayValue('');
    expect(theSheet().getByLabelText(PAYMENT)).toHaveDisplayValue('');
  });

  it('CA-RF48-F10 con el cupo guardado en 0, cambiar solo el alias envía solo el alias', async () => {
    await openEdit(withDebtData(VISA, { creditLimit: 0, cutoffDay: 15, paymentDay: 28 }));
    expect(field(LIMIT)).toHaveDisplayValue('$ 0,00');
    await write('Alias', 'Visa Oro');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { name: 'Visa Oro' });
  });

  it('CA-RF48-F11 con el cupo guardado en 0, vaciarlo envía null (no se confunde el 0 con vacío)', async () => {
    await openEdit(withDebtData(VISA, { creditLimit: 0 }));
    await write(LIMIT, '');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { creditLimit: null });
  });

  it('CA-RF48-F10 con el cupo guardado en 0, teclear otro 0 sigue mostrando «$ 0,00» y no se envía null', async () => {
    await openEdit(withDebtData(VISA, { creditLimit: 0 }));

    await write(LIMIT, '$ 0,000');

    expect(field(LIMIT)).toHaveDisplayValue('$ 0,00');
    await fireEvent.press(save());
    await waitFor(() => expect(screen.queryByText('Guardar tarjeta')).toBeNull());
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF48-F10 con el cupo guardado en 0, sin tocar nada se cierra sin llamar al backend', async () => {
    await openEdit(withDebtData(VISA, { creditLimit: 0 }));

    await fireEvent.press(save());

    await waitFor(() => expect(screen.queryByText('Guardar tarjeta')).toBeNull());
    expect(updateMock).not.toHaveBeenCalled();
  });

  it.each([
    ['el día de corte', CUTOFF, '20', { cutoffDay: 20 }],
    ['el día de pago', PAYMENT, '10', { paymentDay: 10 }],
    ['el cupo', LIMIT, '3000000', { creditLimit: 3000000 }],
    ['el alias', 'Alias', 'Visa Oro', { name: 'Visa Oro' }],
  ])(
    'CA-RF48-F10 si cambia solo %s, envía solo ese cambio',
    async (_case, label, text, expected) => {
      await openEdit(WITH_DATA);
      await write(label, text);

      await fireEvent.press(save());

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(updateMock).toHaveBeenCalledWith(VISA_ID, expected);
    },
  );

  it('CA-RF48-F10 un cupo guardado con decimales que no se toca no se envía, aunque cambie otro campo', async () => {
    await openEdit(WITH_DECIMALS);
    await write('Alias', 'Visa Oro');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { name: 'Visa Oro' });
  });

  it('CA-RF48-F10 sin cambios cierra la hoja sin llamar al backend, también con cupo y días guardados', async () => {
    await openEdit(WITH_DECIMALS);

    await fireEvent.press(save());

    await waitFor(() => expect(screen.queryByText('Guardar tarjeta')).toBeNull());
    expect(updateMock).not.toHaveBeenCalled();
  });

  it.each([
    ['el cupo', LIMIT, { creditLimit: null }],
    ['el día de corte', CUTOFF, { cutoffDay: null }],
    ['el día de pago', PAYMENT, { paymentDay: null }],
  ])(
    'CA-RF48-F11 al vaciar %s envía null en ese campo y nada de los demás',
    async (_case, label, expected) => {
      await openEdit(WITH_DATA);
      await write(label, '');

      await fireEvent.press(save());

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(updateMock).toHaveBeenCalledWith(VISA_ID, expected);
    },
  );

  it('CA-RF48-F11 vaciar el cupo guardado con decimales también envía null', async () => {
    await openEdit(WITH_DECIMALS);
    await write(LIMIT, '');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, { creditLimit: null });
  });

  it.each([
    ['el corte', CUTOFF, '0'],
    ['el corte', CUTOFF, '32'],
    ['el pago', PAYMENT, '0'],
    ['el pago', PAYMENT, '32'],
  ])(
    'CA-RF48-F08 al editar, si solo cambia %s a %s avisa que el día va de 1 a 31 y no llama al backend',
    async (_case, label, day) => {
      await openEdit(WITH_DATA);
      await write(label, day);

      await fireEvent.press(save());

      expect(await screen.findByText(TEXT.invalidDay)).toBeOnTheScreen();
      expect(updateMock).not.toHaveBeenCalled();
      expect(screen.getByText('Guardar tarjeta')).toBeOnTheScreen();
    },
  );

  it('CA-RF48-F12 si el backend rechaza el cambio con un 400 avisa como cualquier fallo de guardar, sin su texto', async () => {
    await openEdit(WITH_DATA);
    await write(CUTOFF, '20');
    updateMock.mockRejectedValueOnce(
      new ApiError(400, 'cutoffDay must not be greater than 31', 'VALIDATION_ERROR'),
    );

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorSave);
    expect(screen.queryByText(/cutoffDay|VALIDATION/)).toBeNull();
    expect(field(CUTOFF)).toHaveDisplayValue('20');
    expect(save()).toBeEnabled();
  });
});

describe('«Nueva tarjeta» en escritorio', () => {
  const setWidth = (width: number) => {
    const metrics = { width, height: 900, scale: 1, fontScale: 1 };
    Dimensions.set({ window: metrics, screen: metrics });
  };
  beforeEach(() => setWidth(1280));
  afterAll(() => setWidth(360));

  it('CA-RF48-F06 el panel trae los tres campos opcionales y CA-RF48-F07 envía lo que se llenó', async () => {
    server = createServerOfCards([AMEX]);
    listMock.mockImplementation(server.listMock);
    createMock.mockImplementation(async (data) => server.createMock(data));
    await render(<Cards />);
    await fireEvent.press(await screen.findByRole('button', { name: '+ Agregar tarjeta' }));
    await screen.findByText('Nueva tarjeta');

    expect(field(LIMIT)).toHaveDisplayValue('');
    expect(field(CUTOFF)).toHaveDisplayValue('');
    expect(field(PAYMENT)).toHaveDisplayValue('');
    await write('Alias', 'Visa Bancolombia');
    await write('Tasa de interés E.A.', '29,21');
    await write(LIMIT, '2500000');
    await write(PAYMENT, '28');
    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({
      ...BODY_OF_VISA,
      creditLimit: 2500000,
      paymentDay: 28,
    });
  });
});
