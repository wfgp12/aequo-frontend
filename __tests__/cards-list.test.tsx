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
import { AMEX, createServerOfCards, shownDebt, VISA, VISA_ID } from './helpers/cards-data';
import { showDetail } from './helpers/card-detail';
import { returnOnFocus } from './helpers/router-mock';
import {
  button,
  switchItem,
  theSheet,
  pending,
  NETWORK,
  TECHNICAL,
  textOfScreen,
  textsInOrder,
  VIEW_ALL,
  backFromSheet,
} from './helpers/cards';

// Pantalla "Mis tarjetas": la lista y cómo se abre el formulario (criteria/05-tarjetas-pantallas.md, CA-RF24-F03
// a F12, F48 a F51; la fila abre el detalle desde el paquete 5.3.3: criteria/05-detalle-de-tarjeta.md, CA-RF30-F01
// y F29). El formulario de editar se abre desde el detalle de la tarjeta. El backend se simula en el borde del
// adaptador (lib/api/cards).
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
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
  loading: 'Cargando tus tarjetas',
  errorLoad: 'No pudimos cargar tus tarjetas. Inténtalo de nuevo en unos minutos.',
  empty: 'Todavía no tienes tarjetas. Agrega la primera para empezar.',
  note: 'Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que tenían.',
};

const add = () => button('+ Agregar tarjeta');
const hasAdd = () => screen.queryByRole('button', { name: '+ Agregar tarjeta' }) !== null;
const fieldAlias = () => screen.getByLabelText('Alias');
const fieldRate = () => screen.getByLabelText('Tasa de interés E.A.');
// CAMBIA con el paquete #131 (D11): el nombre de la fila suma la deuda de la tarjeta.
const rowOf = (t: Card, rate: string) =>
  button(`${t.name}, Tasa ${rate} % E.A., Deuda ${shownDebt(t)}`);

async function show(cards: Card[] = [VISA, AMEX]) {
  const server = createServerOfCards(cards);
  listMock.mockImplementation(server.listMock);
  await render(<Cards />);
  await screen.findByRole('button', { name: '+ Agregar tarjeta' });
  return server;
}
/** El formulario de editar se abre desde el detalle de la tarjeta (botón "Editar tarjeta"). */
async function openEdit() {
  await showDetail({ server: createServerOfCards([VISA, AMEX]) });
  await fireEvent.press(button('Editar tarjeta'));
  await screen.findByText('Guardar tarjeta');
}
const sheetOpen = () => screen.queryByLabelText('Alias', VIEW_ALL) !== null;
async function openNew() {
  await show();
  await fireEvent.press(add());
  await screen.findByText('Nueva tarjeta');
}
function withoutList() {
  expect(screen.queryByText(/^Tasa /)).toBeNull();
  expect(hasAdd()).toBe(false);
  expect(screen.queryByText(TEXT.empty)).toBeNull();
}

beforeEach(() => {
  mockBack.mockClear();
  mockPush.mockClear();
  listMock.mockReset().mockResolvedValue([]);
  jest.mocked(getCard).mockReset();
  jest.mocked(getProjection).mockReset();
  createMock.mockReset();
  updateMock.mockReset();
  deleteMock.mockReset();
});

describe('Mis tarjetas: título y carga', () => {
  it('CA-RF24-F03 muestra el título "Mis tarjetas" y "Volver" regresa a la pantalla anterior', async () => {
    await show();

    expect(screen.getByText('Mis tarjetas')).toBeOnTheScreen();
    await fireEvent.press(button('Volver'));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('CA-RF24-F04 al entrar pide las tarjetas una sola vez y no envía nada más', async () => {
    await show();

    expect(listMock).toHaveBeenCalledTimes(1);
    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F05 mientras carga solo se ve el título y el indicador, sin lista, botón, aviso de vacío ni errores', async () => {
    const load = pending<Card[]>();
    listMock.mockReturnValueOnce(load.promise);

    await render(<Cards />);

    expect(screen.getByText('Mis tarjetas')).toBeOnTheScreen();
    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    withoutList();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();

    await act(async () => load.resolvePromise([VISA]));

    expect(await screen.findByRole('button', { name: '+ Agregar tarjeta' })).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();
  });

  it('CA-RF24-F06 si la consulta falla avisa, no muestra la lista y "Reintentar" vuelve a consultar', async () => {
    const second = pending<Card[]>();
    listMock.mockRejectedValueOnce(new ApiError(500, 'x')).mockReturnValueOnce(second.promise);
    await render(<Cards />);

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(TEXT.errorLoad);
    withoutList();

    await fireEvent.press(button('Reintentar'));

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(2);

    await act(async () => second.resolvePromise([VISA]));

    expect(await screen.findByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
  });

  it('CA-RF24-F07 sin conexión avisa con "Reintentar" y el título y "Volver" siguen visibles', async () => {
    listMock.mockRejectedValueOnce(new NetworkError());
    await render(<Cards />);

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(screen.getByText('Mis tarjetas')).toBeOnTheScreen();
    expect(button('Volver')).toBeOnTheScreen();
  });

  it('CA-RF24-F08 ante un 401 la pantalla no muestra un aviso de error propio', async () => {
    listMock.mockRejectedValueOnce(new ApiError(401, 'Sesión inválida o vencida'));

    await render(<Cards />);
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(TEXT.errorLoad)).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Mis tarjetas: lo que se ve según haya o no tarjetas', () => {
  it('CA-RF24-F09 sin tarjetas invita a agregar la primera y no muestra filas ni errores', async () => {
    await show([]);

    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
    expect(add()).toBeOnTheScreen();
    expect(screen.queryByText(/^Tasa /)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('CA-RF24-F10 con tarjetas muestra una fila por tarjeta con su nombre y su tasa, y al final "+ Agregar tarjeta"', async () => {
    await show([AMEX, VISA]);

    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 24,21 % E.A.')).toBeOnTheScreen();
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Tasa 29,21 % E.A.')).toBeOnTheScreen();
    const text = textOfScreen();
    expect(text.indexOf('Amex')).toBeLessThan(text.indexOf('Visa Bancolombia'));
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('+ Agregar tarjeta'));
    // Desde el paquete 5.2.4: debajo de "+ Agregar tarjeta" está el botón del avance en efectivo (CA-RF28-F01)
    expect(button('Avance en efectivo')).toBeOnTheScreen();
    expect(text.indexOf('+ Agregar tarjeta')).toBeLessThan(text.indexOf('Avance en efectivo'));
    expect(screen.queryByText(TEXT.empty)).toBeNull();
  });

  it('CA-RF24-F10 conserva el orden en que llegan las tarjetas, sin reordenarlas', async () => {
    listMock.mockResolvedValue([{ ...VISA }, { ...AMEX }]);
    await render(<Cards />);
    await screen.findByText('Amex');

    const text = textOfScreen();
    expect(text.indexOf('Visa Bancolombia')).toBeLessThan(text.indexOf('Amex'));
  });

  // CAMBIA con el paquete #131 (criteria/05-card-debt.md): antes la lista no mostraba deuda; ahora cada fila muestra su
  // deuda (CA-RF48-F14). Sin días ni cupo en los datos, sigue sin «Corte», «Pago» ni «Cupo».
  it('CA-RF24-F10 sin días ni cupo en los datos, las filas no muestran corte, pago ni cupo', async () => {
    await show();

    expect(textOfScreen()).not.toMatch(/corte|pago|cupo/i);
  });

  it('CA-RF24-F11 la tasa de cada fila se muestra con coma decimal y sin ceros ni decimales de más', async () => {
    const rates: [number, string][] = [
      [0.24, 'Tasa 24 % E.A.'],
      [0.2921, 'Tasa 29,21 % E.A.'],
      [0.083, 'Tasa 8,3 % E.A.'],
      [0.07, 'Tasa 7 % E.A.'],
      [0.57, 'Tasa 57 % E.A.'],
      [0, 'Tasa 0 % E.A.'],
      [1, 'Tasa 100 % E.A.'],
    ];
    await show(
      rates.map(([effectiveAnnualRate], i) => ({
        ...VISA,
        id: `t${i}`,
        name: `Tarjeta ${i}`,
        effectiveAnnualRate,
      })),
    );

    rates.forEach(([, text]) => expect(screen.getByText(text)).toBeOnTheScreen());
    expect(textOfScreen()).not.toMatch(/\d,\d{4,}/);
  });

  it.each([
    ['sin tarjetas', [] as Card[]],
    ['con tarjetas', [VISA, AMEX]],
  ])(
    'CA-RF24-F12 %s, "+ Agregar tarjeta" abre la hoja "Nueva tarjeta" vacía',
    async (_case, cards) => {
      await show(cards);

      await fireEvent.press(add());

      expect(await screen.findByText('Nueva tarjeta')).toBeOnTheScreen();
      expect(fieldAlias()).toHaveDisplayValue('');
      expect(fieldRate()).toHaveDisplayValue('');
      expect(switchItem('Compras a 1 cuota sin intereses')).not.toBeChecked();
    },
  );

  it.each([
    ['Visa Bancolombia', VISA, '29,21'],
    ['Amex', AMEX, '24,21'],
  ])(
    'CA-RF30-F01 tocar la fila "%s" abre el detalle de esa tarjeta, una sola vez, sin abrir la hoja ni llamar al backend',
    async (_name, card, rate) => {
      await show();

      await fireEvent.press(rowOf(card, rate));

      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/cards/[id]',
        params: { id: card.id, name: card.name },
      });
      expect(screen.queryByText('Editar tarjeta', VIEW_ALL)).toBeNull();
      expect(sheetOpen()).toBe(false);
      expect(listMock).toHaveBeenCalledTimes(1);
      expect(getCard).not.toHaveBeenCalled();
      expect(getProjection).not.toHaveBeenCalled();
      expect(createMock).not.toHaveBeenCalled();
      expect(updateMock).not.toHaveBeenCalled();
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF30-F01 "+ Agregar tarjeta" sigue abriendo la hoja "Nueva tarjeta" sobre la lista, sin navegar', async () => {
    await show();

    await fireEvent.press(add());

    expect(await screen.findByText('Nueva tarjeta')).toBeOnTheScreen();
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe('Mis tarjetas: al volver de un detalle (la pantalla recupera el foco)', () => {
  it('CA-RF30-F29 vuelve a pedir la lista y muestra el nombre y la tasa nuevos, sin duplicar la fila', async () => {
    const server = await show();
    expect(listMock).toHaveBeenCalledTimes(1);
    await server.updateMock(VISA_ID, { name: 'Visa Oro', effectiveAnnualRate: 0.315 });

    await returnOnFocus();

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(await screen.findAllByText('Visa Oro')).toHaveLength(1);
    expect(screen.getByText('Tasa 31,5 % E.A.')).toBeOnTheScreen();
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(screen.queryByText('Tasa 29,21 % E.A.')).toBeNull();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.getAllByText(/^Tasa /)).toHaveLength(2);
  });

  it('CA-RF30-F29 la tarjeta eliminada ya no aparece al volver', async () => {
    const server = await show();
    await server.deleteMock(VISA_ID);

    await returnOnFocus();

    await waitFor(() => expect(screen.queryByText('Visa Bancolombia')).toBeNull());
    expect(listMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Amex')).toBeOnTheScreen();
  });

  it('CA-RF30-F29 si era la última tarjeta, al volver se ve el aviso de vacío', async () => {
    const server = await show([VISA]);
    await server.deleteMock(VISA_ID);

    await returnOnFocus();

    expect(await screen.findByText(TEXT.empty)).toBeOnTheScreen();
    expect(screen.queryByText('Visa Bancolombia')).toBeNull();
    expect(screen.queryByText(/^Tasa /)).toBeNull();
  });

  it('CA-RF30-F29 mientras se vuelve a pedir se siguen viendo las filas que ya estaban, sin indicador de carga', async () => {
    await show();
    const newItem = pending<Card[]>();
    listMock.mockReturnValueOnce(newItem.promise);

    await returnOnFocus();

    expect(listMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText('Amex')).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT.loading)).toBeNull();

    await act(async () => newItem.resolvePromise([{ ...AMEX }]));

    await waitFor(() => expect(screen.queryByText('Visa Bancolombia')).toBeNull());
    expect(screen.getByText('Amex')).toBeOnTheScreen();
  });
});

describe('Mis tarjetas: ir a los cargos fijos', () => {
  it('CA-RF24-F48 "Cargos fijos" cierra la hoja y navega a la pantalla de esa tarjeta con su nombre, sin enviar nada', async () => {
    await openEdit();
    await fireEvent.changeText(fieldAlias(), 'Otro alias');

    await fireEvent.press(button('Cargos fijos'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/cards/[id]/charges',
      params: { id: VISA_ID, name: 'Visa Bancolombia' },
    });
    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(updateMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('CA-RF24-F48 lo escrito en el formulario se descarta: al volver a abrir la tarjeta se ve el alias guardado', async () => {
    await openEdit();
    await fireEvent.changeText(fieldAlias(), 'Otro alias');
    await fireEvent.press(button('Cargos fijos'));
    await waitFor(() => expect(sheetOpen()).toBe(false));

    // Al volver a abrir la hoja desde el detalle, se ve el alias guardado
    await fireEvent.press(button('Editar tarjeta'));

    await screen.findByText('Guardar tarjeta');
    expect(fieldAlias()).toHaveDisplayValue('Visa Bancolombia');
  });
});

describe('Mis tarjetas: accesibilidad y lenguaje (RNF-04, RNF-06, RNF-11)', () => {
  it('CA-RF24-F49 la lista se anuncia con botones: "Volver", "+ Agregar tarjeta" y cada fila con su nombre y su tasa', async () => {
    await show();

    expect(button('Volver')).toBeOnTheScreen();
    expect(add()).toBeOnTheScreen();
    expect(rowOf(VISA, '29,21')).toBeOnTheScreen();
    expect(rowOf(AMEX, '24,21')).toBeOnTheScreen();
  });

  it('CA-RF24-F49 el formulario de una tarjeta nueva se anuncia con sus botones, campos e interruptor', async () => {
    await openNew();

    expect(backFromSheet('Nueva tarjeta')).toBeOnTheScreen();
    expect(button('Guardar tarjeta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Alias')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tasa de interés E.A.')).toBeOnTheScreen();
    expect(
      screen.getByRole('switch', { name: 'Compras a 1 cuota sin intereses' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF24-F49 el formulario de editar suma "Cargos fijos" y "Eliminar tarjeta" como botones y el interruptor con su estado', async () => {
    await openEdit();

    expect(backFromSheet('Editar tarjeta')).toBeOnTheScreen();
    expect(button('Guardar tarjeta')).toBeOnTheScreen();
    expect(button('Cargos fijos')).toBeOnTheScreen();
    expect(button('Eliminar tarjeta')).toBeOnTheScreen();
    expect(switchItem('Compras a 1 cuota sin intereses')).toBeChecked();
  });

  it('CA-RF24-F49 el aviso de error de la consulta se anuncia como alerta', async () => {
    listMock.mockRejectedValueOnce(new ApiError(500, 'x'));
    await render(<Cards />);

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.errorLoad);
  });

  it.each([
    ['la lista', async () => show()],
    ['la hoja de una tarjeta nueva', openNew],
    ['la hoja de editar', openEdit],
  ])(
    'CA-RF24-F50 los textos de %s son cotidianos, sin términos técnicos ni contables',
    async (_case, open) => {
      await open();

      const text = textsInOrder().join(' | ');
      expect(text).not.toMatch(TECHNICAL);
      expect(text).not.toMatch(/\bnombre\b/i);
    },
  );

  it('CA-RF24-F50 la hoja de editar dice "Alias" y "Tasa de interés E.A.", con la nota de la tasa en lenguaje cotidiano', async () => {
    await openEdit();

    expect(screen.getByText(TEXT.note)).toBeOnTheScreen();
    expect(screen.getByText('Cargos fijos')).toBeOnTheScreen();
    expect(screen.getByText('Eliminar tarjeta')).toBeOnTheScreen();
    // CAMBIA con el paquete #131: los tres campos opcionales de cupo y días ya existen (CA-RF48-F06)
    expect(screen.getByLabelText('Cupo (opcional)')).toBeOnTheScreen();
  });

  // CAMBIA con el paquete #131: la lista muestra la deuda de cada tarjeta (CA-RF48-F14); los formularios siguen sin montos
  it('CA-RF24-F51 la lista no muestra más montos que la deuda de cada tarjeta y los formularios, ninguno', async () => {
    await show();
    // Solo la deuda de cada fila: cualquier otro monto en la lista (cupo, total, cuotas...) hace fallar la prueba
    const withoutDebts = [VISA, AMEX].reduce(
      (text, card) => text.replace(shownDebt(card), ''),
      textsInOrder().join(' '),
    );
    expect(withoutDebts).not.toContain('$');
    await screen.unmount();

    // El formulario de editar se abre desde el detalle, que sí muestra montos del backend: se mira solo la hoja
    await openEdit();

    expect(theSheet().queryByText(/\$/)).toBeNull();
    expect(theSheet().queryByText(/deuda|cuota estimada|total/i)).toBeNull();
  });
});
