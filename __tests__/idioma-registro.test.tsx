import NewTransaction from '@/app/new-transaction';
import { createCategory, listCategories, type Category } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { createTransaction, type Transaction } from '@/lib/api/transactions';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  GENERAL_EXPENSES,
  GENERAL_INCOME,
  NETWORK_EN,
  SPANISH_MARKS,
  userCategory,
  useSeptemberClock,
} from './helpers/english';
import { button, pending, textsInOrder, theSheet, UUID } from './helpers/cards';
import { unknown, withCode } from './helpers/errors';
import { expectAmount } from './helpers/amount';

// Registro de ingreso y egreso en inglés (criteria/08-idiomas.md). Hoy es el jueves 17 de septiembre de 2026; el
// backend se simula en el borde de los adaptadores.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

let mockType = 'EXPENSE';
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ type: mockType }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const categoriesMock = jest.mocked(listCategories);
const createCategoryMock = jest.mocked(createCategory);
const saveMock = jest.mocked(createTransaction);

const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');

function serve(items: Category[] = [...GENERAL_EXPENSES, ...GENERAL_INCOME]) {
  categoriesMock.mockImplementation(async (type) => items.filter((c) => c.type === type));
}

beforeEach(() => {
  useSeptemberClock();
  mockType = 'EXPENSE';
  categoriesMock.mockReset();
  createCategoryMock.mockReset();
  saveMock.mockReset().mockResolvedValue({} as Transaction);
  serve();
});

afterEach(() => {
  jest.useRealTimers();
});

// --- Recorridos ---

const open = (type: 'INCOME' | 'EXPENSE' = 'EXPENSE') => {
  mockType = type;
  return render(<NewTransaction />);
};

/** Escribe el valor y pasa a la pregunta del tipo (criteria/23, CA-RF05-R21). */
async function toCategory(type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  await open(type);
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');
  await fireEvent.press(button('Next'));
  await screen.findByText(`What kind of ${type === 'EXPENSE' ? 'expense' : 'income'} is it?`);
}

async function toMethod(category = 'Food', type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  await toCategory(type);
  await fireEvent.press(await screen.findByLabelText(category));
}

async function toDate(
  category = 'Food',
  method = 'Debit card',
  type: 'INCOME' | 'EXPENSE' = 'EXPENSE',
) {
  await toMethod(category, type);
  await fireEvent.press(screen.getByLabelText(method));
  await screen.findByText('When was it?');
}

async function fromDateToSummary() {
  await fireEvent.press(button('Today'));
  await screen.findByText('Want to add a note?');
}

async function toSummary(
  category = 'Food',
  method = 'Debit card',
  type: 'INCOME' | 'EXPENSE' = 'EXPENSE',
) {
  await toDate(category, method, type);
  await fromDateToSummary();
}

describe('Encabezado y monto', () => {
  it.each([
    ['EXPENSE' as const, 'New expense', 'How much did you spend?'],
    ['INCOME' as const, 'New income', 'How much did you receive?'],
  ])('CA-RF47-27 el primer paso de %s está en inglés', async (type, title, question) => {
    await open(type);

    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText('1 of 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Step 1 of 5')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
    expect(screen.getByText(question)).toBeOnTheScreen();
    expect(screen.getByText('Colombian pesos (COP)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next' })).toBeOnTheScreen();
    expect(flat()).not.toMatch(SPANISH_MARKS);
  });

  it('CA-RF47-09 el campo de monto acepta y muestra lo mismo que en español', async () => {
    await open();
    const field = screen.getByLabelText('Amount in pesos');

    await fireEvent.changeText(field, '$ 1.200.000,00');

    expectAmount(screen.getByLabelText('Amount in pesos'), '$ 1.200.000,00');
  });

  it('CA-RF06-195 en inglés «150075» se ve «$ 1.500,75», se anuncia «Amount in pesos» y se envía 1500.75', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '150075');

    expectAmount(screen.getByLabelText('Amount in pesos'), '$ 1.500,75');

    await fireEvent.press(button('Next'));
    await fireEvent.press(await screen.findByLabelText('Food'));
    await fireEvent.press(screen.getByLabelText('Debit card'));
    await screen.findByText('When was it?');
    await fromDateToSummary();
    await fireEvent.press(button('Save'));

    expect(saveMock.mock.calls[0][0].amount).toBe(1500.75);
  });
});

describe('Categoría', () => {
  it('CA-RF47-28 mientras cargan, la pregunta, el indicador y "Back" están en inglés', async () => {
    categoriesMock.mockReturnValue(pending<Category[]>().promise);

    await toCategory();

    expect(screen.getByLabelText('Loading categories')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it.each([
    [
      'CA-RF47-28',
      'un fallo del backend',
      new Error('boom'),
      "We couldn't load your categories. Please try again in a few minutes.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])(
    '%s ante %s al cargar avisa en inglés y "Try again" las vuelve a pedir',
    async (_id, _case, failure, notice) => {
      categoriesMock.mockRejectedValueOnce(failure);
      await toCategory();

      expect(await screen.findByRole('alert')).toHaveTextContent(notice);
      await fireEvent.press(button('Try again'));

      expect(await screen.findByLabelText('Food')).toBeOnTheScreen();
    },
  );

  it('CA-RF47-28 el buscador, la marca "Personal", "+ Add category" y "Back" están en inglés', async () => {
    serve([FOOD, userCategory('Pets')]);
    await toCategory();

    expect(await screen.findByLabelText('Search category')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Search category')).toBeOnTheScreen();
    expect(screen.getByText('Personal')).toBeOnTheScreen();
    expect(screen.getByText('+ Add category')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add category' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it.each([
    ['EXPENSE' as const, ['Food', 'Transport', 'Home', 'Health', 'Other expenses']],
    ['INCOME' as const, ['Salary', 'Other income']],
  ])(
    'CA-RF47-10 las categorías generales de %s se ven en inglés y en el orden del backend',
    async (type, names) => {
      await toCategory(type);
      await screen.findByLabelText(names[0]);

      expect(textsInOrder().filter((t) => names.includes(t))).toEqual(names);
      expect(flat()).not.toMatch(/Alimentación|Transporte|Hogar|Salud|Otros|Salario/);
    },
  );

  it('CA-RF47-11 las categorías propias se muestran como se escribieron', async () => {
    serve([userCategory('Alimentación'), userCategory('Mascotas')]);
    await toCategory();

    expect(await screen.findByLabelText('Alimentación')).toBeOnTheScreen();
    expect(screen.getByLabelText('Mascotas')).toBeOnTheScreen();
    expect(screen.queryByText('Food')).toBeNull();
  });

  it('CA-RF47-12 una clave que la app no conoce muestra el nombre del backend', async () => {
    serve([{ ...FOOD, id: 'c-new', name: 'Impuestos', systemKey: 'TAXES' as never }]);
    await toCategory();

    expect(await screen.findByLabelText('Impuestos')).toBeOnTheScreen();
  });

  it('CA-RF47-13 la búsqueda usa el nombre que se ve', async () => {
    await toCategory();
    await screen.findByLabelText('Food');
    const search = screen.getByLabelText('Search category');

    await fireEvent.changeText(search, 'foo');
    expect(screen.getByLabelText('Food')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Transport')).toBeNull();

    await fireEvent.changeText(search, 'alimen');
    expect(screen.queryByLabelText('Food')).toBeNull();
    expect(screen.getByText("We couldn't find categories with that name.")).toBeOnTheScreen();
  });
});

describe('Categoría nueva desde el selector', () => {
  async function openSheet(type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
    await toCategory(type);
    await fireEvent.press(await screen.findByRole('button', { name: 'Add category' }));
    await screen.findByText('New category');
  }
  const name = () => screen.getByLabelText('Name');
  const save = () => theSheet().getByRole('button', { name: 'Save' });

  it.each([
    ['EXPENSE' as const, 'Expense'],
    ['INCOME' as const, 'Income'],
  ])('CA-RF47-29 la hoja de una categoría de %s está en inglés', async (type, label) => {
    await openSheet(type);

    expect(theSheet().getByText('Type')).toBeOnTheScreen();
    expect(theSheet().getByText(label)).toBeOnTheScreen();
    expect(theSheet().getByText('Name')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('E.g. Pets')).toBeOnTheScreen();
    expect(save()).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it.each([
    ['sin nombre', '  ', 'Enter a name for the category.'],
    ['con más de 40 letras', 'x'.repeat(41), 'The name can have up to 40 characters.'],
  ])('CA-RF47-29 al guardar %s avisa en inglés', async (_case, text, notice) => {
    await openSheet();
    await fireEvent.changeText(name(), text);

    await fireEvent.press(save());

    expect(screen.getByRole('alert')).toHaveTextContent(notice);
    expect(createCategoryMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      'CA-RF47-22',
      'un nombre repetido',
      withCode(409, 'CATEGORY_ALREADY_EXISTS'),
      'A category with that name already exists. Try another one.',
    ],
    [
      'CA-RF47-22',
      'un guardado todavía en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your category is still being saved. Wait a few seconds and try again.',
    ],
    [
      'CA-RF47-20',
      'un caso sin texto propio',
      unknown(),
      "We couldn't save the category. Check the name and try again.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s la hoja avisa en inglés y conserva lo escrito', async (_id, _c, failure, text) => {
    createCategoryMock.mockRejectedValue(failure);
    await openSheet();
    await fireEvent.changeText(name(), 'Mascotas');

    await fireEvent.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(text, { exact: true });
    expect(name().props.value).toBe('Mascotas');
    expect(save()).toBeEnabled();
  });

  it('CA-RF47-29 la categoría creada se envía y se muestra con el nombre escrito', async () => {
    createCategoryMock.mockResolvedValue(userCategory('Mascotas'));
    await openSheet();
    await fireEvent.changeText(name(), 'Mascotas');

    await fireEvent.press(save());

    await screen.findByText('How did you pay?');
    expect(createCategoryMock).toHaveBeenCalledWith(
      { name: 'Mascotas', type: 'EXPENSE', icon: 'TAG' },
      expect.stringMatching(UUID),
    );
    await fireEvent.press(screen.getByLabelText('Cash'));
    await screen.findByText('When was it?');
    await fromDateToSummary();
    expect(flat()).toContain('Category Mascotas');
  });
});

describe('Método de pago', () => {
  it('CA-RF47-30 un egreso pregunta cómo pagaste con los cuatro métodos en inglés', async () => {
    await toMethod();

    expect(screen.getByText('How did you pay?')).toBeOnTheScreen();
    for (const name of ['Cash', 'Debit card', 'Credit card', 'Bank transfer']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
      expect(screen.getByText(name)).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('CA-RF47-30 un ingreso pregunta cómo lo recibiste, sin tarjeta de crédito', async () => {
    await toMethod('Salary', 'INCOME');

    expect(screen.getByText('How did you receive it?')).toBeOnTheScreen();
    for (const name of ['Cash', 'Debit card', 'Bank transfer']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByText('Credit card')).toBeNull();
  });
});

describe('Fecha', () => {
  it('CA-RF47-34 el paso de fecha ofrece "Today", "Yesterday" y "Another date"', async () => {
    await toDate();

    for (const name of ['Today', 'Yesterday', 'Another date', 'Back']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    await fireEvent.press(button('Another date'));
    expect(button('Next')).toBeOnTheScreen();
  });

  it('CA-RF47-14 la fecha elegida se lee completa en inglés', async () => {
    await toDate();

    expect(screen.getByText('Thursday, September 17, 2026')).toBeOnTheScreen();
    // "Yesterday" avanza solo: la fecha completa se lee al volver al paso
    await fireEvent.press(button('Yesterday'));
    await fireEvent.press(button('Back'));
    expect(screen.getByText('Wednesday, September 16, 2026')).toBeOnTheScreen();
  });

  it('CA-RF47-14 los días del calendario se anuncian con la fecha completa en inglés', async () => {
    await toDate();
    await fireEvent.press(button('Another date'));

    expect(screen.getByRole('button', { name: 'Monday, September 14, 2026' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tuesday, September 1, 2026' })).toBeOnTheScreen();
  });

  it('CA-RF47-15 el calendario tiene el mes, los días de la semana desde el lunes y las flechas en inglés', async () => {
    await toDate();
    await fireEvent.press(button('Another date'));

    expect(flat()).toContain('September 2026');
    expect(flat()).toContain('Mo Tu We Th Fr Sa Su');
    await fireEvent.press(button('Previous month'));
    expect(flat()).toContain('August 2026');
    await fireEvent.press(button('Next month'));
    await fireEvent.press(button('Next month'));
    expect(flat()).toContain('October 2026');
  });
});

describe('Nota y resumen', () => {
  it('CA-RF47-34 la nota opcional, las filas del resumen y sus valores están en inglés', async () => {
    await toSummary();

    expect(screen.getByText('Optional')).toBeOnTheScreen();
    expect(screen.getByLabelText('Note')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('E.g. lunch with the team')).toBeOnTheScreen();
    expect(screen.getByText('Summary')).toBeOnTheScreen();
    expect(flat()).toContain('Amount $ 45.000');
    expect(flat()).toContain('Category Food');
    expect(flat()).toContain('Method Debit card');
    expect(flat()).toContain('Date Today');
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(flat()).not.toMatch(SPANISH_MARKS);
  });

  it.each([
    ['ayer', 'Yesterday', 'Date Yesterday'],
    ['otro día', 'Monday, September 14, 2026', 'Date September 14, 2026'],
  ])('CA-RF47-16 con la fecha de %s el resumen la dice en inglés', async (_case, option, row) => {
    await toDate();
    if (option !== 'Yesterday') await fireEvent.press(button('Another date'));
    await fireEvent.press(button(option));

    // "Yesterday" avanza solo; el calendario se confirma con "Next"
    if (option !== 'Yesterday') await fireEvent.press(button('Next'));
    await screen.findByText('Want to add a note?');

    expect(flat()).toContain(row);
  });
});

describe('Guardar', () => {
  it.each([
    ['EXPENSE' as const, 'Food', 'We recorded your $ 45.000 expense in Food.'],
    ['INCOME' as const, 'Salary', 'We recorded your $ 45.000 income in Salary.'],
  ])('CA-RF47-35 al guardar %s confirma en inglés', async (type, category, sentence) => {
    await toSummary(category, 'Cash', type);

    await fireEvent.press(button('Save'));

    expect(await screen.findByText('All set!')).toBeOnTheScreen();
    expect(screen.getByText(sentence)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  });

  it('CA-RF47-36 con el doble toque envía una sola solicitud, con el mismo cuerpo que en español', async () => {
    const response = pending<Transaction>();
    saveMock.mockReturnValue(response.promise);
    await toSummary();
    await fireEvent.changeText(screen.getByLabelText('Note'), 'almuerzo con Peña');
    const save = button('Save');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise({} as Transaction));

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(
      {
        type: 'EXPENSE',
        paymentMethod: 'DEBIT',
        categoryId: 'c-food',
        amount: 45000,
        date: '2026-09-17',
        description: 'almuerzo con Peña',
      },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF47-36 sin nota el ingreso se envía sin descripción', async () => {
    await toSummary('Salary', 'Bank transfer', 'INCOME');

    await fireEvent.press(button('Save'));

    await screen.findByText('All set!');
    expect(saveMock.mock.calls[0][0]).toEqual({
      type: 'INCOME',
      paymentMethod: 'TRANSFER',
      categoryId: 'c-salary',
      amount: 45000,
      date: '2026-09-17',
    });
  });

  it.each([
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
    [
      'CA-RF47-20',
      'un caso sin texto propio (no se ve lo del backend)',
      unknown(),
      "We couldn't save your transaction. Check the details and try again.",
    ],
    [
      'CA-RF47-22',
      'un guardado todavía en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your transaction is still being saved. Wait a few seconds and try again.',
    ],
    [
      'CA-RF47-22',
      'una categoría que ya no existe',
      withCode(404, 'CATEGORY_NOT_FOUND'),
      'This category no longer exists. Go back and choose another one.',
    ],
  ])('%s ante %s avisa en inglés, conserva lo escrito y deja reintentar', async (...row) => {
    const [, , failure, notice] = row;
    saveMock.mockRejectedValueOnce(failure);
    await toSummary();
    await fireEvent.changeText(screen.getByLabelText('Note'), 'almuerzo');

    await fireEvent.press(button('Save'));

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
    expect(screen.getByLabelText('Note').props.value).toBe('almuerzo');
    await fireEvent.press(button('Save'));
    expect(await screen.findByText('All set!')).toBeOnTheScreen();
  });
});
