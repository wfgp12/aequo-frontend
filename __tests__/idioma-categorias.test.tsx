import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  type Category,
} from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { button, pending, theSheet, UUID } from './helpers/cards';
import {
  ALL,
  createServer,
  GENERAL_EXPENSE,
  GENERAL_INCOME,
  mount,
  PETS,
  resetAdapter,
} from './helpers/categories';
import { NETWORK_EN } from './helpers/english';
import { unknown, withCode } from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import { expectInWindow } from './helpers/feedback';

// Mis categorías en inglés (criteria/08-languages-part-2.md). El backend se simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  renameCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

const NOTE = "General categories come from Aequo and can't be edited.";

beforeEach(() => {
  resetRouter();
  resetAdapter();
});

async function show(initials: Category[] = ALL) {
  createServer(initials);
  await mount();
  await screen.findByText('Mascotas');
}
const row = (name: string, entries: number) =>
  button(`${name}, ${entries} ${entries === 1 ? 'transaction' : 'transactions'}`);
const alertSays = async (notice: string) =>
  expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};

describe('Lista de categorías', () => {
  it('CA-RF47-82 título, pestañas, secciones, conteos, botón, nota y generales traducidas', async () => {
    // Una propia que se llama como una general: es del usuario y no se traduce
    await show([...ALL, { ...PETS, id: 'u-salud', name: 'Salud', entries: 1, usageCount: 0 }]);

    texts(
      'My categories',
      'YOUR CATEGORIES',
      'GENERAL',
      NOTE,
      'Food',
      'Transport',
      'Home',
      'Health',
      'Other expenses',
      'Salud',
    );
    expect(button('Expenses')).toBeSelected();
    expect(button('Income')).toBeOnTheScreen();
    expect(row('Mascotas', 12)).toBeOnTheScreen();
    expect(row('Salud', 1)).toBeOnTheScreen();
    expect(button('+ New expense category')).toBeOnTheScreen();
    expect(button('Back')).toBeOnTheScreen();
    expect(screen.queryByText('Alimentación')).toBeNull();
  });

  it('CA-RF47-82 en ingresos, el botón y las generales cambian; "0 transactions" en plural', async () => {
    await show([
      ...GENERAL_EXPENSE,
      PETS,
      ...GENERAL_INCOME,
      { ...PETS, id: 'u-i', type: 'INCOME', name: 'Rifa', entries: 0, usageCount: 0 },
    ]);

    await fireEvent.press(button('Income'));
    await screen.findByText('Rifa');

    texts('Salary', 'Other income');
    expect(row('Rifa', 0)).toBeOnTheScreen();
    expect(button('+ New income category')).toBeOnTheScreen();
  });

  it('CA-RF47-82 la carga y sin categorías propias, en inglés', async () => {
    jest.mocked(listCategories).mockReturnValueOnce(new Promise(() => {}));
    const view = await mount();
    expect(screen.getByLabelText('Loading your categories')).toBeOnTheScreen();
    await view.unmount();

    createServer(GENERAL_EXPENSE);
    await mount();

    expect(await screen.findByText("You don't have your own categories yet.")).toBeOnTheScreen();
  });

  it.each([
    ['falla', unknown(), "We couldn't load your categories. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF47-45 / CA-RF47-82 si %s, lo dice en inglés con "Try again"',
    async (_c, failure, notice) => {
      jest.mocked(listCategories).mockRejectedValue(failure);
      await mount();
      await alertSays(notice);

      await fireEvent.press(button('Try again'));

      expect(listCategories).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF47-46 con doble toque crea una sola categoría con lo escrito', async () => {
    await show();
    const response = pending<Category>();
    jest.mocked(createCategory).mockReturnValue(response.promise);
    await fireEvent.press(button('+ New expense category'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Viajes');
    const save = button('Save');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(PETS));

    expect(createCategory).toHaveBeenCalledTimes(1);
    expect(jest.mocked(createCategory).mock.calls[0][0]).toStrictEqual({
      name: 'Viajes',
      type: 'EXPENSE',
      icon: 'TAG',
    });
    expect(jest.mocked(createCategory).mock.calls[0][1]).toMatch(UUID);
  });
});

describe('Editar y eliminar una categoría', () => {
  async function openEdit(initials?: Category[], name = 'Mascotas', entries = 12) {
    await show(initials);
    await fireEvent.press(row(name, entries));
    await screen.findByText('Edit category');
  }
  async function openDialog(entries = 12) {
    await openEdit([...GENERAL_EXPENSE, { ...PETS, entries }], 'Mascotas', entries);
    await fireEvent.press(button('Delete category'));
    await screen.findByText('Delete "Mascotas"?');
  }
  const dialogButton = (name: string) => theSheet().getByRole('button', { name });

  it('CA-RF47-83 la hoja está en inglés', async () => {
    await openEdit();
    const sheet = theSheet();

    expect(sheet.getByText('Edit category')).toBeOnTheScreen();
    expect(sheet.getByText('Name')).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Delete category' })).toBeOnTheScreen();
  });

  it('CA-RF47-46 con doble toque renombra una sola vez con lo escrito', async () => {
    await openEdit();
    const response = pending<Category>();
    jest.mocked(renameCategory).mockReturnValue(response.promise);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Perros');
    const save = button('Save');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(PETS));

    expect(renameCategory).toHaveBeenCalledTimes(1);
    expect(renameCategory).toHaveBeenCalledWith(PETS.id, { name: 'Perros' });
  });

  it.each([
    ['ya no existe', withCode(404, 'CATEGORY_NOT_FOUND'), 'This category no longer exists.'],
    ['falla', unknown(), "We couldn't save the category. Check the name and try again."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-83 si %s al guardar, avisa en inglés', async (_case, failure, notice) => {
    await openEdit();
    jest.mocked(renameCategory).mockRejectedValue(failure);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Perros');

    await fireEvent.press(button('Save'));

    await expectInWindow(notice);
  });

  it.each([
    [0, 'Anything you added under this category isn\'t deleted: it will move to "Other expenses".'],
    [1, 'Its transaction isn\'t deleted: it will move to "Other expenses".'],
    [12, 'Its 12 transactions aren\'t deleted: they will move to "Other expenses".'],
  ])(
    'CA-RF47-45 / CA-RF47-83 con %i movimientos el diálogo explica en inglés qué pasa',
    async (entries, notice) => {
      await openDialog(entries);

      expect(theSheet().getByText(notice)).toBeOnTheScreen();
      expect(dialogButton('Cancel')).toBeOnTheScreen();
      expect(dialogButton('Delete')).toBeOnTheScreen();
    },
  );

  it('CA-RF47-83 en una categoría de ingreso el destino es "Other income"', async () => {
    createServer();
    await mount();
    await screen.findByText('Mascotas');
    await fireEvent.press(button('Income'));
    await fireEvent.press(await screen.findByText('Freelance'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete category' }));

    expect(
      await screen.findByText(
        'Its 3 transactions aren\'t deleted: they will move to "Other income".',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-46 con doble toque elimina una sola vez', async () => {
    await openDialog();
    const response = pending<void>();
    jest.mocked(deleteCategory).mockReturnValue(response.promise);
    const remove = dialogButton('Delete');

    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteCategory).toHaveBeenCalledTimes(1);
    expect(deleteCategory).toHaveBeenCalledWith(PETS.id);
  });

  it.each([
    ['falla', unknown(), "We couldn't delete the category. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-83 si la eliminación %s, avisa en inglés', async (_case, failure, notice) => {
    await openDialog();
    jest.mocked(deleteCategory).mockRejectedValue(failure);

    await fireEvent.press(dialogButton('Delete'));

    await expectInWindow(notice);
  });
});
