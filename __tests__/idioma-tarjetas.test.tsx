import Cards from '@/app/cards';
import Charges from '@/app/cards/[id]/charges';
import {
  createCard,
  createFixedCharge,
  deleteCard,
  deleteFixedCharge,
  listCards,
  listFixedCharges,
  updateCard,
  updateFixedCharge,
  type Card,
  type FixedCharge,
} from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { renderDetail, serveDetail } from './helpers/card-detail';
import { button, pending, switchItem, theSheet, toggle, UUID } from './helpers/cards';
import { AMEX, GYM, NETFLIX, VISA, VISA_ID } from './helpers/cards-data';
import { NETWORK_EN, useSeptemberClock } from './helpers/english';
import { expectNoDoubtAfter, unknown, withCode } from './helpers/errors';
import { resetRouter, router, setRouteParams } from './helpers/router-mock';
import { keys } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// Mis tarjetas, editar y eliminar una tarjeta y cargos fijos, en inglés (criteria/08-languages-part-2.md). Hoy es el
// 17 de septiembre de 2026; el backend se simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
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
  listFixedCharges: jest.fn(),
  createFixedCharge: jest.fn(),
  updateFixedCharge: jest.fn(),
  deleteFixedCharge: jest.fn(),
}));

const listMock = jest.mocked(listCards);
const createCardMock = jest.mocked(createCard);
const updateCardMock = jest.mocked(updateCard);
const deleteCardMock = jest.mocked(deleteCard);
const chargesMock = jest.mocked(listFixedCharges);
const createChargeMock = jest.mocked(createFixedCharge);
const updateChargeMock = jest.mocked(updateFixedCharge);
const deleteChargeMock = jest.mocked(deleteFixedCharge);

beforeEach(() => {
  useSeptemberClock();
  resetRouter();
  serveDetail();
  listMock.mockReset().mockResolvedValue([AMEX, VISA]);
  createCardMock.mockReset().mockResolvedValue(VISA);
  updateCardMock.mockReset().mockResolvedValue(VISA);
  deleteCardMock.mockReset().mockResolvedValue(undefined);
  chargesMock.mockReset().mockResolvedValue([NETFLIX, GYM]);
  createChargeMock.mockReset().mockResolvedValue(NETFLIX);
  updateChargeMock.mockReset().mockResolvedValue(NETFLIX);
  deleteChargeMock.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

const write = (label: string, value: string) =>
  fireEvent.changeText(
    screen.getByLabelText(label),
    label === 'Amount in pesos' ? keys(value) : value,
  );
const alertSays = async (notice: string) =>
  expect(await screen.findByRole('alert', { name: notice })).toBeOnTheScreen();
const dialogButton = (name: string) => theSheet().getByRole('button', { name });

describe('Mis tarjetas', () => {
  async function show() {
    await render(<Cards />);
    await screen.findByText('Visa Bancolombia');
  }

  it('CA-RF47-62 título, tasa, agregar y avance en efectivo en inglés', async () => {
    await show();

    expect(screen.getByText('My cards')).toBeOnTheScreen();
    // CAMBIA con el paquete #131 (D11): el nombre de la fila suma la deuda de la tarjeta.
    expect(button('Visa Bancolombia, Yearly rate 29,21 %, Debt $ 1.234.568')).toBeOnTheScreen();
    expect(screen.getByText('Yearly rate 29,21 %')).toBeOnTheScreen();
    expect(button('+ Add card')).toBeOnTheScreen();
    expect(button('Cash advance')).toBeOnTheScreen();
  });

  it('CA-RF47-45 el botón de volver se anuncia "Back"', async () => {
    await show();

    await fireEvent.press(button('Back'));

    expect(router.back).toHaveBeenCalled();
  });

  it('CA-RF47-62 la carga y la lista vacía, en inglés', async () => {
    listMock.mockReturnValueOnce(new Promise(() => {}));
    const view = await render(<Cards />);
    expect(screen.getByLabelText('Loading your cards')).toBeOnTheScreen();
    await view.unmount();

    listMock.mockResolvedValue([]);
    await render(<Cards />);

    expect(
      await screen.findByText("You don't have any cards yet. Add your first one to get started."),
    ).toBeOnTheScreen();
  });

  it.each([
    ['falla', unknown(), "We couldn't load your cards. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF47-45 / CA-RF47-62 si %s, lo dice en inglés con "Try again"',
    async (_c, failure, notice) => {
      listMock.mockRejectedValue(failure);
      await render(<Cards />);
      await alertSays(notice);

      await fireEvent.press(button('Try again'));

      expect(listMock).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF47-46 con doble toque crea una sola tarjeta con lo escrito', async () => {
    const response = pending<Card>();
    createCardMock.mockReturnValue(response.promise);
    await show();
    await fireEvent.press(button('+ Add card'));
    await write('Nickname', 'Mastercard Éxito');
    await write('Yearly rate', '25');
    const save = button('Save card');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(VISA));

    expect(createCardMock).toHaveBeenCalledTimes(1);
    expect(createCardMock.mock.calls[0][0]).toStrictEqual({
      name: 'Mastercard Éxito',
      effectiveAnnualRate: 0.25,
      interestFreeSingleInstallment: false,
    });
    expect(createCardMock.mock.calls[0][1]).toMatch(UUID);
  });
});

describe('Editar y eliminar una tarjeta', () => {
  async function openSheet() {
    await renderDetail();
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit card' }));
  }
  async function openDialog() {
    await openSheet();
    await fireEvent.press(button('Delete card'));
    await screen.findByText('Delete this card?');
  }

  it('CA-RF47-63 la hoja dice "Edit card", la nota de la tasa y los botones en inglés', async () => {
    await openSheet();
    const sheet = theSheet();

    expect(sheet.getByText('Edit card')).toBeOnTheScreen();
    expect(
      sheet.getByText(
        'If you change the rate, it only applies to new purchases. Earlier ones keep the rate they had.',
      ),
    ).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Fixed charges' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Delete card' })).toBeOnTheScreen();
  });

  it('CA-RF47-46 con doble toque envía una sola vez solo lo que cambió', async () => {
    const response = pending<Card>();
    updateCardMock.mockReturnValue(response.promise);
    await openSheet();
    await write('Yearly rate', '25');
    const save = button('Save card');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(VISA));

    expect(updateCardMock).toHaveBeenCalledTimes(1);
    expect(updateCardMock).toHaveBeenCalledWith(VISA_ID, { effectiveAnnualRate: 0.25 });
  });

  it.each([
    ['la tarjeta ya no existe', withCode(404, 'CARD_NOT_FOUND'), 'This card no longer exists.'],
    ['falla', unknown(), "We couldn't save your card. Check the details and try again."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-63 si %s al guardar, avisa en inglés', async (_case, failure, notice) => {
    updateCardMock.mockRejectedValue(failure);
    await openSheet();
    await write('Yearly rate', '25');

    await fireEvent.press(button('Save card'));

    await expectInWindow(notice);
  });

  it('CA-RF47-45 / CA-RF47-64 el diálogo nombra la tarjeta y está en inglés', async () => {
    await openDialog();

    expect(theSheet().getByLabelText('Delete this card?')).toBeOnTheScreen();
    expect(
      theSheet().getByText(
        "Visa Bancolombia. Its fixed charges will be deleted too. This can't be undone.",
      ),
    ).toBeOnTheScreen();
    expect(dialogButton('Cancel')).toBeOnTheScreen();
    expect(dialogButton('Delete')).toBeOnTheScreen();
  });

  it('CA-RF47-46 con doble toque elimina la tarjeta una sola vez', async () => {
    const response = pending<void>();
    deleteCardMock.mockReturnValue(response.promise);
    await openDialog();
    const remove = dialogButton('Delete');

    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteCardMock).toHaveBeenCalledTimes(1);
    expect(deleteCardMock).toHaveBeenCalledWith(VISA_ID);
  });

  const HAS_RECORDS =
    'This card already has purchases or payments. Delete them first to delete the card.';
  it.each([
    ['tiene compras', withCode(409, 'CARD_HAS_PURCHASES'), HAS_RECORDS],
    ['tiene pagos', withCode(409, 'CARD_HAS_PAYMENTS'), HAS_RECORDS],
    ['falla', unknown(), "We couldn't delete your card. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-64 si %s, lo explica en inglés', async (_case, failure, notice) => {
    deleteCardMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(dialogButton('Delete'));

    await expectInWindow(notice);
  });
});

describe('Cargos fijos', () => {
  beforeEach(() => setRouteParams({ id: VISA_ID, name: 'Visa Bancolombia' }));

  async function show() {
    await render(<Charges />);
    await screen.findByText('Netflix');
  }
  async function openNew() {
    await show();
    await fireEvent.press(button('+ Add fixed charge'));
    await screen.findByText('New fixed charge');
  }
  async function openEdit() {
    await show();
    await fireEvent.press(screen.getByText('Netflix'));
    await screen.findByText('Edit fixed charge');
  }
  const saveButton = () => button('Save fixed charge');

  it('CA-RF47-65 encabezado, secciones, valores al mes y botón en inglés', async () => {
    await show();

    expect(screen.getByText('Fixed charges')).toBeOnTheScreen();
    expect(screen.getByText('ACTIVE THIS MONTH')).toBeOnTheScreen();
    expect(screen.getByText('INACTIVE')).toBeOnTheScreen();
    expect(button('Netflix, $ 45.000 a month')).toBeOnTheScreen();
    expect(screen.getByText('$ 45.000 a month')).toBeOnTheScreen();
    expect(button('+ Add fixed charge')).toBeOnTheScreen();
  });

  it('CA-RF47-65 sin nombre en la ruta, el título es "Fixed charges"', async () => {
    setRouteParams({ id: VISA_ID });
    await show();

    expect(screen.getByText('Fixed charges')).toBeOnTheScreen();
  });

  it('CA-RF47-65 la carga y la lista vacía, en inglés', async () => {
    chargesMock.mockReturnValueOnce(new Promise(() => {}));
    const view = await render(<Charges />);
    expect(screen.getByLabelText('Loading your fixed charges')).toBeOnTheScreen();
    await view.unmount();

    chargesMock.mockResolvedValue([]);
    await render(<Charges />);

    expect(
      await screen.findByText(
        "This card has no fixed charges. Add the ones you're billed every month, like a subscription.",
      ),
    ).toBeOnTheScreen();
  });

  it.each([
    ['falla', unknown(), "We couldn't load the fixed charges. Please try again in a few minutes."],
    ['la tarjeta ya no existe', withCode(404, 'CARD_NOT_FOUND'), 'This card no longer exists.'],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-65 si %s, lo dice en inglés', async (_case, failure, notice) => {
    chargesMock.mockRejectedValue(failure);
    await render(<Charges />);

    await alertSays(notice);
  });

  it('CA-RF47-66 la hoja nueva tiene título, campos, ejemplo, interruptor y botón en inglés', async () => {
    await openNew();

    expect(screen.getByLabelText('Description')).toBeOnTheScreen();
    expect(screen.getByText('Description')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('E.g. Netflix')).toBeOnTheScreen();
    expect(screen.getByText('Amount per month')).toBeOnTheScreen();
    expect(screen.getByText('Active this month')).toBeOnTheScreen();
    expect(switchItem('Active this month')).toBeOnTheScreen();
    expect(saveButton()).toBeOnTheScreen();
  });

  it.each([
    ['', '1000', 'Enter a description for the charge.'],
    ['x'.repeat(101), '1000', "The description can't be longer than 100 characters."],
    ['Netflix', '', 'Enter an amount greater than zero.'],
  ])(
    'CA-RF47-66 con "%s" y "%s" avisa en inglés sin guardar',
    async (description, value, notice) => {
      await openNew();
      await write('Description', description);
      await write('Amount in pesos', value);

      await fireEvent.press(saveButton());

      await alertSays(notice);
      expect(createChargeMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF47-46 con doble toque crea un solo cargo con lo escrito', async () => {
    const response = pending<FixedCharge>();
    createChargeMock.mockReturnValue(response.promise);
    await openNew();
    await write('Description', 'Plan de datos');
    await write('Amount in pesos', '60000');
    await toggle('Active this month');
    const save = saveButton();

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(NETFLIX));

    expect(createChargeMock).toHaveBeenCalledTimes(1);
    expect(createChargeMock.mock.calls[0][0]).toBe(VISA_ID);
    expect(createChargeMock.mock.calls[0][1]).toStrictEqual({
      description: 'Plan de datos',
      value: 60000,
      active: false,
    });
    expect(createChargeMock.mock.calls[0][2]).toMatch(UUID);
  });

  it.each([
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your fixed charge is still being saved. Wait a few seconds and try again.',
    ],
    ['la tarjeta ya no existe', withCode(404, 'CARD_NOT_FOUND'), 'This card no longer exists.'],
    ['falla', unknown(), "We couldn't save the fixed charge. Check the details and try again."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-66 si %s al crear, avisa en inglés', async (_case, failure, notice) => {
    createChargeMock.mockRejectedValue(failure);
    await openNew();
    await write('Description', 'Netflix');
    await write('Amount in pesos', '45000');

    await fireEvent.press(saveButton());

    await expectInWindow(notice);
    expectNoDoubtAfter(failure);
  });

  it('CA-RF47-46 al editar un cargo fijo, con doble toque guarda una sola vez', async () => {
    const response = pending<FixedCharge>();
    updateChargeMock.mockReturnValue(response.promise);
    await openEdit();
    await write('Amount in pesos', '50000');
    const save = saveButton();

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(NETFLIX));

    expect(updateChargeMock).toHaveBeenCalledTimes(1);
    expect(updateChargeMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id, { value: 50000 });
    expect(createChargeMock).not.toHaveBeenCalled();
  });

  it('CA-RF47-66 / CA-RF47-46 editar envía solo lo que cambió y "This fixed charge no longer exists." si ya no está', async () => {
    updateChargeMock.mockRejectedValue(withCode(404, 'CHARGE_NOT_FOUND'));
    await openEdit();
    expect(button('Delete fixed charge')).toBeOnTheScreen();
    await write('Amount in pesos', '50000');

    await fireEvent.press(saveButton());

    await expectInWindow('This fixed charge no longer exists.');
    expect(updateChargeMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id, { value: 50000 });
  });

  async function openDialog() {
    await openEdit();
    await fireEvent.press(button('Delete fixed charge'));
    await screen.findByText('Delete this fixed charge?');
  }

  it('CA-RF47-45 / CA-RF47-46 / CA-RF47-66 el diálogo está en inglés y con doble toque elimina una vez', async () => {
    const response = pending<void>();
    deleteChargeMock.mockReturnValue(response.promise);
    await openDialog();

    expect(
      theSheet().getByText("Netflix · $ 45.000 a month. This can't be undone."),
    ).toBeOnTheScreen();
    expect(dialogButton('Cancel')).toBeOnTheScreen();
    const remove = dialogButton('Delete');
    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteChargeMock).toHaveBeenCalledTimes(1);
    expect(deleteChargeMock).toHaveBeenCalledWith(VISA_ID, NETFLIX.id);
  });

  it.each([
    ['falla', unknown(), "We couldn't delete the fixed charge. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-66 si la eliminación %s, avisa en inglés', async (_case, failure, notice) => {
    deleteChargeMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(dialogButton('Delete'));

    await expectInWindow(notice);
  });
});
