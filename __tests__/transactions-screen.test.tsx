import Transactions from '@/app/transactions';
import { NetworkError } from '@/lib/api/client';
import {
  listTransactions,
  type TransactionPage,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { yesterday, longDate, today } from '@/lib/utils/dates';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));

const listMock = jest.mocked(listTransactions);

function transaction(partial: Partial<ListedTransaction> = {}): ListedTransaction {
  return {
    id: 't1',
    type: 'EXPENSE',
    amount: 45000,
    date: today(),
    categoryId: 'c1',
    category: {
      id: 'c1',
      name: 'Alimentación',
      type: 'EXPENSE',
      isDefault: true,
      systemKey: 'FOOD',
      icon: 'TAG' as const,
    },
    paymentMethod: 'DEBIT',
    description: 'Almuerzo',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  };
}

const firstPage: TransactionPage = {
  items: [
    transaction({ id: 'a' }),
    transaction({
      id: 'b',
      description: '',
      amount: 12000,
      paymentMethod: 'CASH',
      category: {
        id: 'c2',
        name: 'Transporte',
        type: 'EXPENSE',
        isDefault: true,
        systemKey: 'TRANSPORT',
        icon: 'TAG' as const,
      },
    }),
    transaction({
      id: 'c',
      date: yesterday(),
      type: 'INCOME',
      amount: 3400000,
      description: 'Salario',
      paymentMethod: 'TRANSFER',
      category: {
        id: 'c9',
        name: 'Otros ingresos',
        type: 'INCOME',
        isDefault: true,
        systemKey: 'OTHER_INCOME',
        icon: 'TAG' as const,
      },
    }),
    transaction({
      id: 'd',
      date: '2020-03-02',
      amount: 38000,
      description: 'Farmacia',
      paymentMethod: 'CASH',
    }),
  ],
  nextCursor: null,
};

// Una respuesta que el test resuelve cuando quiere, para simular al backend tardando
function pending() {
  let resolvePromise!: (page: TransactionPage) => void;
  const promise = new Promise<TransactionPage>((r) => (resolvePromise = r));
  return { promise, resolvePromise };
}

const firstOfMonth = `${today().slice(0, 8)}01`;

async function selectFromTheFirstOfMonth() {
  await fireEvent.press(screen.getByLabelText('Desde: sin fecha'));
  await fireEvent.press(screen.getByLabelText(longDate(firstOfMonth)));
}

describe('Movimientos', () => {
  beforeEach(() => {
    listMock.mockReset().mockResolvedValue(firstPage);
  });

  describe('lo que muestra cada movimiento', () => {
    it('CA-RF06-01 muestra título, "Categoría · Método" y el monto con su signo', async () => {
      await render(<Transactions />);

      expect(await screen.findByText('Almuerzo')).toBeOnTheScreen();
      expect(screen.getByText('Alimentación · Tarjeta débito')).toBeOnTheScreen();
      expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
      expect(screen.getByText('Salario')).toBeOnTheScreen();
      expect(screen.getByText('+ $ 3.400.000')).toBeOnTheScreen();
    });

    it('CA-RF06-02 sin nota el título es la categoría y debajo solo va el método', async () => {
      await render(<Transactions />);

      expect(await screen.findByText('Transporte')).toBeOnTheScreen();
      expect(screen.getByText('Efectivo', { exact: true })).toBeOnTheScreen();
      expect(screen.queryByText('Transporte · Efectivo')).toBeNull();
    });

    it('CA-RF06-03 cada método de pago se lee con su nombre cotidiano', async () => {
      listMock.mockResolvedValue({
        items: [
          transaction({ id: 'm1', paymentMethod: 'CASH' }),
          transaction({ id: 'm2', paymentMethod: 'DEBIT' }),
          transaction({ id: 'm3', paymentMethod: 'TRANSFER' }),
          transaction({ id: 'm4', paymentMethod: 'CREDIT_CARD' }),
        ],
        nextCursor: null,
      });
      await render(<Transactions />);

      expect(await screen.findByText('Alimentación · Efectivo')).toBeOnTheScreen();
      expect(screen.getByText('Alimentación · Tarjeta débito')).toBeOnTheScreen();
      expect(screen.getByText('Alimentación · Transferencia')).toBeOnTheScreen();
      expect(screen.getByText('Alimentación · Tarjeta crédito')).toBeOnTheScreen();
    });

    it('CA-RF06-04 el monto se muestra redondeado al peso', async () => {
      listMock.mockResolvedValue({
        items: [transaction({ amount: 45000.6 })],
        nextCursor: null,
      });
      await render(<Transactions />);

      expect(await screen.findByText('− $ 45.001')).toBeOnTheScreen();
    });

    it('CA-RF06-06 un movimiento sin nota ni categoría se titula "Sin categoría"', async () => {
      listMock.mockResolvedValue({
        items: [transaction({ description: '', category: null, paymentMethod: 'CASH' })],
        nextCursor: null,
      });
      await render(<Transactions />);

      expect(await screen.findByText('Sin categoría')).toBeOnTheScreen();
      expect(screen.getByText('Efectivo', { exact: true })).toBeOnTheScreen();
    });
  });

  describe('agrupación por día', () => {
    it('CA-RF06-05 pone un encabezado por día: hoy, ayer y los anteriores', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      expect(screen.getAllByText(/^HOY · /)).toHaveLength(1);
      expect(screen.getAllByText(/^AYER · /)).toHaveLength(1);
      expect(screen.getByText('LUNES 2 MAR')).toBeOnTheScreen();
    });

    it('CA-RF06-05 los movimientos del mismo día comparten encabezado y siguen el orden recibido', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      const texts = screen.getAllByText(
        /^(HOY · |AYER · |LUNES 2 MAR|Almuerzo$|Transporte$|Salario$|Farmacia$)/,
      );
      expect(texts.map((t) => t.props.children)).toEqual([
        expect.stringMatching(/^HOY · /),
        'Almuerzo',
        'Transporte',
        expect.stringMatching(/^AYER · /),
        'Salario',
        'LUNES 2 MAR',
        'Farmacia',
      ]);
    });
  });

  describe('carga de la lista', () => {
    it('CA-RF06-07 al abrir hace una sola consulta con "Hasta" en hoy, sin "Desde" ni límite', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      expect(listMock).toHaveBeenCalledTimes(1);
      const filters = listMock.mock.calls[0][0];
      expect(filters).toEqual({ to: today() });
      expect(filters).not.toHaveProperty('limit');
      expect(filters).not.toHaveProperty('cursor');
    });

    it('CA-RF06-08 mientras el backend responde muestra un indicador y ni lista vacía ni error', async () => {
      listMock.mockReturnValue(pending().promise);
      await render(<Transactions />);

      expect(screen.getByLabelText('Cargando tus movimientos')).toBeOnTheScreen();
      expect(screen.queryByText('No hay movimientos en este periodo.')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('CA-RF06-08 al terminar de cargar el indicador desaparece', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      expect(screen.queryByLabelText('Cargando tus movimientos')).toBeNull();
    });

    it('CA-RF06-09 sin movimientos avisa con un texto sencillo y no muestra la lista', async () => {
      listMock.mockResolvedValue({ items: [], nextCursor: null });
      await render(<Transactions />);

      expect(await screen.findByText('No hay movimientos en este periodo.')).toBeOnTheScreen();
      expect(screen.queryByTestId('transaction-list')).toBeNull();
    });

    it('CA-RF06-10 si falla por conexión avisa y "Reintentar" vuelve a consultar', async () => {
      listMock.mockRejectedValueOnce(new NetworkError());
      await render(<Transactions />);

      expect(
        await screen.findByText(
          'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
        ),
      ).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Reintentar'));

      expect(await screen.findByText('Almuerzo')).toBeOnTheScreen();
      expect(listMock).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('CA-RF06-10 ante cualquier otro fallo muestra el mensaje general, sin jerga técnica', async () => {
      listMock.mockRejectedValue(new Error('boom'));
      await render(<Transactions />);

      expect(
        await screen.findByText(
          'No pudimos cargar tus movimientos. Inténtalo de nuevo en unos minutos.',
        ),
      ).toBeOnTheScreen();
      expect(screen.queryByText(/boom/)).toBeNull();
      expect(screen.getByText('Reintentar')).toBeOnTheScreen();
    });
  });

  describe('carga progresiva', () => {
    const pageWithCursor: TransactionPage = {
      items: firstPage.items.slice(0, 2),
      nextCursor: 'cursor-1',
    };

    it('CA-RF06-11 al llegar al final pide la página siguiente con el cursor y la agrega al final', async () => {
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockResolvedValueOnce({
        items: [transaction({ id: 'e', description: 'Mercado', amount: 230000 })],
        nextCursor: null,
      });
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(await screen.findByText('Mercado')).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
      expect(listMock).toHaveBeenLastCalledWith({ to: today(), cursor: 'cursor-1' });
    });

    it('CA-RF06-11 mientras llega la página siguiente muestra "Cargando más…"', async () => {
      const next = pending();
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockReturnValueOnce(next.promise);
      await render(<Transactions />);
      await screen.findByText('Almuerzo');
      expect(screen.queryByText('Cargando más…')).toBeNull();

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(await screen.findByText('Cargando más…')).toBeOnTheScreen();
      await act(async () => next.resolvePromise({ items: [], nextCursor: null }));
      await waitFor(() => expect(screen.queryByText('Cargando más…')).toBeNull());
    });

    it('CA-RF06-12 cuando ya no hay más páginas no vuelve a pedir', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(listMock).toHaveBeenCalledTimes(1);
    });

    it('CA-RF06-12 tras la última página vuelve a quedar sin cursor y no pide más', async () => {
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockResolvedValueOnce({
        items: [transaction({ id: 'e', description: 'Mercado' })],
        nextCursor: null,
      });
      await render(<Transactions />);
      await screen.findByText('Almuerzo');
      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');
      await screen.findByText('Mercado');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(listMock).toHaveBeenCalledTimes(2);
    });

    it('CA-RF06-13 no pide dos veces la misma página mientras una carga sigue en curso', async () => {
      const next = pending();
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockReturnValueOnce(next.promise);
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');
      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(listMock).toHaveBeenCalledTimes(2);
      await act(async () => next.resolvePromise({ items: [], nextCursor: null }));
    });

    it('CA-RF06-14 si falla la página siguiente avisa, conserva lo cargado y permite reintentar', async () => {
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockRejectedValueOnce(new NetworkError());
      listMock.mockResolvedValueOnce({
        items: [transaction({ id: 'e', description: 'Mercado' })],
        nextCursor: null,
      });
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(await screen.findByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
      expect(screen.getByText('Transporte')).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Reintentar'));

      expect(await screen.findByText('Mercado')).toBeOnTheScreen();
      expect(listMock).toHaveBeenLastCalledWith({ to: today(), cursor: 'cursor-1' });
      expect(screen.queryByText(/No hay conexión con el servidor/)).toBeNull();
    });

    it('CA-RF06-14 ante otro fallo de la página siguiente muestra el mensaje general', async () => {
      listMock.mockResolvedValueOnce(pageWithCursor);
      listMock.mockRejectedValueOnce(new Error('boom'));
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      expect(
        await screen.findByText(
          'No pudimos cargar más movimientos. Inténtalo de nuevo en unos minutos.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
    });
  });

  describe('filtros Desde y Hasta', () => {
    it('CA-RF09-01 "Desde" empieza vacío y "Hasta" con una fecha', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      expect(screen.getByLabelText('Desde: sin fecha')).toBeOnTheScreen();
      expect(screen.getByText('dd/mm/aaaa')).toBeOnTheScreen();
      expect(screen.getByLabelText(/^Hasta: /)).toBeOnTheScreen();
      expect(screen.queryByLabelText('Hasta: sin fecha')).toBeNull();
    });

    it('CA-RF09-02 elegir "Desde" cierra el calendario y vuelve a consultar con ese filtro', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await selectFromTheFirstOfMonth();

      await waitFor(() =>
        expect(listMock).toHaveBeenLastCalledWith({ from: firstOfMonth, to: today() }),
      );
      expect(listMock).toHaveBeenCalledTimes(2);
      expect(screen.queryByLabelText('Mes siguiente')).toBeNull();
      expect(screen.queryByLabelText('Desde: sin fecha')).toBeNull();
    });

    it('CA-RF09-03 se puede quitar una fecha y la consulta queda sin ese límite', async () => {
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await fireEvent.press(screen.getByLabelText(/^Hasta: /));
      await fireEvent.press(screen.getByText('Quitar esta fecha'));

      await waitFor(() =>
        expect(listMock).toHaveBeenLastCalledWith({ from: undefined, to: undefined }),
      );
      expect(screen.getByLabelText('Hasta: sin fecha')).toBeOnTheScreen();
    });

    it('CA-RF09-04 al cambiar un filtro desaparece lo anterior mientras carga y luego solo se ve lo nuevo', async () => {
      const newItem = pending();
      listMock.mockResolvedValueOnce(firstPage);
      listMock.mockReturnValueOnce(newItem.promise);
      await render(<Transactions />);
      await screen.findByText('Almuerzo');

      await selectFromTheFirstOfMonth();

      expect(await screen.findByLabelText('Cargando tus movimientos')).toBeOnTheScreen();
      expect(screen.queryByText('Almuerzo')).toBeNull();

      await act(async () =>
        newItem.resolvePromise({
          items: [transaction({ id: 'z', description: 'Solo del filtro' })],
          nextCursor: null,
        }),
      );

      expect(await screen.findByText('Solo del filtro')).toBeOnTheScreen();
      expect(screen.queryByText('Almuerzo')).toBeNull();
    });

    it('CA-RF09-05 la primera página tardía de un filtro anterior no pisa el resultado del vigente', async () => {
      const old = pending();
      listMock.mockReturnValueOnce(old.promise);
      listMock.mockResolvedValueOnce({
        items: [transaction({ id: 'z', description: 'Solo del filtro' })],
        nextCursor: null,
      });
      await render(<Transactions />);

      await selectFromTheFirstOfMonth();
      expect(await screen.findByText('Solo del filtro')).toBeOnTheScreen();

      await act(async () => old.resolvePromise(firstPage));

      expect(screen.getByText('Solo del filtro')).toBeOnTheScreen();
      expect(screen.queryByText('Almuerzo')).toBeNull();
    });

    it('CA-RF09-05 una página siguiente tardía de un filtro anterior no se agrega a la lista vigente', async () => {
      const late = pending();
      listMock.mockResolvedValueOnce({
        items: firstPage.items.slice(0, 2),
        nextCursor: 'cursor-1',
      });
      listMock.mockReturnValueOnce(late.promise);
      listMock.mockResolvedValueOnce({
        items: [transaction({ id: 'z', description: 'Solo del filtro' })],
        nextCursor: null,
      });
      await render(<Transactions />);
      await screen.findByText('Almuerzo');
      await fireEvent(screen.getByTestId('transaction-list'), 'endReached');

      await selectFromTheFirstOfMonth();
      expect(await screen.findByText('Solo del filtro')).toBeOnTheScreen();

      await act(async () =>
        late.resolvePromise({
          items: [transaction({ id: 'e', description: 'Mercado' })],
          nextCursor: null,
        }),
      );

      expect(screen.getByText('Solo del filtro')).toBeOnTheScreen();
      expect(screen.queryByText('Mercado')).toBeNull();
    });
  });
});
