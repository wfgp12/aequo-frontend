import Reports from '@/app/reports';
import Transactions from '@/app/transactions';
import type { Category } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import {
  listTransactions,
  type ListedTransaction,
  type TransactionPage,
} from '@/lib/api/transactions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  FOOD,
  NETWORK_EN,
  SPANISH_MARKS,
  TRANSPORT,
  userCategory,
  useSeptemberClock,
} from './helpers/english';
import { button, pending, textsInOrder } from './helpers/cards';
import { expectInWindow } from './helpers/feedback';

// Lista de movimientos y filtros de fecha en inglés (criteria/08-idiomas.md). Hoy es el jueves 17 de septiembre de
// 2026; el backend se simula en el borde de los adaptadores.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
}));
// CAMBIA con #134 (criteria/11-deuda-inicio-reportes.md): Reportes trae la tarjeta «Deuda total» (usa `useFocusEffect`
// y `GET /debt-summary`); aquí solo se simula para que la pantalla no falle. Su comportamiento está en reports-debt.test.tsx.
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: () => new Promise(() => {}) }));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));
// De Reportes solo se miran los filtros: sus tarjetas se quedan cargando
jest.mock('@/lib/api/reports', () => {
  const loading = () => new Promise(() => {});
  return {
    getPeriodReport: loading,
    getCategoryReport: loading,
    getTrendReport: loading,
    getComparisonReport: loading,
  };
});

const listMock = jest.mocked(listTransactions);

function transaction(partial: Partial<ListedTransaction> = {}): ListedTransaction {
  const category: Category = (partial.category as Category | undefined) ?? FOOD;
  return {
    id: 't1',
    type: 'EXPENSE',
    amount: 45000,
    date: '2026-09-17',
    categoryId: category.id,
    category,
    paymentMethod: 'DEBIT',
    description: '',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  };
}

const page = (items: ListedTransaction[], nextCursor: string | null = null): TransactionPage => ({
  items,
  nextCursor,
});
const serve = (...items: ListedTransaction[]) => listMock.mockResolvedValue(page(items));
const flat = () => textsInOrder().join(' | ');

beforeEach(() => {
  useSeptemberClock();
  listMock.mockReset();
  serve(transaction());
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Estados de la lista', () => {
  // Movimientos ya no trae flecha de volver (criteria/03-navegacion.md, CA-RNF05-40: la barra de navegación la
  // reemplaza), así que aquí solo se prueban el título y el indicador; «Back» en inglés se prueba en las pantallas que
  // conservan la flecha (idioma-perfil, idioma-tarjetas, idioma-ahorro...).
  it('CA-RF47-38 mientras carga, el título y el indicador están en inglés', async () => {
    listMock.mockReturnValue(pending<TransactionPage>().promise);

    await render(<Transactions />);

    expect(screen.getByText('Transactions')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your transactions')).toBeOnTheScreen();
  });

  it('CA-RF47-38 la lista vacía lo dice en inglés', async () => {
    serve();

    await render(<Transactions />);

    expect(await screen.findByText('No transactions in this period.')).toBeOnTheScreen();
  });

  it.each([
    [
      'CA-RF47-38',
      'un fallo del backend',
      new Error('boom'),
      "We couldn't load your transactions. Please try again in a few minutes.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al cargar avisa en inglés y deja reintentar', async (_id, _c, failure, text) => {
    listMock.mockRejectedValueOnce(failure);
    await render(<Transactions />);

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    await fireEvent.press(button('Try again'));

    expect(await screen.findByText('Food')).toBeOnTheScreen();
  });

  it('CA-RF47-38 mientras carga más lo dice en inglés', async () => {
    listMock
      .mockResolvedValueOnce(page([transaction()], 'cursor-2'))
      .mockReturnValue(pending<TransactionPage>().promise);
    await render(<Transactions />);
    await screen.findByText('Food');

    await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

    expect(screen.getByText('Loading more…')).toBeOnTheScreen();
  });

  it.each([
    [
      'CA-RF47-38',
      'un fallo del backend',
      new Error('boom'),
      "We couldn't load more transactions. Please try again in a few minutes.",
    ],
    ['CA-RF47-19', 'una falla de conexión', new NetworkError(), NETWORK_EN],
  ])('%s ante %s al cargar más avisa en inglés y conserva la lista', async (...row) => {
    const [, , failure, text] = row;
    listMock.mockResolvedValueOnce(page([transaction()], 'cursor-2')).mockRejectedValue(failure);
    await render(<Transactions />);
    await screen.findByText('Food');

    await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    expect(screen.getByText('Food')).toBeOnTheScreen();
  });
});

describe('Fechas de la lista y de los filtros', () => {
  it('CA-RF47-17 los encabezados de hoy, ayer y un día anterior están en inglés', async () => {
    serve(
      transaction({ id: 'a' }),
      transaction({ id: 'b', date: '2026-09-16' }),
      transaction({ id: 'c', date: '2026-09-14' }),
    );

    await render(<Transactions />);

    expect(await screen.findByText('TODAY · THURSDAY, SEP 17')).toBeOnTheScreen();
    expect(screen.getByText('YESTERDAY · WEDNESDAY, SEP 16')).toBeOnTheScreen();
    expect(screen.getByText('MONDAY, SEP 14')).toBeOnTheScreen();
  });

  it('CA-RF47-18 un filtro vacío dice "Any date" y el elegido se lee "Sep 17, 2026"', async () => {
    await render(<Transactions />);

    expect(screen.getByRole('button', { name: 'From: no date' })).toBeOnTheScreen();
    expect(screen.getByText('Any date')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'To: Sep 17, 2026' })).toBeOnTheScreen();
    expect(screen.getByText('Sep 17, 2026')).toBeOnTheScreen();
  });

  it('CA-RF47-39 las etiquetas son "From" y "To" y se usan con el calendario y "Clear this date"', async () => {
    await render(<Transactions />);
    await screen.findByText('Food');
    expect(screen.getByText('From')).toBeOnTheScreen();
    expect(screen.getByText('To')).toBeOnTheScreen();

    await fireEvent.press(button('From: no date'));
    await fireEvent.press(button('Tuesday, September 1, 2026'));

    expect(screen.getByRole('button', { name: 'From: Sep 1, 2026' })).toBeOnTheScreen();
    expect(listMock).toHaveBeenLastCalledWith({ from: '2026-09-01', to: '2026-09-17' });

    await fireEvent.press(button('From: Sep 1, 2026'));
    await fireEvent.press(screen.getByText('Clear this date'));

    expect(screen.getByRole('button', { name: 'From: no date' })).toBeOnTheScreen();
  });

  it('CA-RF47-39 en Reportes, en modo rango, los mismos filtros están en inglés', async () => {
    await render(<Reports />);
    // La segunda pestaña es el rango: el resto de Reportes se traduce en la segunda entrega
    await fireEvent.press(screen.getAllByRole('tab')[1]);

    expect(screen.getByText('From')).toBeOnTheScreen();
    expect(screen.getByText('To')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'To: Sep 17, 2026' })).toBeOnTheScreen();
    await fireEvent.press(button('From: Sep 1, 2026'));
    expect(screen.getByText('Clear this date')).toBeOnTheScreen();
  });
});

describe('Filas de la lista', () => {
  it('CA-RF47-10 las categorías generales se ven en inglés en el título y el subtítulo', async () => {
    serve(
      transaction({ id: 'a', description: 'Almuerzo' }),
      transaction({ id: 'b', category: TRANSPORT, paymentMethod: 'CASH' }),
    );

    await render(<Transactions />);

    expect(await screen.findByText('Food · Debit card')).toBeOnTheScreen();
    expect(screen.getByText('Transport')).toBeOnTheScreen();
    expect(screen.getByText('Cash', { exact: true })).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Alimentación|Transporte/);
  });

  it('CA-RF47-09 los montos se ven igual y las notas y categorías propias, tal cual', async () => {
    serve(
      transaction({ id: 'a', description: 'Pañales', category: userCategory('Bebé') }),
      transaction({
        id: 'b',
        type: 'INCOME',
        amount: 3400000,
        description: 'Quincena',
        category: userCategory('Salario', 'INCOME'),
        paymentMethod: 'TRANSFER',
      }),
    );

    await render(<Transactions />);

    expect(await screen.findByText('Pañales')).toBeOnTheScreen();
    expect(screen.getByText('Bebé · Debit card')).toBeOnTheScreen();
    expect(screen.getByText('Salario · Bank transfer')).toBeOnTheScreen();
    expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
    expect(screen.getByText('+ $ 3.400.000')).toBeOnTheScreen();
  });

  it('CA-RF47-40 los rótulos de dinero recibido, pagos, abonos y sin categoría están en inglés', async () => {
    serve(
      transaction({
        id: 'a',
        type: 'INCOME',
        flowType: 'BORROWED_MONEY',
        category: null,
        paymentMethod: 'TRANSFER',
        description: 'De mi hermano',
      }),
      transaction({ id: 'b', flowType: 'CARD_PAYMENT', category: null, paymentMethod: 'CASH' }),
      transaction({ id: 'c', flowType: 'DEBT_PAYMENT', category: null, description: 'Cuota' }),
      transaction({ id: 'd', category: null, paymentMethod: 'CREDIT_CARD' }),
    );

    await render(<Transactions />);

    expect(await screen.findByText('Money received · Bank transfer')).toBeOnTheScreen();
    expect(screen.getByText('Card payment')).toBeOnTheScreen();
    expect(screen.getByText('Card payment · Cash')).toBeOnTheScreen();
    expect(screen.getByText('Debt payment · Debit card')).toBeOnTheScreen();
    expect(screen.getByText('No category')).toBeOnTheScreen();
    expect(screen.getByText('Credit card', { exact: true })).toBeOnTheScreen();
    expect(flat()).not.toMatch(SPANISH_MARKS);
  });

  it.each([
    ['Avance en efectivo', 'BORROWED_MONEY' as const, 'Cash advance'],
    ['Pago de tarjeta', 'CARD_PAYMENT' as const, 'Card payment'],
    ['Préstamo recibido', 'BORROWED_MONEY' as const, 'Loan received'],
    ['Abono a deuda', 'DEBT_PAYMENT' as const, 'Debt payment'],
  ])(
    'CA-RF47-41 la descripción "%s" que pone el backend (%s) se titula "%s"',
    async (description, flowType, title) => {
      serve(transaction({ flowType, description, category: null }));

      await render(<Transactions />);

      expect(await screen.findByText(title, { exact: true })).toBeOnTheScreen();
      expect(screen.queryByText(description)).toBeNull();
    },
  );

  it('CA-RF47-41 cualquier otra descripción, o la misma en un movimiento normal, se muestra tal cual', async () => {
    serve(
      transaction({ id: 'a', description: 'Pago de tarjeta' }),
      transaction({
        id: 'b',
        flowType: 'DEBT_PAYMENT',
        category: null,
        description: 'Abono a deuda de enero',
      }),
    );

    await render(<Transactions />);

    // Se espera a que la fila esté en inglés antes de mirar los títulos
    expect(await screen.findByText('Food · Debit card')).toBeOnTheScreen();
    expect(screen.getByText('Pago de tarjeta', { exact: true })).toBeOnTheScreen();
    expect(screen.getByText('Abono a deuda de enero')).toBeOnTheScreen();
  });
});
