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
import { withCode, routeNotFound } from './helpers/errors';
import {
  button,
  switchItem,
  pending,
  NETWORK,
  TECHNICAL,
  textOfScreen,
  textsInOrder,
} from './helpers/cards';
import { expectAmount } from './helpers/amount';

// Pantalla "Cargos fijos" de una tarjeta: la lista y cómo se abre el formulario (criteria/05-tarjetas-pantallas.md,
// CA-RF29-F01 a F12, F39 a F41). El backend se simula en el borde del adaptador (lib/api/cards).
const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockParams: { id?: string; name?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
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
  loading: 'Cargando tus cargos fijos',
  errorLoad: 'No pudimos cargar los cargos fijos. Inténtalo de nuevo en unos minutos.',
  empty:
    'Esta tarjeta no tiene cargos fijos. Agrega los que te cobran cada mes, como una suscripción.',
  isResourceGone: 'Esta tarjeta ya no existe.',
};

const add = () => button('+ Agregar cargo fijo');
const hasAdd = () => screen.queryByRole('button', { name: '+ Agregar cargo fijo' }) !== null;
const row = (c: FixedCharge, value: string) => button(`${c.description}, $ ${value} al mes`);
const fieldDescription = () => screen.getByLabelText('Descripción');
const fieldValue = () => screen.getByLabelText('Monto en pesos');

async function show(charges: FixedCharge[] = [NETFLIX, SPOTIFY, GYM]) {
  const server = createServerOfCharges(charges);
  listMock.mockImplementation(server.listMock);
  await render(<Charges />);
  await screen.findByRole('button', { name: '+ Agregar cargo fijo' });
  return server;
}
async function openNew() {
  await show();
  await fireEvent.press(add());
  await screen.findByText('Nuevo cargo fijo');
}
async function openEdit() {
  await show();
  await fireEvent.press(row(NETFLIX, '45.000'));
  await screen.findByText('Editar cargo fijo');
}
function withoutList() {
  const text = textOfScreen();
  expect(text).not.toContain('ACTIVOS ESTE MES');
  expect(text).not.toContain('INACTIVOS');
  expect(hasAdd()).toBe(false);
  expect(screen.queryByText(TEXT.empty)).toBeNull();
}

beforeEach(() => {
  mockBack.mockClear();
  mockPush.mockClear();
  mockReplace.mockClear();
  mockParams = { id: VISA_ID, name: 'Visa Bancolombia' };
  listMock.mockReset().mockResolvedValue([]);
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Cargos fijos: título y carga', () => {
  it('CA-RF29-F01 muestra el nombre de la tarjeta como título, "Cargos fijos" y "Volver" regresa a la lista de tarjetas', async () => {
    await show();

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos')).toBeOnTheScreen();
    await fireEvent.press(button('Volver'));

    const returns =
      mockBack.mock.calls.length === 1 ||
      mockReplace.mock.calls.some(([route]) => route === '/cards');
    expect(returns).toBe(true);
  });

  it('CA-RF29-F01 si la pantalla se abre sin nombre, el título es solo "Cargos fijos"', async () => {
    mockParams = { id: VISA_ID };

    await show();

    expect(screen.getAllByText('Cargos fijos')).toHaveLength(1);
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF29-F02 al entrar pide los cargos de la tarjeta una sola vez, sin filtro, y no envía nada más', async () => {
    await show();

    expect(listMock).toHaveBeenCalledTimes(1);
    expect(listMock).toHaveBeenCalledWith(VISA_ID);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F03 mientras carga solo se ve el título y el indicador, sin secciones, botón, aviso de vacío ni errores', async () => {
    const load = pending<FixedCharge[]>();
    listMock.mockReturnValueOnce(load.promise);

    await render(<Charges />);

    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    withoutList();
    expect(screen.queryByRole('alert')).toBeNull();

    await act(async () => load.resolvePromise([NETFLIX]));

    expect(await screen.findByRole('button', { name: '+ Agregar cargo fijo' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();
  });

  it('CA-RF29-F04 si la consulta falla avisa, no muestra la lista y "Reintentar" vuelve a consultar la misma tarjeta', async () => {
    const second = pending<FixedCharge[]>();
    listMock.mockRejectedValueOnce(new ApiError(500, 'x')).mockReturnValueOnce(second.promise);
    await render(<Charges />);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
    withoutList();

    await fireEvent.press(button('Reintentar'));

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(2);
    expect(listMock).toHaveBeenLastCalledWith(VISA_ID);

    await act(async () => second.resolvePromise([NETFLIX]));

    expect(await screen.findByText(/Netflix/)).toBeOnTheScreen();
  });

  it('CA-RF29-F05 sin conexión avisa con "Reintentar" y el título y "Volver" siguen visibles', async () => {
    listMock.mockRejectedValueOnce(new NetworkError());
    await render(<Charges />);

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF29-F06 ante un 401 la pantalla no muestra un aviso de error propio', async () => {
    listMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await render(<Charges />);
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });

  it('CA-RF29-F07 si la tarjeta ya no existe (404) lo avisa, sin "Reintentar" ni "+ Agregar cargo fijo", y "Volver" sigue', async () => {
    listMock.mockRejectedValueOnce(new ApiError(404, 'Tarjeta no encontrada'));
    await render(<Charges />);

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
    expect(hasAdd()).toBe(false);
    expect(button('Volver')).toBeOnTheScreen();
    expect(screen.queryByText('Tarjeta no encontrada')).toBeNull();
  });
});

describe('Cargos fijos: lo que se ve según haya o no cargos', () => {
  it('CA-RF29-F08 sin cargos invita a agregar el primero, sin secciones', async () => {
    await show([]);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(add()).toBeOnTheScreen();
    const text = textOfScreen();
    expect(text).not.toContain('ACTIVOS ESTE MES');
    expect(text).not.toContain('INACTIVOS');
  });

  it('CA-RF29-F09 con cargos los separa en "ACTIVOS ESTE MES" e "INACTIVOS", con su valor al mes y en el orden recibido', async () => {
    await show();

    const text = textOfScreen();
    const en = (s: string) => text.indexOf(s);
    expect(en('ACTIVOS ESTE MES')).toBeGreaterThanOrEqual(0);
    expect(en('ACTIVOS ESTE MES')).toBeLessThan(en('Netflix'));
    expect(en('Netflix')).toBeLessThan(en('Spotify'));
    expect(en('Spotify')).toBeLessThan(en('INACTIVOS'));
    expect(en('INACTIVOS')).toBeLessThan(en('Gimnasio'));
    expect(en('Gimnasio')).toBeLessThan(en('+ Agregar cargo fijo'));
    expect(screen.getAllByText(/\$ 45\.000 al mes/)).toHaveLength(1);
    expect(screen.getAllByText(/\$ 25\.000 al mes/)).toHaveLength(1);
    expect(screen.getAllByText(/\$ 90\.000 al mes/)).toHaveLength(1);
    expect(screen.queryByText(TEXT.empty)).toBeNull();
  });

  it('CA-RF29-F09 el valor se redondea al peso solo al mostrarlo', async () => {
    await show([{ ...NETFLIX, value: 45900.5 }]);

    expect(screen.getByText(/\$ 45\.901 al mes/)).toBeOnTheScreen();
  });

  it('CA-RF29-F09 respeta el orden en que llegan dentro de cada sección', async () => {
    await show([SPOTIFY, GYM, NETFLIX, { ...GYM, id: 'g2', description: 'Yoga' }]);

    const text = textOfScreen();
    expect(text.indexOf('Spotify')).toBeLessThan(text.indexOf('Netflix'));
    expect(text.indexOf('Gimnasio')).toBeLessThan(text.indexOf('Yoga'));
  });

  it('CA-RF29-F10 si todos los cargos son activos, solo se ve "ACTIVOS ESTE MES"', async () => {
    await show([NETFLIX, SPOTIFY]);

    const text = textOfScreen();
    expect(text).toContain('ACTIVOS ESTE MES');
    expect(text).not.toContain('INACTIVOS');
  });

  it('CA-RF29-F10 si todos los cargos son inactivos, solo se ve "INACTIVOS"', async () => {
    await show([GYM]);

    const text = textOfScreen();
    expect(text).toContain('INACTIVOS');
    expect(text).not.toContain('ACTIVOS ESTE MES');
  });

  it.each([
    ['sin cargos', [] as FixedCharge[]],
    ['con cargos', [NETFLIX, SPOTIFY, GYM]],
  ])(
    'CA-RF29-F11 %s, "+ Agregar cargo fijo" abre la hoja "Nuevo cargo fijo" vacía y con el interruptor encendido',
    async (_case, charges) => {
      await show(charges);

      await fireEvent.press(add());

      expect(await screen.findByText('Nuevo cargo fijo')).toBeOnTheScreen();
      expect(fieldDescription()).toHaveDisplayValue('');
      expect(fieldValue()).toHaveDisplayValue('');
      expect(switchItem('Activo este mes')).toBeChecked();
    },
  );

  it('CA-RF29-F12 tocar una fila abre "Editar cargo fijo" con los datos de ese cargo, sin llamar al backend', async () => {
    await show();

    await fireEvent.press(row(GYM, '90.000'));

    expect(await screen.findByText('Editar cargo fijo')).toBeOnTheScreen();
    expect(fieldDescription()).toHaveDisplayValue('Gimnasio');
    expectAmount(fieldValue(), '$ 90.000,00');
    expect(switchItem('Activo este mes')).not.toBeChecked();
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF29-F12 un cargo activo se abre con el interruptor encendido', async () => {
    await show();

    await fireEvent.press(row(NETFLIX, '45.000'));

    await screen.findByText('Editar cargo fijo');
    expect(fieldDescription()).toHaveDisplayValue('Netflix');
    expectAmount(fieldValue(), '$ 45.000,00');
    expect(switchItem('Activo este mes')).toBeChecked();
  });
});

describe('Cargos fijos: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF29-F39 la lista se anuncia con botones: "Volver", "+ Agregar cargo fijo" y cada fila con su descripción y su valor', async () => {
    await show();

    expect(button('Volver')).toBeOnTheScreen();
    expect(add()).toBeOnTheScreen();
    expect(row(NETFLIX, '45.000')).toBeOnTheScreen();
    expect(row(SPOTIFY, '25.000')).toBeOnTheScreen();
    expect(row(GYM, '90.000')).toBeOnTheScreen();
  });

  it('CA-RF29-F39 el aviso de error de la consulta se anuncia como alerta', async () => {
    listMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<Charges />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorLoad);
  });

  it.each([
    ['la lista', async () => show()],
    ['la hoja de un cargo nuevo', openNew],
    ['la hoja de editar', openEdit],
  ])(
    'CA-RF29-F40 los textos de %s son cotidianos, sin términos técnicos ni contables',
    async (_case, open) => {
      await open();

      const text = textsInOrder().join(' | ');
      expect(text).not.toMatch(TECHNICAL);
      expect(text).not.toMatch(/recurrente/i);
    },
  );

  it('CA-RF29-F41 no hay ningún total: ni de activos, ni de inactivos, ni de todos', async () => {
    await show();

    const text = textOfScreen();
    expect(text).not.toMatch(/total/i);
    expect(text).not.toMatch(/70\.000|115\.000|160\.000/);
  });

  it('CA-RF29-F41 cada valor se muestra tal como lo devolvió el backend, redondeado al peso solo al mostrarlo', async () => {
    await show([
      { ...NETFLIX, value: 45000.4 },
      { ...SPOTIFY, value: 24999.6 },
    ]);

    expect(screen.getByText(/\$ 45\.000 al mes/)).toBeOnTheScreen();
    expect(screen.getByText(/\$ 25\.000 al mes/)).toBeOnTheScreen();
    expect(textOfScreen()).not.toMatch(/total/i);
  });
});

// criteria/08-codigos-de-error.md
describe('Cargos fijos: códigos de error al cargar', () => {
  it('CA-RNF04-11 con TARJETA_NO_ENCONTRADA dice que la tarjeta ya no existe, sin "Reintentar"', async () => {
    listMock.mockRejectedValueOnce(withCode(404, 'CARD_NOT_FOUND'));

    await render(<Charges />);

    expect(await screen.findByText(TEXT.isResourceGone)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('CA-RNF04-15 una dirección que no existe muestra el texto general y deja reintentar', async () => {
    listMock.mockRejectedValueOnce(routeNotFound());
    await render(<Charges />);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.isResourceGone)).toBeNull();

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
  });
});
