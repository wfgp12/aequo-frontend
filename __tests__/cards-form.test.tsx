import Cards from '@/app/cards';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  getProjection,
  getCard,
  type Card,
} from '@/lib/api/cards';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AMEX, createServerOfCards, VISA } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import { toggle, button, thisOn, switchItem, backFromSheet } from './helpers/cards';

// Formulario de la tarjeta (hoja "Nueva tarjeta" / "Editar tarjeta"): qué contiene, cómo se escribe la tasa y
// la validación antes de llamar al backend (criteria/05-tarjetas-pantallas.md, CA-RF24-F14 a F24). La hoja de
// editar se abre desde el detalle de la tarjeta (criteria/05-detalle-de-tarjeta.md, CA-RF30-F24).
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
  aliasEmpty: 'Escribe un alias para tu tarjeta.',
  aliasLong: 'El alias no puede tener más de 50 caracteres.',
  rateEmpty: 'Escribe la tasa de interés. Si tu tarjeta no cobra intereses, escribe 0.',
  rateHigh: 'La tasa no puede pasar de 100.',
  note: 'Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían.',
};
const INSTALLMENT = 'Compras a 1 cuota sin intereses';

const fieldAlias = () => screen.getByLabelText('Alias');
const fieldRate = () => screen.getByLabelText('Tasa de interés E.A.');
const save = () => button('Guardar tarjeta');
const writeAlias = (text: string) => fireEvent.changeText(fieldAlias(), text);
const writeRate = (text: string) => fireEvent.changeText(fieldRate(), text);

async function show(cards: Card[] = [VISA, AMEX]) {
  const server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  createMock.mockImplementation(async (data) => server.createMock(data));
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  await render(<Cards />);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
}
async function openNew() {
  await show();
  await fireEvent.press(button('+ Agregar tarjeta'));
  await screen.findByText('Nueva tarjeta');
}
/** La hoja de editar se abre desde el detalle de la tarjeta (botón "Editar tarjeta"). */
async function openEdit(card: Card = VISA) {
  const server = createServerOfCards([card]);
  updateMock.mockImplementation(async (id, changes) => server.updateMock(id, changes));
  await showDetail({ server, params: { id: card.id, name: card.name } });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}
async function fillNew(alias = 'Visa Oro', rate = '24') {
  await openNew();
  await writeAlias(alias);
  await writeRate(rate);
}
// El campo "Alias" solo está en la hoja: el título "Editar tarjeta" también lo dice el botón del detalle
const sheetClosed = () => waitFor(() => expect(screen.queryByLabelText('Alias')).toBeNull());

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Formulario de tarjeta: qué contiene', () => {
  it('CA-RF24-F14 "Nueva tarjeta" tiene título, "Volver", "Alias", "Tasa de interés E.A.", el interruptor y "Guardar tarjeta", y nada de editar', async () => {
    await openNew();

    expect(screen.getByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(backFromSheet('Nueva tarjeta')).toBeOnTheScreen();
    expect(fieldAlias().props.placeholder).toBe('Ej: Visa Bancolombia');
    expect(fieldRate().props.placeholder).toBe('Ej: 24%');
    expect(switchItem(INSTALLMENT)).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cargos fijos' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Eliminar tarjeta' })).toBeNull();
    expect(screen.queryByText(TEXT.note)).toBeNull();
    // CAMBIA con el paquete #131: los campos de cupo y días ahora existen, como opcionales (CA-RF48-F06)
    expect(screen.queryByText(/Cupo total/)).toBeNull();
    expect(screen.getByLabelText('Cupo (opcional)')).toBeOnTheScreen();
  });

  it('CA-RF24-F14 "Editar tarjeta" suma "Cargos fijos", "Eliminar tarjeta" y la nota sobre la tasa', async () => {
    await openEdit();

    // El título de la hoja y el botón del detalle dicen igual
    expect(screen.getAllByText('Editar tarjeta')).toHaveLength(2);
    expect(backFromSheet('Editar tarjeta')).toBeOnTheScreen();
    expect(fieldAlias().props.placeholder).toBe('Ej: Visa Bancolombia');
    expect(fieldRate().props.placeholder).toBe('Ej: 24%');
    expect(switchItem(INSTALLMENT)).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(button('Cargos fijos')).toBeOnTheScreen();
    expect(button('Eliminar tarjeta')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
    // CAMBIA con el paquete #131: los campos de cupo y días ahora existen, como opcionales (CA-RF48-F06)
    expect(screen.queryByText(/Cupo total/)).toBeNull();
    expect(screen.getByLabelText('Día de corte (opcional)')).toBeOnTheScreen();
  });

  it.each([
    ['nueva', async () => fillNew(), 'Nueva tarjeta'],
    ['de editar', async () => openEdit(), 'Editar tarjeta'],
  ])(
    'CA-RF24-F15 "Volver" cierra la hoja %s sin guardar, aunque haya cambios escritos',
    async (_case, open, title) => {
      await open();
      await writeAlias('Cambio sin guardar');

      await fireEvent.press(backFromSheet(title));

      await sheetClosed();
      expect(createMock).not.toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF24-F15 tras "Volver" el detalle queda igual', async () => {
    await openEdit();
    await writeAlias('Cambio sin guardar');
    await fireEvent.press(backFromSheet('Editar tarjeta'));
    await sheetClosed();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
  });
});

describe('Formulario de tarjeta: el campo de la tasa y el interruptor', () => {
  it.each([
    ['29,21', '29,21'],
    ['29.21', '29,21'],
    ['abc29,21', '29,21'],
    ['-5', '5'],
    ['12,555', '12,55'],
    ['12.555', '12,55'],
  ])('CA-RF24-F16 al escribir "%s" el campo muestra "%s"', async (written, seen) => {
    await openNew();

    await writeRate(written);

    expect(fieldRate()).toHaveDisplayValue(seen);
  });

  it('CA-RF24-F16 solo queda un separador decimal', async () => {
    await openNew();
    await writeRate('1,2');

    await writeRate('1,2,3');

    expect(fieldRate()).toHaveDisplayValue(/^\d+,\d{1,2}$/);
  });

  it('CA-RF24-F17 el interruptor cambia al tocarlo: encendido y, al tocarlo otra vez, apagado', async () => {
    await openNew();
    expect(thisOn(INSTALLMENT)).toBe(false);

    await toggle(INSTALLMENT);
    expect(switchItem(INSTALLMENT)).toBeChecked();

    await toggle(INSTALLMENT);
    expect(switchItem(INSTALLMENT)).not.toBeChecked();
  });
});

describe('Formulario de tarjeta: validación antes de llamar al backend', () => {
  it.each([
    ['vacío', ''],
    ['solo con espacios', '   '],
  ])('CA-RF24-F18 un alias %s no se envía y avisa', async (_case, alias) => {
    await fillNew(alias, '24');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.aliasEmpty);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F18 al editar, dejar el alias vacío tampoco se envía', async () => {
    await openEdit();
    await writeAlias('   ');

    await fireEvent.press(save());

    expect(await screen.findByText(TEXT.aliasEmpty)).toBeOnTheScreen();
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F19 un alias de 51 caracteres no se envía y avisa', async () => {
    await fillNew('a'.repeat(51), '24');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.aliasLong);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F19 un alias de 50 caracteres sí se envía', async () => {
    await fillNew('a'.repeat(50), '24');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].name).toBe('a'.repeat(50));
    expect(screen.queryByText(TEXT.aliasLong)).toBeNull();
  });

  it('CA-RF24-F19 los espacios de los extremos no cuentan para el límite', async () => {
    await fillNew(`  ${'a'.repeat(50)}  `, '24');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(TEXT.aliasLong)).toBeNull();
  });

  it.each([
    ['vacía', ''],
    ['solo con una coma', ','],
  ])('CA-RF24-F20 una tasa %s no se envía y avisa', async (_case, rate) => {
    await fillNew('Visa Oro', rate);

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.rateEmpty);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F20 al editar, dejar la tasa vacía tampoco se envía', async () => {
    await openEdit();
    await writeRate('');

    await fireEvent.press(save());

    expect(await screen.findByText(TEXT.rateEmpty)).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it.each(['100,01', '150'])('CA-RF24-F21 una tasa de "%s" no se envía y avisa', async (rate) => {
    await fillNew('Visa Oro', rate);

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.rateHigh);
    expect(createMock).not.toHaveBeenCalled();
  });

  it.each([
    ['100', 1],
    ['0', 0],
    ['0,0', 0],
  ])('CA-RF24-F21 el extremo válido "%s" sí se envía', async (rate, sent) => {
    await fillNew('Visa Oro', rate);

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0].effectiveAnnualRate).toBe(sent);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['el alias', () => writeAlias('Visa Plata')],
    ['la tasa', () => writeRate('30')],
    ['el interruptor', () => toggle(INSTALLMENT)],
  ])('CA-RF24-F22 el aviso de validación desaparece al editar %s', async (_field, edit) => {
    await fillNew('', '24');
    await fireEvent.press(save());
    await screen.findByRole('alert');

    await edit();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.aliasEmpty)).toBeNull();
  });
});

describe('Formulario de tarjeta: la tasa, del porcentaje a la fracción y de vuelta', () => {
  it.each([
    ['24', 0.24],
    ['29,21', 0.2921],
    ['29.21', 0.2921],
    ['12,5', 0.125],
    ['8,3', 0.083],
    ['57', 0.57],
    ['0,07', 0.0007],
    ['0', 0],
    ['100', 1],
  ])(
    'CA-RF24-F23 al escribir "%s" se envía la tasa %s, exacta y como número',
    async (written, sent) => {
      await fillNew('Visa Oro', written);

      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
      const { effectiveAnnualRate } = createMock.mock.calls[0][0];
      expect(effectiveAnnualRate).toBe(sent);
      expect(typeof effectiveAnnualRate).toBe('number');
    },
  );

  it('CA-RF24-F24 la tasa guardada se muestra como porcentaje sin ruido al abrir "Editar tarjeta"', async () => {
    const saved: [number, string][] = [
      [0.24, '24'],
      [0.2921, '29,21'],
      [0.125, '12,5'],
      [0.083, '8,3'],
      [0.07, '7'],
      [0.57, '57'],
      [0.0007, '0,07'],
      [0.29213, '29,213'],
      [0, '0'],
      [1, '100'],
    ];

    for (const [i, [effectiveAnnualRate, seen]] of saved.entries()) {
      await openEdit({ ...VISA, id: `t${i}`, name: `Tarjeta ${i}`, effectiveAnnualRate });
      expect(fieldRate()).toHaveDisplayValue(seen);
      await screen.unmount();
    }
  });

  it('CA-RF24-F24 guardar sin tocar la tasa no la envía (no se reenvía convertida de ida y vuelta)', async () => {
    await openEdit({ ...VISA, effectiveAnnualRate: 0.07 });
    await writeAlias('Visa Oro');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][1]).toEqual({ name: 'Visa Oro' });
  });
});
