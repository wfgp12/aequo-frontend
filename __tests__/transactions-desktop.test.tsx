import Transactions from '@/app/transactions';
import type { Category } from '@/lib/api/categories';
import { listCategories } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import {
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { expectAmount } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Escritorio de Movimientos: lista + panel de detalle (criteria/03-movimientos-escritorio.md, CA-RNF05-59 a 68, issue
// #108). Se simula el backend en el borde de los adaptadores, como en transactions-edit.test.tsx; el ancho de la
// ventana se cambia con `Dimensions`. Lo que no se prueba: medidas, colores y que título y filtros estén en una fila.
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  updateTransaction: jest.fn(),
  deleteTransaction: jest.fn(),
}));

const listMock = jest.mocked(listTransactions);
const updateMock = jest.mocked(updateTransaction);
const deleteMock = jest.mocked(deleteTransaction);
const categoriesOfBackend = jest.mocked(listCategories);

const MOBILE = 360;
const DESKTOP = 1280;
const setWidth = (width: number) => {
  const metrics = { width, height: 800, scale: 1, fontScale: 1 };
  Dimensions.set({ window: metrics, screen: metrics });
};

const CATEGORIES: Category[] = [
  {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
  {
    id: 'c2',
    name: 'Transporte',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
];
const byId = (id: string) => CATEGORIES.find((c) => c.id === id) as Category;

function transaction(partial: Partial<ListedTransaction> = {}): ListedTransaction {
  return {
    id: 't-a',
    type: 'EXPENSE',
    amount: 45000,
    date: '2026-09-17',
    categoryId: 'c1',
    category: byId('c1'),
    paymentMethod: 'DEBIT',
    description: 'Almuerzo',
    flowType: 'REGULAR',
    createdAt: '2026-09-17T15:00:00.000Z',
    ...partial,
  };
}

const SECOND = transaction({
  id: 't-b',
  amount: 12000,
  description: '',
  paymentMethod: 'CASH',
  categoryId: 'c2',
  category: byId('c2'),
});
const CARD_PAYMENT = transaction({
  id: 't-c',
  amount: 300000,
  description: '',
  flowType: 'CARD_PAYMENT',
  categoryId: null as unknown as string,
  category: null as unknown as Category,
  date: '2026-09-16',
});

/** Servidor en memoria: lo que la pantalla guarda o elimina es lo que la lista vuelve a mostrar. */
let server: ListedTransaction[];

const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
const fieldValue = () => screen.getByLabelText(/^(Valor|Monto en pesos)$/);

/** Hay una ventana modal en pantalla (la hoja de edición o el diálogo de confirmación). */
type Rendered = { type: string; children?: (Rendered | string)[] | null };
const hasModal = () => {
  const visit = (node: Rendered | string | null | undefined): boolean =>
    typeof node === 'object' && node !== null
      ? node.type === 'Modal' || (node.children ?? []).some(visit)
      : false;
  const tree = screen.toJSON() as Rendered | Rendered[] | null;
  return [tree].flat().some(visit);
};

async function openDetail(title = 'Almuerzo') {
  await fireEvent.press(await screen.findByText(title));
  await screen.findByText('Detalle del movimiento');
}

const panelClosed = () =>
  waitFor(() => expect(screen.queryByText('Detalle del movimiento')).toBeNull());

describe('Movimientos en escritorio: lista y panel de detalle', () => {
  beforeEach(() => {
    setWidth(DESKTOP);
    server = [transaction(), SECOND];
    listMock.mockReset().mockImplementation(async () => ({
      items: server.map((m) => ({ ...m })),
      nextCursor: null,
    }));
    categoriesOfBackend
      .mockReset()
      .mockImplementation(async (type) =>
        CATEGORIES.filter((c) => !type || c.type === type).map((c) => ({ ...c })),
      );
    updateMock.mockReset().mockImplementation(async (id, changes) => {
      const i = server.findIndex((m) => m.id === id);
      server[i] = {
        ...server[i],
        ...changes,
        category: byId(changes.categoryId ?? server[i].categoryId),
      } as ListedTransaction;
      return server[i] as never;
    });
    deleteMock.mockReset().mockImplementation(async (id) => {
      server = server.filter((m) => m.id !== id);
    });
  });

  afterAll(() => setWidth(MOBILE));

  it('CA-RNF05-59 sin selección se ve la lista con sus filtros y no hay panel ni ventana modal', async () => {
    await render(<Transactions />);

    expect(await screen.findByText('Almuerzo')).toBeOnTheScreen();
    expect(screen.getByText('Movimientos')).toBeOnTheScreen();
    expect(screen.getByText('Desde')).toBeOnTheScreen();
    expect(screen.getByText('Hasta')).toBeOnTheScreen();
    expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
    expect(screen.getByText('Transporte')).toBeOnTheScreen();
    expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-60 tocar un movimiento muestra el panel de detalle con sus datos, sin ventana modal', async () => {
    await render(<Transactions />);

    await openDetail();

    expectAmount(fieldValue(), '$ 45.000,00');
    expect(screen.getByLabelText(/^Categoría/)).toBeOnTheScreen();
    expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Método de pago, Tarjeta débito' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('17/09/2026')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^(Descripción \(opcional\)|Nota)$/).props.value).toBe('Almuerzo');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Eliminar movimiento' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeOnTheScreen();
    // La lista sigue a la vista y no es una hoja modal
    expect(screen.getByText('Transporte')).toBeOnTheScreen();
    expect(screen.queryByText('Editar movimiento')).toBeNull();
    expect(hasModal()).toBe(false);
  });

  it('CA-RNF05-61 tocar otro movimiento cambia el panel a los datos del segundo', async () => {
    await render(<Transactions />);
    await openDetail();

    await fireEvent.press(screen.getByText('Transporte'));

    await waitFor(() => expectAmount(fieldValue(), '$ 12.000,00'));
    // En escritorio la lista sigue a la vista (la fila «Transporte» también dice «Efectivo»): se mira el campo del panel
    expect(screen.getByRole('button', { name: 'Método de pago, Efectivo' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Método de pago, Tarjeta débito' })).toBeNull();
    expect(screen.getAllByText('Detalle del movimiento')).toHaveLength(1);
  });

  it('CA-RNF05-62 «Cerrar» oculta el panel sin guardar ni eliminar nada', async () => {
    await render(<Transactions />);
    await openDetail();
    await fireEvent.changeText(fieldValue(), '9999900');

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));

    await panelClosed();
    expect(updateMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
    expect(screen.getByText('Almuerzo')).toBeOnTheScreen();
  });

  it('CA-RNF05-63 guardar envía solo lo que cambió, cierra el panel y la lista muestra el valor nuevo sin duplicar', async () => {
    await render(<Transactions />);
    await openDetail();

    await fireEvent.changeText(fieldValue(), '5000000');
    await fireEvent.press(screen.getByText('Guardar cambios'));

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][0]).toBe('t-a');
    expect(JSON.parse(JSON.stringify(updateMock.mock.calls[0][1]))).toEqual({ amount: 50000 });
    await panelClosed();
    expect(await screen.findByText('− $ 50.000')).toBeOnTheScreen();
    expect(screen.queryByText('− $ 45.000')).toBeNull();
    expect(screen.getAllByText('Almuerzo')).toHaveLength(1);
  });

  it('CA-RNF05-64 si guardar falla por conexión, el panel sigue abierto con el aviso y lo escrito', async () => {
    updateMock.mockReset().mockRejectedValue(new NetworkError());
    await render(<Transactions />);
    await openDetail();

    await fireEvent.changeText(fieldValue(), '5000000');
    await fireEvent.press(screen.getByText('Guardar cambios'));

    await expectInWindow(NETWORK);
    expect(screen.getByText('Detalle del movimiento')).toBeOnTheScreen();
    expectAmount(fieldValue(), '$ 50.000,00');
  });

  it('CA-RNF05-65 eliminar pide confirmación; cancelar no elimina y confirmar cierra el panel y recarga', async () => {
    await render(<Transactions />);
    await openDetail();

    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar movimiento' }));

    expect(await screen.findByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Cancelar'));

    await waitFor(() => expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull());
    expect(screen.getByText('Detalle del movimiento')).toBeOnTheScreen();
    expect(deleteMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar movimiento' }));
    await fireEvent.press(await screen.findByText('Eliminar'));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
    expect(deleteMock.mock.calls[0][0]).toBe('t-a');
    await panelClosed();
    await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
    expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull();
    expect(screen.getByText('Transporte')).toBeOnTheScreen();
  });

  it('CA-RNF05-66 un movimiento que no se puede editar no abre ningún panel ni ventana', async () => {
    server = [transaction(), CARD_PAYMENT];
    await render(<Transactions />);
    await screen.findByText('Almuerzo');

    await fireEvent.press(screen.getByText('Pago de tarjeta'));

    expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    expect(hasModal()).toBe(false);
  });

  describe('estados de la lista (D5)', () => {
    it('CA-RNF05-67 sin movimientos en el periodo se ve el aviso y ningún panel', async () => {
      server = [];
      await render(<Transactions />);

      expect(await screen.findByText('No hay movimientos en este periodo.')).toBeOnTheScreen();
      expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    });

    it('CA-RNF05-67 mientras carga se ve el indicador de carga', async () => {
      listMock.mockReset().mockReturnValue(new Promise(() => undefined));
      await render(<Transactions />);

      expect(await screen.findByLabelText('Cargando tus movimientos')).toBeOnTheScreen();
      expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    });

    it('CA-RNF05-67 si la consulta falla se ve el aviso y «Reintentar» vuelve a consultar y muestra la lista', async () => {
      listMock.mockReset().mockRejectedValueOnce(new NetworkError());
      listMock.mockImplementation(async () => ({
        items: server.map((m) => ({ ...m })),
        nextCursor: null,
      }));
      await render(<Transactions />);

      expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
      await fireEvent.press(screen.getByText('Reintentar'));

      expect(await screen.findByText('Almuerzo')).toBeOnTheScreen();
      expect(screen.queryByText(NETWORK)).toBeNull();
      expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    });
  });

  describe('móvil: no cambia', () => {
    it('CA-RNF05-68 en móvil, tocar un movimiento abre la hoja modal «Editar movimiento» y no el panel', async () => {
      setWidth(MOBILE);
      await render(<Transactions />);

      await fireEvent.press(await screen.findByText('Almuerzo'));

      expect(await screen.findByText('Editar movimiento')).toBeOnTheScreen();
      expect(hasModal()).toBe(true);
      expect(screen.getByText('Guardar cambios')).toBeOnTheScreen();
      expect(screen.getByText('Eliminar movimiento')).toBeOnTheScreen();
      expect(screen.queryByText('Detalle del movimiento')).toBeNull();
    });
  });
});
