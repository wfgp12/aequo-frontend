import Transactions from '@/app/transactions';
import type { Category } from '@/lib/api/categories';
import { createCategory, listCategories } from '@/lib/api/categories';
import {
  updateTransaction,
  listTransactions,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { expectAmount } from './helpers/amount';

// Crear una categoría desde la hoja "Editar movimiento" (criteria/02-categorias-crear.md). Igual que
// movimientos-edicion.test.tsx: el backend se simula en el borde de los adaptadores con un servidor en memoria.
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  updateTransaction: jest.fn(),
}));

const listMock = jest.mocked(listTransactions);
const updateMock = jest.mocked(updateTransaction);
const categoriesOfBackend = jest.mocked(listCategories);
const createMock = jest.mocked(createCategory);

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
  {
    id: 'c9',
    name: 'Otros ingresos',
    type: 'INCOME',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
    entries: 0,
    usageCount: 0,
  },
];
const pets: Category = {
  id: 'c20',
  name: 'Mascotas',
  type: 'EXPENSE',
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const grants: Category = {
  id: 'c21',
  name: 'Becas',
  type: 'INCOME',
  isDefault: false,
  systemKey: null,
  icon: 'TAG' as const,
  entries: 0,
  usageCount: 0,
};
const byId = (id: string) => [...CATEGORIES, pets, grants].find((c) => c.id === id) as Category;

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

/** Servidor en memoria: lo que la pantalla guarda es lo que la lista vuelve a mostrar. */
let server: ListedTransaction[];

// Mismo formato que valida el backend para Idempotency-Key
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const fieldValue = () => screen.getByLabelText(/^(Valor|Monto en pesos)$/);
const fieldCategory = () => screen.getByLabelText(/^Categoría/);

async function openEdit(title = 'Almuerzo') {
  await fireEvent.press(await screen.findByText(title));
  await screen.findByText('Editar movimiento');
}

async function openSheetOfCategoryNew() {
  await fireEvent.press(fieldCategory());
  await fireEvent.press(await screen.findByLabelText('Agregar categoría'));
  await screen.findByText('Nueva categoría');
}

async function createAndSave(name: string) {
  await fireEvent.changeText(screen.getByLabelText('Nombre'), name);
  await fireEvent.press(screen.getByText('Guardar'));
}

function changesSent(call = 0) {
  return JSON.parse(JSON.stringify(updateMock.mock.calls[call][1]));
}

describe('Movimientos: crear categoría desde la hoja de edición', () => {
  beforeEach(() => {
    server = [
      transaction(),
      transaction({
        id: 't-i',
        type: 'INCOME',
        amount: 2500000,
        date: '2026-09-15',
        description: 'Sueldo',
        paymentMethod: 'TRANSFER',
        categoryId: 'c9',
        category: byId('c9'),
      }),
    ];
    listMock.mockReset().mockImplementation(async () => ({
      items: server.map((m) => ({ ...m })),
      nextCursor: null,
    }));
    categoriesOfBackend
      .mockReset()
      .mockImplementation(async (type) =>
        CATEGORIES.filter((c) => !type || c.type === type).map((c) => ({ ...c })),
      );
    createMock
      .mockReset()
      .mockImplementation(async ({ type }) => ({ ...(type === 'INCOME' ? grants : pets) }));
    updateMock.mockReset().mockImplementation(async (id, changes) => {
      const i = server.findIndex((m) => m.id === id);
      server[i] = {
        ...server[i],
        ...changes,
        category: byId(changes.categoryId ?? server[i].categoryId),
      } as ListedTransaction;
      return server[i] as never;
    });
  });

  it('CA-RF10-F03 el campo "Categoría" abierto ofrece "+ Agregar categoría" al final de la lista', async () => {
    await render(<Transactions />);
    await openEdit();

    await fireEvent.press(fieldCategory());

    expect(await screen.findByLabelText('Transporte')).toBeOnTheScreen();
    expect(screen.getByText('+ Agregar categoría')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Agregar categoría' })).toBeOnTheScreen();
  });

  it('CA-RF10-F06 la hoja de un movimiento de egreso crea la categoría con tipo EGRESO', async () => {
    await render(<Transactions />);
    await openEdit();
    await openSheetOfCategoryNew();

    await createAndSave('Mascotas');

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({ name: 'Mascotas', type: 'EXPENSE', icon: 'TAG' });
    expect(createMock.mock.calls[0][1]).toMatch(UUID);
  });

  it('CA-RF10-F06 la hoja de un movimiento de ingreso crea la categoría con tipo INGRESO', async () => {
    await render(<Transactions />);
    await openEdit('Sueldo');
    await openSheetOfCategoryNew();

    await createAndSave('Becas');

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({ name: 'Becas', type: 'INCOME', icon: 'TAG' });
  });

  it('CA-RF10-F06 si el usuario cambió el tipo del movimiento, la categoría se crea con el tipo que muestra la hoja', async () => {
    await render(<Transactions />);
    await openEdit();
    await fireEvent.press(screen.getByLabelText('Ingreso'));
    await openSheetOfCategoryNew();

    await createAndSave('Becas');

    await waitFor(() => expect(createMock).toHaveBeenCalledTimes(1));
    expect(createMock.mock.calls[0][0]).toEqual({ name: 'Becas', type: 'INCOME', icon: 'TAG' });
  });

  it('CA-RF10-F08 cerrar la hoja con la ✕ no crea nada y deja la edición sin cambios', async () => {
    await render(<Transactions />);
    await openEdit();
    await fireEvent.changeText(fieldValue(), '5000000');
    await openSheetOfCategoryNew();
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Mascotas');

    // Con la hoja abierta puede haber dos ✕ (la de la edición y la de la hoja nueva); la de la hoja nueva es la última
    await fireEvent.press(screen.getAllByLabelText('Cerrar').at(-1)!);

    await waitFor(() => expect(screen.queryByText('Nueva categoría')).toBeNull());
    expect(createMock).not.toHaveBeenCalled();
    expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
    expectAmount(fieldValue(), '$ 50.000,00');
    expect(screen.getByLabelText('Categoría, Alimentación')).toBeOnTheScreen();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('CA-RF10-F15 la categoría nueva queda seleccionada en el campo "Categoría" y se envía al guardar los cambios', async () => {
    await render(<Transactions />);
    await openEdit();
    await openSheetOfCategoryNew();

    await createAndSave('Mascotas');

    await waitFor(() => expect(screen.queryByText('Nueva categoría')).toBeNull());
    expect(await screen.findByLabelText('Categoría, Mascotas')).toBeOnTheScreen();
    expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(updateMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Guardar cambios'));

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(changesSent()).toEqual({ categoryId: 'c20' });
    await waitFor(() => expect(screen.queryByText('Editar movimiento')).toBeNull());
    expect(await screen.findByText('Mascotas · Tarjeta débito')).toBeOnTheScreen();
  });

  it('CA-RF10-F15 al cambiar de tipo y crear una categoría nueva, se envían el tipo y la categoría nueva', async () => {
    await render(<Transactions />);
    await openEdit();
    await fireEvent.press(screen.getByLabelText('Ingreso'));
    await openSheetOfCategoryNew();

    await createAndSave('Becas');

    expect(await screen.findByLabelText('Categoría, Becas')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Guardar cambios'));

    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(changesSent()).toEqual({ type: 'INCOME', categoryId: 'c21' });
  });

  it('CA-RF10-F15 no se vuelve a pedir la lista de categorías al crear', async () => {
    await render(<Transactions />);
    await openEdit();
    await openSheetOfCategoryNew();
    const requestedBefore = categoriesOfBackend.mock.calls.length;

    await createAndSave('Mascotas');

    await screen.findByLabelText('Categoría, Mascotas');
    expect(categoriesOfBackend).toHaveBeenCalledTimes(requestedBefore);
  });
});
