import RecurringIncomes from '@/app/recurring-incomes';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { pending, theSheet } from './helpers/cards';
import { NETWORK_EN, SPANISH_MARKS } from './helpers/english';
import { CATEGORIES, CLASSES, incomeCategory, RENT, SALARY } from './helpers/recurring-data';
import { DELETE_TEXT, DELETE_TITLE } from './helpers/recurring-texts';
import {
  api,
  flip,
  listSwitch,
  modals,
  resetApi,
  save,
  sheetButton,
  sheetSwitch,
  texts,
  useDecember18,
  writeAmount,
} from './helpers/recurring';

// Ingresos recurrentes en inglés (criteria/07-income-contributions.md, CA-RF44-F41). Los datos propios van sin
// tildes para poder detectar cualquier texto de la app que se quede en español.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const PAYCHECK = { ...SALARY, description: 'Paycheck' };
const LOCAL_RENT = { ...RENT, description: 'Local rent' };
const LESSONS = { ...CLASSES, description: 'Lessons', categoryId: 'u-lessons' };

// Textos de la pantalla en español que, tal cual, no pueden quedar en inglés (no tienen tilde: se buscan exactos)
const SPANISH_EXACT = [
  'Volver',
  'Cancelar',
  'Eliminar',
  'Guardar',
  'Guardar igual',
  'Reintentar',
  'Activo',
  'Desactivado',
  'Descripción',
  'Monto',
  'Categoría',
  'Método de pago',
  'Elegir categoría',
  'Elegir método',
  'Cómo funciona',
  'Categoría actual',
  'Cargando categoría',
  'Ingreso recurrente',
  'Ingresos recurrentes',
  'Guardar ingreso recurrente',
  'Eliminar ingreso recurrente',
  'Efectivo',
  'Transferencia',
  'Tarjeta débito',
  'Salario',
  'Otros ingresos',
];

/** Ningún texto con letras o signos del español, ni ningún texto o botón que sea justo uno de los de la lista. */
function noSpanish() {
  expect(texts().filter((text) => SPANISH_MARKS.test(text))).toEqual([]);
  expect(texts().filter((text) => SPANISH_EXACT.includes(text.trim()))).toEqual([]);
  SPANISH_EXACT.forEach((name) => expect(screen.queryAllByRole('button', { name })).toHaveLength(0));
}
const shows = (...expected: string[]) =>
  expected.forEach((text) => expect(screen.getAllByText(text).length).toBeGreaterThan(0));

beforeEach(() => {
  useDecember18();
  resetApi();
  api.list.mockResolvedValue([PAYCHECK, LOCAL_RENT, LESSONS]);
  api.categories.mockResolvedValue([
    incomeCategory('c-salary', 'Salario', 'SALARY'),
    incomeCategory('c-other-income', 'Otros ingresos', 'OTHER_INCOME'),
    incomeCategory('u-lessons', 'Lessons', null),
  ]);
});
afterEach(() => jest.useRealTimers());

async function showList() {
  await render(<RecurringIncomes />);
  await screen.findByRole('button', { name: /^Paycheck, / });
}

describe('Ingresos recurrentes en inglés', () => {
  it('CA-RF44-F41 el estado de carga', async () => {
    api.list.mockReturnValue(new Promise(() => {}));
    await render(<RecurringIncomes />);

    expect(screen.getByLabelText('Loading your recurring income')).toBeOnTheScreen();
    expect(screen.getByText('Recurring income')).toBeOnTheScreen();
  });

  it('CA-RF44-F41 la lista', async () => {
    await showList();

    shows(
      'Recurring income',
      'What they are',
      'Bank transfer · day 30 of each month',
      'Cash · day 5 of each month',
      'Debit card · day 18 of each month',
      'Turned off',
      '+ Add recurring income',
    );
    expect(
      screen.getByText(/They are added automatically every month until you turn them off\./),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF44-F41 un fallo de carga y la lista vacía', async () => {
    api.list.mockRejectedValueOnce(new NetworkError());
    await render(<RecurringIncomes />);

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK_EN);
    noSpanish();

    api.list.mockResolvedValue([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: '+ Add recurring income' });
    noSpanish();
  });

  it('CA-RF44-F41 la hoja para agregar y su aviso de validación', async () => {
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: '+ Add recurring income' }));
    await screen.findByText('Recurring income', { exact: true });

    for (const text of [
      'Description',
      'Amount',
      'Day of the month it arrives',
      'Payment method',
      'Category',
    ]) {
      expect(theSheet().getAllByText(text).length).toBeGreaterThan(0);
    }
    expect(theSheet().getByText(/How it works/)).toBeOnTheScreen();
    expect(sheetButton('Save recurring income')).toBeOnTheScreen();
    expect(theSheet().queryByText('Delete recurring income')).toBeNull();
    noSpanish();

    await fireEvent.press(save());

    expect(await theSheet().findByRole('alert')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF44-F41 la hoja de un ingreso: categoría traducida, selector de categorías y de métodos', async () => {
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Paycheck, / }));
    await screen.findByText('Recurring income', { exact: true });

    expect(await theSheet().findByText('Salary')).toBeOnTheScreen();
    expect(theSheet().queryByText('Salario')).toBeNull();
    expect(sheetButton('Delete recurring income')).toBeOnTheScreen();
    expect(theSheet().getByText('Active')).toBeOnTheScreen();
    noSpanish();

    await fireEvent.press(theSheet().getByText('Salary'));
    expect(await screen.findByRole('button', { name: 'Salary' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Other income' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Salario' })).toBeNull();
    noSpanish();
    await fireEvent.press(screen.getByRole('button', { name: 'Salary' }));

    await fireEvent.press(theSheet().getByText('Bank transfer'));
    for (const name of ['Cash', 'Debit card', 'Bank transfer']) {
      expect(await screen.findByRole('button', { name })).toBeOnTheScreen();
    }
    noSpanish();
  });

  it('CA-RF44-F41 el error al guardar', async () => {
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Paycheck, / }));
    await screen.findByText('Recurring income', { exact: true });
    await writeAmount('4000000');
    api.update.mockRejectedValueOnce(new NetworkError());

    await fireEvent.press(save());

    expect(await theSheet().findByText(NETWORK_EN)).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF44-F41 el aviso de que hoy es su día, al reactivar desde la hoja', async () => {
    api.list.mockResolvedValue([PAYCHECK, LOCAL_RENT, { ...LESSONS, dayOfMonth: 18 }]);
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Lessons, / }));
    await screen.findByText('Recurring income', { exact: true });
    await flip(() => sheetSwitch('Active'));

    await fireEvent.press(save());

    expect(await screen.findByText("Today is this income's day")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save anyway' })).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF44-F41 el diálogo de eliminar, con su título y su aviso en inglés', async () => {
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Paycheck, / }));
    await screen.findByText('Recurring income', { exact: true });

    await fireEvent.press(sheetButton('Delete recurring income'));

    expect(await screen.findByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeOnTheScreen();
    expect(screen.queryByText(DELETE_TITLE)).toBeNull();
    expect(screen.queryByText(DELETE_TEXT)).toBeNull();
    noSpanish();
  });

  it('CA-RF44-F32 CA-RF44-F41 mientras se cargan las categorías la hoja dice "Loading category"', async () => {
    const late = pending<typeof CATEGORIES>();
    api.categories.mockImplementation(() => late.promise);
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Paycheck, / }));
    await screen.findByText('Recurring income', { exact: true });

    expect(theSheet().getByText('Loading category')).toBeOnTheScreen();
    noSpanish();
    await act(async () => late.resolvePromise(CATEGORIES));
  });

  it('CA-RF44-F32 CA-RF44-F41 si la lista de categorías falla la hoja dice "Current category"', async () => {
    api.categories.mockRejectedValue(new NetworkError());
    await showList();
    await fireEvent.press(screen.getByRole('button', { name: /^Paycheck, / }));
    await screen.findByText('Recurring income', { exact: true });

    expect(await theSheet().findByText('Current category')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF44-F41 los avisos del interruptor y de la generación previa', async () => {
    await showList();
    api.generate.mockRejectedValueOnce(new NetworkError());

    await flip(() => listSwitch('Paycheck'));

    expect(await screen.findByText(NETWORK_EN)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    noSpanish();
    await waitFor(() => expect(modals()).toBe(0));
  });

  it('CA-RF44-F41 el aviso de reactivar un ingreso cuyo día es hoy', async () => {
    api.list.mockResolvedValue([PAYCHECK, LOCAL_RENT, { ...LESSONS, dayOfMonth: 18 }]);
    await showList();

    await flip(() => listSwitch('Lessons'));

    expect(await screen.findByText("Today is this income's day")).toBeOnTheScreen();
    noSpanish();
  });
});
