import Charges from '@/app/cards/[id]/charges';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateFixedCharge,
  createFixedCharge,
  deleteFixedCharge,
  listFixedCharges,
  type FixedCharge,
} from '@/lib/api/cards';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createServerOfCharges, GYM, NETFLIX, SPOTIFY, VISA_ID } from './helpers/cards-data';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  MESSAGE_AND_ACTION,
  routeNotFound,
  ERROR_ALERT,
  expectNoDoubtAfter,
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
import { expectCap, keys } from './helpers/amount';

// Formulario del cargo fijo (hoja "Nuevo cargo fijo" / "Editar cargo fijo"): contenido, validación, guardar,
// activar o desactivar y errores al guardar (criteria/05-tarjetas-pantallas.md, CA-RF29-F13 a F31).
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({ id: '66a0b3c4d5e6f70012ab34cd', name: 'Visa Bancolombia' }),
}));
jest.mock('@/lib/api/cards', () => ({
  listFixedCharges: jest.fn(),
  createFixedCharge: jest.fn(),
  updateFixedCharge: jest.fn(),
  deleteFixedCharge: jest.fn(),
}));

const listMock = jest.mocked(listFixedCharges);
const createMock = jest.mocked(createFixedCharge);
const updateMock = jest.mocked(updateFixedCharge);
const deleteMock = jest.mocked(deleteFixedCharge);

const TEXT = {
  descriptionEmpty: 'Escribe una descripción para el cargo.',
  descriptionLong: 'La descripción no puede tener más de 100 caracteres.',
  valueEmpty: 'Escribe un valor mayor que cero.',
  cardNoExists: 'Esta tarjeta ya no existe.',
  chargeNoExists: 'Este cargo fijo ya no existe.',
  errorSave: 'No pudimos guardar el cargo fijo. Revisa los datos e inténtalo de nuevo.',
};
const ACTIVE = 'Activo este mes';

let server: ReturnType<typeof createServerOfCharges>;

const fieldDescription = () => screen.getByLabelText('Descripción');
const fieldValue = () => screen.getByLabelText('Monto en pesos');
const save = () => button('Guardar cargo fijo');
const writeDescription = (text: string) => fireEvent.changeText(fieldDescription(), text);
const writeValue = (text: string) => fireEvent.changeText(fieldValue(), keys(text));
const row = (c: FixedCharge, value: string) => button(`${c.description}, $ ${value} al mes`);
const sheetClosed = () =>
  waitFor(() => {
    expect(screen.queryByText('Nuevo cargo fijo')).toBeNull();
    expect(screen.queryByText('Editar cargo fijo')).toBeNull();
  });
const position = (text: string) => textOfScreen().indexOf(text);

async function show(charges: FixedCharge[]) {
  server = createServerOfCharges(charges);
  listMock.mockImplementation(async () => server.listMock());
  createMock.mockImplementation(async (cardId, data) => server.createMock(cardId, data));
  updateMock.mockImplementation(async (cardId, id, changes) =>
    server.updateMock(cardId, id, changes),
  );
  await render(<Charges />);
  await screen.findByRole('button', { name: '+ Agregar cargo fijo' });
}
/** Hoja "Nuevo cargo fijo" con una descripción y un valor ya escritos (la lista de fondo solo tiene a Spotify). */
async function newFilled(description = 'Netflix', value = '45000') {
  await show([SPOTIFY]);
  await fireEvent.press(button('+ Agregar cargo fijo'));
  await screen.findByText('Nuevo cargo fijo');
  await writeDescription(description);
  await writeValue(value);
}
async function openEdit(charge: FixedCharge = NETFLIX, value = '45.000') {
  await show([NETFLIX, SPOTIFY, GYM]);
  await fireEvent.press(row(charge, value));
  await screen.findByText('Editar cargo fijo');
}

beforeEach(() => {
  listMock.mockReset().mockResolvedValue([]);
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Formulario de cargo: qué contiene', () => {
  it('CA-RF29-F13 "Nuevo cargo fijo" tiene título, "Volver", "Descripción", "Valor al mes", el interruptor y "Guardar cargo fijo", y no "Eliminar cargo fijo"', async () => {
    await newFilled('', '');

    expect(screen.getByText('Nuevo cargo fijo')).toBeOnTheScreen();
    expect(backFromSheet('Nuevo cargo fijo')).toBeOnTheScreen();
    expect(fieldDescription().props.placeholder).toBe('Ej: Netflix');
    expect(fieldValue().props.placeholder).toBe('$ 0,00');
    expect(screen.getByText('Valor al mes')).toBeOnTheScreen();
    expect(switchItem(ACTIVE)).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Eliminar cargo fijo' })).toBeNull();
  });

  it('CA-RF29-F13 "Editar cargo fijo" suma "Eliminar cargo fijo"', async () => {
    await openEdit();

    expect(screen.getByText('Editar cargo fijo')).toBeOnTheScreen();
    expect(backFromSheet('Editar cargo fijo')).toBeOnTheScreen();
    expect(fieldDescription().props.placeholder).toBe('Ej: Netflix');
    expect(fieldValue().props.placeholder).toBe('$ 0,00');
    expect(screen.getByText('Valor al mes')).toBeOnTheScreen();
    expect(switchItem(ACTIVE)).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(button('Eliminar cargo fijo')).toBeOnTheScreen();
  });

  it.each([
    ['nuevo', async () => newFilled(), 'Nuevo cargo fijo'],
    ['de editar', async () => openEdit(), 'Editar cargo fijo'],
  ])(
    'CA-RF29-F14 "Volver" cierra la hoja %s sin guardar, aunque haya cambios escritos',
    async (_case, open, title) => {
      await open();
      await writeDescription('Cambio sin guardar');

      await fireEvent.press(backFromSheet(title));

      await sheetClosed();
      expect(createMock).not.toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF29-F14 tras "Volver" la lista queda igual', async () => {
    await openEdit();
    await writeDescription('Cambio sin guardar');
    await fireEvent.press(backFromSheet('Editar cargo fijo'));
    await sheetClosed();

    expect(screen.getByText(/Netflix/)).toBeOnTheScreen();
    expect(screen.getByText(/\$ 45\.000 al mes/)).toBeOnTheScreen();
  });

  it('CA-RF29-F15 el interruptor "Activo este mes" cambia al tocarlo: apagado y, al tocarlo otra vez, encendido', async () => {
    await newFilled();
    expect(switchItem(ACTIVE)).toBeChecked();

    await toggle(ACTIVE);
    expect(switchItem(ACTIVE)).not.toBeChecked();

    await toggle(ACTIVE);
    expect(switchItem(ACTIVE)).toBeChecked();
  });
});

describe('Formulario de cargo: validación antes de llamar al backend', () => {
  it.each([
    ['vacía', ''],
    ['solo con espacios', '   '],
  ])('CA-RF29-F16 una descripción %s no se envía y avisa', async (_case, description) => {
    await newFilled(description, '45000');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.descriptionEmpty);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F16 al editar, dejar la descripción vacía tampoco se envía', async () => {
    await openEdit();
    await writeDescription('');

    await fireEvent.press(save());

    expect(await screen.findByText(TEXT.descriptionEmpty)).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F17 una descripción de 101 caracteres no se envía y avisa', async () => {
    await newFilled('a'.repeat(101), '45000');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.descriptionLong);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F17 una descripción de 100 caracteres sí se envía', async () => {
    await newFilled('a'.repeat(100), '45000');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1].description).toBe('a'.repeat(100));
    expect(screen.queryByText(TEXT.descriptionLong)).toBeNull();
  });

  it('CA-RF29-F17 los espacios de los extremos no cuentan para el límite', async () => {
    await newFilled(`  ${'a'.repeat(100)}  `, '45000');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(TEXT.descriptionLong)).toBeNull();
  });

  it.each([
    ['vacío', ''],
    ['en cero', '0'],
  ])('CA-RF29-F18 un valor %s no se envía y avisa', async (_case, value) => {
    await newFilled('Netflix', value);

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.valueEmpty);
    expect(fieldValue()).toHaveDisplayValue('');
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F18 al editar, dejar el valor vacío tampoco se envía', async () => {
    await openEdit();
    await writeValue('');

    await fireEvent.press(save());

    expect(await screen.findByText(TEXT.valueEmpty)).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it.each([
    ['la descripción', () => writeDescription('Disney')],
    ['el valor', () => writeValue('30000')],
    ['el interruptor', () => toggle(ACTIVE)],
  ])('CA-RF29-F18 el aviso desaparece al editar %s', async (_field, edit) => {
    await newFilled('Netflix', '');
    await fireEvent.press(save());
    await screen.findByRole('alert');

    await edit();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.valueEmpty)).toBeNull();
  });

  it('CA-RF29-F13 el campo del valor escribe solo dígitos con puntos de miles y un tope de 999.999.999.999', async () => {
    await newFilled('Netflix', '');

    await writeValue('45000');
    expect(fieldValue()).toHaveDisplayValue('$ 45.000,00');
    await writeValue('abc-50000');
    expect(fieldValue()).toHaveDisplayValue('$ 500,00');
    await expectCap(fieldValue);
  });
});

describe('Guardar un cargo nuevo', () => {
  it('CA-RF29-F19 "Guardar cargo fijo" crea con el cuerpo exacto y una clave UUID, y nada más', async () => {
    await newFilled('  Netflix  ', '45000');

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock).toHaveBeenCalledWith(
      VISA_ID,
      { description: 'Netflix', value: 45000, active: true },
      expect.stringMatching(UUID),
    );
    expect(Object.keys(createMock.mock.calls[0][1]).sort()).toEqual([
      'active',
      'description',
      'value',
    ]);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F19 con el interruptor apagado envía activo: false (el campo siempre va)', async () => {
    await newFilled();
    await toggle(ACTIVE);

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][1]).toEqual({
      description: 'Netflix',
      value: 45000,
      active: false,
    });
  });

  it('CA-RF29-F20 al crear, la hoja se cierra, la lista se vuelve a pedir y el cargo aparece una sola vez en "ACTIVOS ESTE MES"', async () => {
    await newFilled();

    await fireEvent.press(save());

    await sheetClosed();
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText(/Netflix/)).toHaveLength(1);
    expect(screen.getByText(/\$ 45\.000 al mes/)).toBeOnTheScreen();
    expect(position('ACTIVOS ESTE MES')).toBeLessThan(position('Netflix'));
    expect(textOfScreen()).not.toContain('INACTIVOS');
    expect(textOfScreen()).not.toMatch(/guardad/i);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF29-F20 si se creó apagado aparece en "INACTIVOS"', async () => {
    await newFilled();
    await toggle(ACTIVE);

    await fireEvent.press(save());

    await sheetClosed();
    expect(await screen.findAllByText(/Netflix/)).toHaveLength(1);
    expect(position('INACTIVOS')).toBeGreaterThanOrEqual(0);
    expect(position('INACTIVOS')).toBeLessThan(position('Netflix'));
  });

  it('CA-RF29-F21 mientras guarda, el botón muestra un indicador, no se puede tocar y la hoja sigue abierta con lo escrito', async () => {
    const response = pending<FixedCharge>();
    await newFilled();
    createMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);

    expect(screen.queryByText('Guardar cargo fijo')).toBeNull();
    expect(buttonSave).toBeDisabled();
    expect(screen.getByText('Nuevo cargo fijo')).toBeOnTheScreen();
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    expect(fieldValue()).toHaveDisplayValue('$ 45.000,00');
    await act(async () => response.resolvePromise({ ...NETFLIX }));
  });

  it('CA-RF29-F21 dos toques seguidos envían una sola solicitud con una sola clave', async () => {
    const response = pending<FixedCharge>();
    await newFilled();
    createMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(createMock).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise({ ...NETFLIX }));
    expect(createMock).toHaveBeenCalledTimes(1);
  });
});

describe('Editar un cargo y activarlo o desactivarlo', () => {
  it('CA-RF29-F22 al cambiar solo el valor envía solo el valor, sin clave', async () => {
    await openEdit();
    await writeValue('49900');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id, { value: 49900 });
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F22 al cambiar la descripción y el valor envía los dos', async () => {
    await openEdit();
    await writeDescription('Netflix HD');
    await writeValue('49900');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id, {
      description: 'Netflix HD',
      value: 49900,
    });
  });

  it('CA-RF29-F22 la misma descripción con espacios sobrantes no cuenta como cambio', async () => {
    await openEdit();
    await writeDescription('  Netflix  ');

    await fireEvent.press(save());

    await sheetClosed();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F23 al apagar "Activo este mes" envía solo activo: false y "Netflix" pasa a "INACTIVOS"', async () => {
    await openEdit();
    await toggle(ACTIVE);

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id, { active: false });
    await sheetClosed();
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText(/Netflix/)).toHaveLength(1);
    expect(position('INACTIVOS')).toBeLessThan(position('Netflix'));
    expect(position('ACTIVOS ESTE MES')).toBeLessThan(position('Spotify'));
    expect(position('Spotify')).toBeLessThan(position('INACTIVOS'));
  });

  it('CA-RF29-F24 al encender "Activo este mes" de un cargo inactivo envía activo: true y pasa a "ACTIVOS ESTE MES"', async () => {
    await openEdit(GYM, '90.000');
    await toggle(ACTIVE);

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock).toHaveBeenCalledWith(VISA_ID, GYM.id, { active: true });
    await sheetClosed();
    expect(await screen.findAllByText(/Gimnasio/)).toHaveLength(1);
    expect(position('ACTIVOS ESTE MES')).toBeLessThan(position('Gimnasio'));
    expect(textOfScreen()).not.toContain('INACTIVOS');
  });

  it('CA-RF29-F25 guardar sin cambios no llama al backend y cierra la hoja', async () => {
    await openEdit();

    await fireEvent.press(save());

    await sheetClosed();
    expect(updateMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F26 dos toques seguidos al editar envían una sola solicitud y muestran el indicador', async () => {
    const response = pending<FixedCharge>();
    await openEdit();
    await writeValue('49900');
    updateMock.mockReturnValueOnce(response.promise);
    const buttonSave = save();

    await fireEvent.press(buttonSave);
    await fireEvent.press(buttonSave);

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Guardar cargo fijo')).toBeNull();
    await act(async () => response.resolvePromise({ ...NETFLIX, value: 49900 }));
    expect(updateMock).toHaveBeenCalledTimes(1);
  });
});

describe('Errores al guardar un cargo', () => {
  it('CA-RF29-F27 si la tarjeta ya no existe (404 al crear) avisa dentro de la hoja, que sigue abierta con lo escrito', async () => {
    await newFilled();
    createMock.mockRejectedValueOnce(new ApiError(404, 'Tarjeta no encontrada'));

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.cardNoExists);
    expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();
    expect(screen.getByText('Nuevo cargo fijo')).toBeOnTheScreen();
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    expect(fieldValue()).toHaveDisplayValue('$ 45.000,00');
  });

  it('CA-RF29-F27 si el cargo ya no existe (404 al editar) avisa y, al cerrar la hoja, la lista se vuelve a pedir y muestra lo que haya', async () => {
    await openEdit();
    updateMock.mockImplementationOnce(async () => {
      server.items = server.items.filter((c) => c.id !== NETFLIX.id);
      throw new ApiError(404, 'Cargo fijo no encontrado');
    });
    await writeValue('49900');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.chargeNoExists);
    expect(screen.queryByText('Cargo fijo no encontrado')).toBeNull();
    expect(fieldValue()).toHaveDisplayValue('$ 49.900,00');

    await fireEvent.press(backFromSheet('Editar cargo fijo'));

    await sheetClosed();
    await waitFor(() => expect(listMock.mock.calls.length).toBeGreaterThanOrEqual(2));
    await waitFor(() => expect(screen.queryByText(/Netflix/)).toBeNull());
    expect(screen.getByText(/Spotify/)).toBeOnTheScreen();
  });

  it('CA-RF29-F28 sin conexión al crear avisa, conserva lo escrito y reintenta con la misma clave y el mismo cuerpo', async () => {
    await newFilled();
    createMock.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(save());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    expect(fieldValue()).toHaveDisplayValue('$ 45.000,00');
    expect(save()).toBeEnabled();

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
    expect(createMock.mock.calls[1][2]).toBe(createMock.mock.calls[0][2]);
    expect(createMock.mock.calls[1][1]).toEqual(createMock.mock.calls[0][1]);
    await waitFor(() => expect(screen.queryByText(NETWORK)).toBeNull());
    await sheetClosed();
  });

  it('CA-RF29-F28 sin conexión al editar avisa, conserva lo escrito y reintenta el mismo cambio', async () => {
    await openEdit();
    updateMock.mockRejectedValueOnce(new NetworkError());
    await writeValue('49900');

    await fireEvent.press(save());

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(fieldValue()).toHaveDisplayValue('$ 49.900,00');

    await fireEvent.press(save());

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(updateMock.mock.calls[1]).toEqual(updateMock.mock.calls[0]);
    await sheetClosed();
    expect(screen.queryByText(NETWORK)).toBeNull();
  });

  it.each([400, 422, 500])(
    'CA-RF29-F29 ante un %s al crear muestra el mensaje general, sin textos del backend, y reintenta con la misma clave',
    async (status) => {
      await newFilled();
      createMock.mockRejectedValueOnce(new ApiError(status, 'valor debe ser mayor que 0'));

      await fireEvent.press(save());

      expect(await screen.findByRole('alert', { name: TEXT.errorSave })).toBeOnTheScreen();
      expectNoDoubtAfter(new ApiError(status, 'x'));
      expect(screen.queryByText(/valor debe ser/)).toBeNull();
      expect(fieldDescription()).toHaveDisplayValue('Netflix');
      expect(fieldValue()).toHaveDisplayValue('$ 45.000,00');

      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][2]).toBe(createMock.mock.calls[0][2]);
    },
  );

  it.each([400, 500])(
    'CA-RF29-F29 ante un %s al editar muestra el mensaje general con la hoja abierta y lo escrito intacto',
    async (status) => {
      await openEdit();
      updateMock.mockRejectedValueOnce(new ApiError(status, 'x'));
      await writeValue('49900');

      await fireEvent.press(save());

      expect(await screen.findByText(TEXT.errorSave)).toBeOnTheScreen();
      expect(screen.getByText('Editar cargo fijo')).toBeOnTheScreen();
      expect(fieldValue()).toHaveDisplayValue('$ 49.900,00');
      expect(save()).toBeEnabled();
    },
  );

  it.each([
    ['un 400', () => new ApiError(400, 'x'), TEXT.errorSave],
    ['un 422 sin code', () => new ApiError(422, 'x'), TEXT.errorSave],
  ])(
    'CA-RF29-F30 si el primer intento fue rechazado con %s y el usuario cambia la descripción, es una acción nueva con otra clave',
    async (_case, error, notice) => {
      await newFilled('Netflix', '45000');
      createMock.mockRejectedValueOnce(error());
      await fireEvent.press(save());
      await screen.findByText(notice);

      await writeDescription('Disney');
      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][1]).toEqual({
        description: 'Disney',
        value: 45000,
        active: true,
      });
      expect(createMock.mock.calls[1][2]).toMatch(UUID);
      expect(createMock.mock.calls[1][2]).not.toBe(createMock.mock.calls[0][2]);
    },
  );

  it.each([
    ['el valor', () => writeValue('30000'), { description: 'Netflix', value: 30000, active: true }],
    [
      'el interruptor',
      () => toggle(ACTIVE),
      { description: 'Netflix', value: 45000, active: false },
    ],
  ])(
    'CA-RF29-F30 si el primer intento fue rechazado y el usuario cambia %s, es una acción nueva con otra clave',
    async (_field, change, body) => {
      await newFilled('Netflix', '45000');
      createMock.mockRejectedValueOnce(new ApiError(400, 'x'));
      await fireEvent.press(save());
      await screen.findByText(TEXT.errorSave);

      await change();
      await fireEvent.press(save());

      await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
      expect(createMock.mock.calls[1][1]).toEqual(body);
      expect(createMock.mock.calls[1][2]).not.toBe(createMock.mock.calls[0][2]);
    },
  );

  it('CA-RF29-F31 ante un 401 al guardar la hoja no muestra un aviso de error propio', async () => {
    await newFilled();
    createMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await fireEvent.press(save());

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Guardar cargo fijo')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorSave)).toBeNull();
  });
});

// criteria/08-codigos-de-error.md
describe('Guardar un cargo: códigos de error', () => {
  async function failOnCreate(failure: Error) {
    await newFilled();
    createMock.mockRejectedValueOnce(failure);
    await fireEvent.press(save());
    const alert = await screen.findByRole('alert', ERROR_ALERT);
    expectNoDoubtAfter(failure);
    return alert;
  }
  async function failOnEdit(failure: Error) {
    await openEdit();
    updateMock.mockRejectedValueOnce(failure);
    await writeValue('49900');
    await fireEvent.press(save());
    const alert = await screen.findByRole('alert', ERROR_ALERT);
    expectNoDoubtAfter(failure);
    return alert;
  }
  async function retry() {
    await fireEvent.press(save());
    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(2));
  }

  it('CA-RNF04-07 si todavía se está guardando pide esperar y reintenta con la misma clave', async () => {
    const alert = await failOnCreate(withCode(409, 'IDEMPOTENCY_IN_PROGRESS'));

    expect(alert).toHaveTextContent(
      'Tu cargo fijo todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
    );
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    await retry();
    expect(createMock.mock.calls[1][2]).toBe(createMock.mock.calls[0][2]);
  });

  it('CA-RNF04-08 si la clave ya se usó avisa que puede estar guardado y el siguiente intento lleva otra clave', async () => {
    await newFilled();
    createMock.mockRejectedValueOnce(withCode(422, 'IDEMPOTENCY_KEY_REUSED'));
    await fireEvent.press(save());

    expect(
      await screen.findByRole('alert', {
        name: 'Puede que ya se haya guardado. Revisa tus cargos fijos antes de guardar.',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorSave)).toBeNull();
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    await retry();
    expect(createMock.mock.calls[1][2]).toMatch(UUID);
    expect(createMock.mock.calls[1][2]).not.toBe(createMock.mock.calls[0][2]);
  });

  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA al crear dice que la tarjeta ya no existe', async () => {
    const alert = await failOnCreate(withCode(404, 'CARD_NOT_FOUND'));

    expect(alert).toHaveTextContent(TEXT.cardNoExists);
  });

  it('CA-RNF04-11 con CARGO_NO_ENCONTRADO al editar dice que el cargo ya no existe y vuelve a pedir la lista', async () => {
    const alert = await failOnEdit(withCode(404, 'CHARGE_NOT_FOUND'));

    expect(alert).toHaveTextContent(TEXT.chargeNoExists);
    await waitFor(() => expect(listMock.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it('CA-RNF04-14 si al editar falta la tarjeta, dice que la tarjeta ya no existe', async () => {
    const alert = await failOnEdit(withCode(404, 'CARD_NOT_FOUND'));

    expect(alert).toHaveTextContent(TEXT.cardNoExists);
    expect(screen.queryByText(TEXT.chargeNoExists)).toBeNull();
  });

  it('CA-RNF04-15 una dirección que no existe al editar muestra el texto general', async () => {
    const alert = await failOnEdit(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorSave);
    expect(fieldValue()).toHaveDisplayValue('$ 49.900,00');
  });

  it('CA-RNF04-15 una dirección que no existe al crear muestra el texto general', async () => {
    const alert = await failOnCreate(routeNotFound());

    expect(alert).toHaveTextContent(TEXT.errorSave);
  });

  it.each(WITH_GENERAL_TEXT)(
    '%s con %s muestra el texto general, sin lo que manda el servidor',
    async (_id, _code, failure) => {
      const alert = await failOnCreate(failure);

      expect(alert).toHaveTextContent(TEXT.errorSave);
      expect(screen.queryByText(failure.message)).toBeNull();
    },
  );

  it('CA-RNF04-18 con un caso sin texto propio muestra el message y el action y conserva lo escrito', async () => {
    const alert = await failOnCreate(unknown());

    expect(alert).toHaveTextContent(MESSAGE_AND_ACTION);
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    await retry();
  });
});
