import NewTransaction from '@/app/new-transaction';
import { createPurchase } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { longDate } from '@/lib/utils/dates';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  leaveClock,
  OPTION,
  reachOnSummary,
  selectCard,
  useClock,
  wait,
  writeValue,
} from './helpers/card-purchase';
import {
  amountField,
  chip,
  DESKTOP,
  fillIn,
  MOBILE,
  noteField,
  save,
  serve,
  setWidth,
  showForm,
} from './helpers/register-desktop';

// La fecha que avanza sola y «Registrar otro» (criteria/13-mejoras-registro.md, CA-RF06-50 a 57 y 69, issue #143). Hoy es el
// 19 de noviembre de 2026 (reloj simulado).
const mockBack = jest.fn();
let mockType = 'EXPENSE';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ type: mockType }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const create = jest.mocked(createTransaction);
const SUMMARY = '¿Quieres agregar una nota?';
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));

async function toDate(category = 'Alimentación') {
  await writeValue('45000');
  await press(category);
  await press('Tarjeta débito');
  await screen.findByText('¿Cuándo fue?');
}

async function saveFromDate() {
  await press('Hoy');
  await press('Guardar');
  await screen.findByText('¡Listo!');
}

async function open(type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  mockType = type;
  await render(<NewTransaction />);
}

beforeEach(() => {
  mockBack.mockReset();
  mockType = 'EXPENSE';
  setWidth(MOBILE);
  useClock();
  serve();
});
afterEach(() => leaveClock());

describe('Fecha', () => {
  it.each([
    ['Hoy', '2026-11-19'],
    ['Ayer', '2026-11-18'],
  ])('CA-RF06-50 tocar «%s» avanza solo al resumen y se envía esa fecha', async (option, date) => {
    await open();
    await toDate();

    await press(option);

    expect(await screen.findByText(SUMMARY)).toBeOnTheScreen();
    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByText(option)).toBeOnTheScreen();
    await press('Guardar');
    await screen.findByText('¡Listo!');
    expect(create.mock.calls[0][0].date).toBe(date);
  });

  it('CA-RF06-51 «Otra fecha» no avanza hasta tocar «Siguiente»', async () => {
    await open();
    await toDate();

    await press('Otra fecha');
    await press(longDate('2026-11-05'));

    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    expect(screen.queryByText(SUMMARY)).toBeNull();
    await press('Siguiente');
    expect(await screen.findByText(SUMMARY)).toBeOnTheScreen();
  });
});

describe('«Siguiente» en la fecha', () => {
  it('CA-RF06-69 solo aparece con «Otra fecha»; «Atrás» se mantiene', async () => {
    const next = () => screen.queryByRole('button', { name: 'Siguiente' });
    await open();
    await toDate();
    expect(next()).toBeNull();
    expect(button('Atrás')).toBeOnTheScreen();

    await press('Ayer');
    await press('Atrás');

    expect(button('Ayer')).toBeSelected();
    expect(next()).toBeNull();
    await press('Otra fecha');
    expect(next()).toBeOnTheScreen();
  });
});

describe('Registrar otro', () => {
  it.each([
    ['EXPENSE' as const, 'Nuevo egreso', 'Alimentación'],
    ['INCOME' as const, 'Nuevo ingreso', 'Salario'],
  ])(
    'CA-RF06-52 tras guardar un %s, «Registrar otro» empieza uno vacío del mismo tipo',
    async (type, title, category) => {
      await open(type);
      await toDate(category);
      await press('Ayer');
      await fireEvent.changeText(await screen.findByLabelText('Nota'), 'primero');
      await press('Guardar');
      await screen.findByText('¡Listo!');
      expect(button('Listo')).toBeOnTheScreen();

      await press('Registrar otro');

      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(screen.getByText('1 de 5')).toBeOnTheScreen();
      expect(amountField().props.value).toBe('');
      expect(create).toHaveBeenCalledTimes(1);

      await writeValue('45000');
      expect(await screen.findByRole('button', { name: category })).not.toBeSelected();
      await press(category);
      expect(button('Tarjeta débito')).not.toBeSelected();
      await press('Tarjeta débito');
      await saveFromDate();
      expect(create.mock.calls[1][0]).toEqual({
        type,
        amount: 45000,
        date: '2026-11-19',
        categoryId: create.mock.calls[0][0].categoryId,
        paymentMethod: 'DEBIT',
      });
    },
  );

  it('CA-RF06-53 el nuevo registro lleva otra clave de idempotencia aunque los datos sean iguales', async () => {
    await open();
    await toDate();
    await saveFromDate();
    await press('Registrar otro');

    await toDate();
    await saveFromDate();

    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
    expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
  });

  it('CA-RF06-54 en la compra con tarjeta empieza vacío y la segunda compra lleva otra clave', async () => {
    const buy = jest.mocked(createPurchase);
    await reachOnSummary();
    await press('Guardar');
    await screen.findByText('¡Listo!');

    await press('Registrar otro');

    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expect(amountField().props.value).toBe('');
    await writeValue('1254700');
    await press('Alimentación');
    await press('Tarjeta crédito');
    await screen.findByRole('button', { name: OPTION.visa });
    await selectCard(OPTION.visa);
    expect(button('1 cuota')).toBeSelected();
    await wait(400);
    await press('Siguiente');
    await saveFromDate();
    expect(buy).toHaveBeenCalledTimes(2);
    expect(buy.mock.calls[1][1].installments).toBe(1);
    expect(buy.mock.calls[1][2]).not.toBe(buy.mock.calls[0][2]);
  });

  it('CA-RF06-55 dos toques en «Registrar otro» dejan un solo registro vacío sin enviar nada', async () => {
    await open();
    await toDate();
    await saveFromDate();
    const again = button('Registrar otro');

    await act(async () => {
      await Promise.all([fireEvent.press(again), fireEvent.press(again)]);
    });

    expect(screen.getAllByText('1 de 5')).toHaveLength(1);
    expect(amountField().props.value).toBe('');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-56 en escritorio muestra el formulario vacío del mismo tipo', async () => {
    setWidth(DESKTOP);
    await showForm();
    await fillIn();
    await fireEvent.changeText(noteField(), 'primero');
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');

    await press('Registrar otro');

    await screen.findByRole('button', { name: 'Alimentación' });
    expect(amountField().props.value).toBe('');
    expect(noteField().props.value).toBe('');
    expect(chip('Alimentación', false)).toBeOnTheScreen();
    expect(chip('Tarjeta débito', false)).toBeOnTheScreen();
    expect(chip('Hoy', true)).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fillIn();
    await fireEvent.press(save());
    await screen.findByText('¡Listo!');
    expect(create.mock.calls[1][0].type).toBe('EXPENSE');
    expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
  });

  it('CA-RF06-57 «Listo» sigue saliendo del registro', async () => {
    await open();
    await toDate();
    await saveFromDate();

    await press('Listo');

    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});
