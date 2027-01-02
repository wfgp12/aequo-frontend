import { ApiError, NetworkError } from '@/lib/api/client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pending } from './helpers/cards';
import { leaveToday, renderDetail, serveDetail } from './helpers/card-detail';
import { NETWORK_EN } from './helpers/english';
import { withCode } from './helpers/errors';
import { resetRouter } from './helpers/router-mock';
import {
  ADVANCE,
  FRIDGE,
  cardNotFound,
  categoriesMock,
  closed,
  deleteMock,
  field,
  listMock,
  purchaseNotFound,
  purchaseOf,
  renderList,
  serve,
  setToday,
  sheet,
  sheetButton,
  updateMock,
  write,
} from './helpers/purchases';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// La lista, la edición y la confirmación en inglés (criteria/19-compras-con-tarjeta.md, CA-RF33-28). Hoy es el 19 de
// noviembre de 2026.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCardPurchases: jest.fn(),
  updatePurchase: jest.fn(),
  deletePurchase: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  listCardPayments: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));

const SYSTEM_ADVANCE = { ...ADVANCE, description: 'Avance en efectivo' };
const DEFAULT_NAME = purchaseOf({ id: 'purchase-3', description: 'Alimentación' });

beforeEach(() => {
  setToday();
  resetRouter();
  serve();
});
afterEach(() => leaveToday());

async function open(name: RegExp, title: string) {
  await renderList();
  await fireEvent.press(await screen.findByRole('button', { name }));
  await screen.findByText(title);
}
const openFridge = async () => {
  await open(/Nevera/, 'Edit purchase');
  await screen.findByRole('button', { name: 'Category, Home' });
};
const saveChanges = () => fireEvent.press(sheetButton('Save changes'));
const alertSays = (message: string) =>
  waitFor(() => expect(sheet().getByRole('alert')).toHaveTextContent(message));

describe('Compras de la tarjeta en inglés: la lista', () => {
  it('CA-RF33-28 en el detalle de la tarjeta el botón dice "View purchases"', async () => {
    serveDetail();

    await renderDetail();

    expect(await screen.findByRole('button', { name: 'View purchases' })).toBeOnTheScreen();
  });

  it('CA-RF33-28 título, carga, filas y marca del avance', async () => {
    listMock().mockReturnValueOnce(pending<never>().promise);
    await renderList();
    expect(screen.getByText('Purchases and cash advances')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your purchases')).toBeOnTheScreen();
  });

  it('CA-RF33-28 las filas, con la fecha y las cuotas en inglés', async () => {
    await renderList();

    expect(
      await screen.findByText('12 installments of $ 119.802 · November 15, 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Nevera')).toBeOnTheScreen();
    expect(screen.getByText('Cash advance')).toBeOnTheScreen();
  });

  it('CA-RF33-05 las descripciones del sistema se ven traducidas, con "1 installment" en singular', async () => {
    serve([SYSTEM_ADVANCE, { ...DEFAULT_NAME, installments: 1 }]);

    await renderList();

    expect(await screen.findByText('Food')).toBeOnTheScreen();
    expect(screen.getAllByText('Cash advance')).toHaveLength(1);
    expect(screen.getByText('1 installment of $ 119.802 · November 15, 2026')).toBeOnTheScreen();
  });

  it.each([
    ['vacía', async () => [], 'This card has no purchases or cash advances.'],
    [
      'con error',
      async () => Promise.reject(new ApiError(500, 'Internal server error')),
      "We couldn't load the purchases. Please try again in a few minutes.",
    ],
    ['sin conexión', async () => Promise.reject(new NetworkError()), NETWORK_EN],
    ['sin tarjeta', async () => Promise.reject(cardNotFound()), 'This card no longer exists.'],
  ])('CA-RF33-28 la lista %s', async (_case, answer, message) => {
    listMock().mockImplementation(answer);

    await renderList();

    expect(await screen.findByText(message)).toBeOnTheScreen();
  });
});

describe('Compras de la tarjeta en inglés: edición y confirmación', () => {
  it('CA-RF33-28 sin el nombre de la categoría el campo se anuncia "Category, Choose"', async () => {
    categoriesMock().mockResolvedValue([]);

    await open(/Nevera/, 'Edit purchase');

    expect(sheetButton('Category, Choose')).toBeOnTheScreen();
  });

  it('CA-RF33-28 título, campos y botones de la compra', async () => {
    await openFridge();

    expect(field('Description')).toHaveDisplayValue('Nevera');
    expect(field('Amount in pesos')).toBeOnTheScreen();
    expect(field('Number of installments')).toHaveDisplayValue('12');
    for (const label of ['Description', 'Amount', 'First payment month']) {
      expect(sheet().getByText(label)).toBeOnTheScreen();
    }
    expect(sheet().getByText('December 2026')).toBeOnTheScreen();
    expect(sheetButton('Date, Nov 15, 2026')).toBeOnTheScreen();
    expect(sheetButton('Delete purchase')).toBeOnTheScreen();
  });

  it.each([
    ['Description', ' ', 'Enter a description.'],
    ['Amount in pesos', '', 'Enter an amount greater than zero.'],
    ['Number of installments', '61', 'Choose from 1 to 60 installments.'],
  ])('CA-RF33-28 validación de "%s"', async (label, text, message) => {
    await openFridge();

    await write(label, text);
    await saveChanges();

    await alertSays(message);
  });

  it.each([
    [
      'falla',
      new ApiError(500, 'Internal server error'),
      "We couldn't save your changes. Check the details and try again.",
    ],
    ['ya no existe', purchaseNotFound(), 'This purchase no longer exists.'],
    [
      'sin categoría',
      withCode(404, 'CATEGORY_NOT_FOUND', 'Categoría no encontrada'),
      'This category no longer exists. Choose another one.',
    ],
  ])('CA-RF33-28 al guardar, si %s', async (_case, failure, message) => {
    updateMock().mockRejectedValue(failure);
    await openFridge();
    await write('Description', 'Fridge');

    await saveChanges();

    await expectInWindow(message);
  });

  it.each([
    [
      'compra',
      /Nevera/,
      'Edit purchase',
      'Delete purchase',
      'Delete this purchase?',
      "Nevera · $ 1.254.700. If you paid a fixed expense with this purchase, that expense will go back to pending. This can't be undone.",
      "We couldn't delete the purchase. Please try again in a few minutes.",
    ],
    [
      'avance',
      /Arreglo del carro/,
      'Edit cash advance',
      'Delete cash advance',
      'Delete this cash advance?',
      "Arreglo del carro · $ 500.000. The money received is also removed from your transactions. This can't be undone.",
      "We couldn't delete the cash advance. Please try again in a few minutes.",
    ],
  ])(
    'CA-RF33-28 eliminar %s: pregunta, detalle y fallo',
    async (_case, name, title, remove, question, detail, failure) => {
      deleteMock().mockRejectedValue(new ApiError(500, 'Internal server error'));
      await open(name, title);

      await fireEvent.press(sheetButton(remove));
      await dismissWindow();
      expect(await screen.findByText(question)).toBeOnTheScreen();
      expect(sheet().getByText(detail)).toBeOnTheScreen();
      await fireEvent.press(sheetButton('Delete'));

      await expectInWindow(failure);
    },
  );

  it('CA-RF33-28 el avance que ya no existe', async () => {
    updateMock().mockRejectedValue(purchaseNotFound());
    await open(/Arreglo del carro/, 'Edit cash advance');
    await write('Description', 'Car');

    await saveChanges();

    await expectInWindow('This cash advance no longer exists.');
  });

  it('CA-RF33-14 la descripción del sistema se ve traducida en el campo y la confirmación, y sin tocarla no se envía', async () => {
    serve([SYSTEM_ADVANCE]);
    await open(/Cash advance/, 'Edit cash advance');

    expect(field('Description')).toHaveDisplayValue('Cash advance');
    await fireEvent.press(sheetButton('Delete cash advance'));
    expect(
      await screen.findByText(
        "Cash advance · $ 500.000. The money received is also removed from your transactions. This can't be undone.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(sheetButton('Cancel'));
    await write('Amount in pesos', '600000');
    await saveChanges();

    await closed();
    expect(updateMock().mock.calls.map(([, , changes]) => changes)).toEqual([{ value: 600000 }]);
  });

  it('CA-RF33-14 una descripción con nombre de categoría general se ve traducida y sin tocarla no se envía', async () => {
    serve([DEFAULT_NAME]);
    await open(/Food/, 'Edit purchase');

    expect(field('Description')).toHaveDisplayValue('Food');
    await saveChanges();

    await closed();
    expect(updateMock()).not.toHaveBeenCalled();
  });

  it('CA-RF33-28 la descripción que escribió la persona no se traduce', async () => {
    serve([FRIDGE]);
    await open(/Nevera/, 'Edit purchase');

    expect(field('Description')).toHaveDisplayValue('Nevera');
  });
});
