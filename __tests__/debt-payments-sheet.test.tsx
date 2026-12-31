import { ApiError } from '@/lib/api/client';
import type { RegisteredDebtPayment, DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  pay,
  paymentSent,
  paymentRegistered,
  payments,
  openSheetOfPayment,
  BANCOLOMBIA,
  buttonSavePayment,
  fieldAmount,
  fieldNotePayment,
  keysOfPayment,
  leaveToday,
  deleteMock,
  writeAmount,
  writeNotePayment,
  waitSheetClosed,
  setToday,
  sheetOpen,
  sheetWithAmount,
  JUAN,
  listMock,
  mountDetail,
  showDetailComplete,
  DAD,
  DAD_PAID,
  removePayment,
  registerMock,
  servePayments,
  TEXT,
  TEXT_PAYMENT,
  backFromPaymentSheet,
  ZOE,
  PAYMENTS_OF,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, gestureBack, theSheet, pending, UUID, VIEW_ALL } from './helpers/cards';
import { expectCap } from './helpers/amount';

// Registrar un abono desde el detalle: el botón, la hoja "Pago de deuda", la validación y lo que se envía al guardar
// (criteria/06-abonos.md, CA-RF37-F05 a F13). El backend se simula en el borde del adaptador (lib/api/debts). Hoy es
// el 28 de noviembre de 2026.
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));

const ALL = [BANCOLOMBIA, DAD, DAD_PAID, ZOE, JUAN];
const BUTTON_PAY = 'Registrar abono';
const hasButtonPay = () => screen.queryByRole('button', { name: BUTTON_PAY }) !== null;
const hasAlert = () => screen.queryByRole('alert') !== null;
const tap = (name: string) => fireEvent.press(button(name));
const TODAY_IN_WORDS = 'sábado, 28 de noviembre de 2026';

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue(ALL);
  servePayments();
  pay().mockReset().mockResolvedValue(paymentRegistered());
  removePayment().mockReset();
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Registrar un abono: el botón y la hoja', () => {
  it('CA-RF37-F05 "Registrar abono" abre la hoja "Pago de deuda" con el saldo, el monto vacío, hoy, la nota vacía y "Guardar abono"', async () => {
    await showDetailComplete(DAD);

    await openSheetOfPayment();

    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(screen.getByText('Papá · Saldo $ 550.000')).toBeOnTheScreen();
    expect(screen.getByText('Monto del abono')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('');
    expect(screen.getByPlaceholderText('$ 0,00')).toBeOnTheScreen();
    expect(screen.getByText('Fecha')).toBeOnTheScreen();
    expect(button('Hoy')).toBeSelected();
    expect(screen.getByText(TODAY_IN_WORDS)).toBeOnTheScreen();
    expect(screen.getByText('Nota (opcional)')).toBeOnTheScreen();
    expect(fieldNotePayment()).toHaveDisplayValue('');
    expect(button('Guardar abono')).toBeOnTheScreen();
  });

  it('CA-RF37-F05 abrir la hoja no llama a ningún adaptador y el detalle de atrás queda como estaba', async () => {
    await showDetailComplete(DAD);

    await openSheetOfPayment();

    expect(pay()).not.toHaveBeenCalled();
    expect(removePayment()).not.toHaveBeenCalled();
    expect(listMock()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(screen.getByText(TEXT_PAYMENT.history, VIEW_ALL)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000', VIEW_ALL)).toBeOnTheScreen();
  });

  it('CA-RF37-F05 el botón no está mientras el detalle carga', async () => {
    listMock().mockReturnValue(pending<DebtWithLoans[]>().promise);

    await mountDetail(DAD);

    expect(screen.getByLabelText(TEXT.loadingDetail)).toBeOnTheScreen();
    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si el detalle falló', async () => {
    listMock().mockRejectedValue(new ApiError(500, 'x'));

    await mountDetail(DAD);
    await screen.findByText(TEXT.errorLoad);

    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si la deuda ya no existe', async () => {
    listMock().mockResolvedValue([BANCOLOMBIA]);

    await mountDetail(DAD);
    await screen.findByText(TEXT.isResourceGone);

    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF37-F05 el botón no está si la deuda ya está pagada', async () => {
    await showDetailComplete(DAD_PAID);

    expect(hasButtonPay()).toBe(false);
  });

  it('CA-RF37-F06 "Volver" cierra la hoja sin guardar y deja el detalle como estaba', async () => {
    await sheetWithAmount('100000');
    await writeNotePayment('Cuota de noviembre');

    await fireEvent.press(backFromPaymentSheet());

    await waitSheetClosed();
    expect(pay()).not.toHaveBeenCalled();
    expect(removePayment()).not.toHaveBeenCalled();
    expect(listMock()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(screen.getByText(TEXT_PAYMENT.history)).toBeOnTheScreen();
    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
  });

  it('CA-RF37-F06 al volver a abrir la hoja, el formulario está limpio', async () => {
    await sheetWithAmount('100000');
    await writeNotePayment('Cuota de noviembre');
    await tap('Ayer');
    await fireEvent.press(backFromPaymentSheet());
    await waitSheetClosed();

    await openSheetOfPayment();

    expect(fieldAmount()).toHaveDisplayValue('');
    expect(fieldNotePayment()).toHaveDisplayValue('');
    expect(button('Hoy')).toBeSelected();
    expect(button('Ayer')).not.toBeSelected();
    expect(screen.getByText(TODAY_IN_WORDS)).toBeOnTheScreen();
    expect(hasAlert()).toBe(false);
  });
});

describe('Registrar un abono: los campos', () => {
  it('CA-RF37-F07 el monto se escribe en pesos con puntos de miles y se anuncia como "Monto en pesos"', async () => {
    await sheetWithAmount('');

    await writeAmount('100000');

    expect(fieldAmount()).toHaveDisplayValue('$ 100.000,00');
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
  });

  it('CA-RF37-F07 el campo solo admite dígitos, sin ceros a la izquierda y hasta 999.999.999.999', async () => {
    await sheetWithAmount('');

    await writeAmount('abc');
    expect(fieldAmount()).toHaveDisplayValue('');

    await writeAmount('-3a4b500');
    expect(fieldAmount()).toHaveDisplayValue('$ 345,00');

    // La coma no cuenta: las cifras entran por la derecha (CA-RF06-177, #165)
    await writeAmount('12,5');
    expect(fieldAmount()).toHaveDisplayValue('$ 1,25');

    await writeAmount('0012');
    expect(fieldAmount()).toHaveDisplayValue('$ 12,00');

    await expectCap(fieldAmount);
  });

  it('CA-RF37-F08 "Ayer" queda elegida y la fecha en letras pasa a ser la de ayer', async () => {
    await sheetWithAmount('');

    await tap('Ayer');

    expect(button('Ayer')).toBeSelected();
    expect(button('Hoy')).not.toBeSelected();
    expect(screen.getByText('viernes, 27 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText(TODAY_IN_WORDS)).toBeNull();
  });

  it('CA-RF37-F08 "Otra fecha" muestra el calendario y al tocar un día la fecha en letras pasa a ser esa; "Hoy" vuelve a la de hoy', async () => {
    await sheetWithAmount('');

    await tap('Otra fecha');
    expect(button('Otra fecha')).toBeSelected();
    expect(theSheet().getByLabelText('Mes siguiente')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('domingo, 15 de noviembre de 2026'));

    expect(screen.getByText('domingo, 15 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText(TODAY_IN_WORDS)).toBeNull();

    await tap('Hoy');

    expect(button('Hoy')).toBeSelected();
    expect(screen.getByText(TODAY_IN_WORDS)).toBeOnTheScreen();
    expect(screen.queryByText('domingo, 15 de noviembre de 2026')).toBeNull();
  });

  it('CA-RF37-F08 el calendario no restringe días pasados ni futuros', async () => {
    await sheetWithAmount('');
    await tap('Otra fecha');

    const day = (label: string) => screen.getByLabelText(label);
    expect(day('domingo, 1 de noviembre de 2026')).toBeEnabled();
    expect(day('lunes, 30 de noviembre de 2026')).toBeEnabled();
    await fireEvent.press(day('lunes, 30 de noviembre de 2026'));
    expect(screen.getByText('lunes, 30 de noviembre de 2026')).toBeOnTheScreen();

    await fireEvent.press(theSheet().getByLabelText('Mes siguiente'));
    await fireEvent.press(screen.getByLabelText('martes, 15 de diciembre de 2026'));
    expect(screen.getByText('martes, 15 de diciembre de 2026')).toBeOnTheScreen();
  });

  it('CA-RF37-F09 la nota es opcional y solo conserva los primeros 200 caracteres', async () => {
    await sheetWithAmount('');

    await writeNotePayment('a'.repeat(150) + 'b'.repeat(100));

    expect(fieldNotePayment()).toHaveDisplayValue('a'.repeat(150) + 'b'.repeat(50));
  });
});

// criteria/23-debts-from-register.md, issue #176
describe('Registrar un abono: el medio de pago', () => {
  const METHODS = ['Efectivo', 'Tarjeta débito', 'Transferencia'];

  it('CA-RF37-R16 la hoja ofrece «Método de pago» con «Efectivo» elegido y sin «Tarjeta crédito»', async () => {
    await sheetWithAmount('');

    expect(screen.getByText('Método de pago')).toBeOnTheScreen();
    expect(button('Efectivo')).toBeSelected();
    expect(button('Tarjeta débito')).not.toBeSelected();
    expect(button('Transferencia')).not.toBeSelected();
    expect(screen.queryByRole('button', { name: 'Tarjeta crédito' })).toBeNull();
  });

  it.each([
    ['Efectivo', 'CASH'],
    ['Tarjeta débito', 'DEBIT'],
    ['Transferencia', 'TRANSFER'],
  ])('CA-RF37-R16 con %s se envía paymentMethod %s', async (method, paymentMethod) => {
    await sheetWithAmount('100000');
    await tap(method);

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(paymentSent().paymentMethod).toBe(paymentMethod);
  });

  it('CA-RF37-R16 cambiar el método quita el aviso de error', async () => {
    await sheetWithAmount('');
    await fireEvent.press(buttonSavePayment());
    await screen.findByText(TEXT_PAYMENT.valueEmpty);

    await tap('Transferencia');

    expect(screen.queryByText(TEXT_PAYMENT.valueEmpty)).toBeNull();
    expect(button('Transferencia')).toBeSelected();
  });

  it('CA-RF37-R16 mientras guarda no se puede cambiar', async () => {
    const response = pending<RegisteredDebtPayment>();
    await sheetWithAmount('100000');
    pay().mockReturnValueOnce(response.promise);
    await fireEvent.press(buttonSavePayment());

    await tap('Transferencia');

    expect(button('Efectivo')).toBeSelected();
    expect(button('Transferencia')).not.toBeSelected();
    await act(async () => response.resolvePromise(paymentRegistered()));
  });

  it('CA-RF37-R16 la confirmación de la hoja no ofrece «Registrar otro»', async () => {
    await sheetWithAmount('100000');

    await fireEvent.press(buttonSavePayment());

    await screen.findByText('¡Listo!');
    expect(screen.queryByRole('button', { name: 'Registrar otro' })).toBeNull();
  });

  it('CA-RF37-R16 las listas de préstamos y abonos no muestran el método', async () => {
    listMock().mockResolvedValue([
      { ...DAD, loans: DAD.loans.map((l) => ({ ...l, paymentMethod: 'TRANSFER' })) },
    ]);
    payments().mockResolvedValue(
      PAYMENTS_OF['deuda-papa'].map((p) => ({ ...p, paymentMethod: 'TRANSFER' })),
    );

    await showDetailComplete(DAD);

    expect(screen.getByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(screen.queryByText(/Transferencia|Método/)).toBeNull();
  });
});

describe('Registrar un abono: validación antes de llamar al backend', () => {
  it.each([
    ['vacío', ''],
    ['en cero', '0'],
  ])(
    'CA-RF37-F10 con el monto %s avisa "Escribe un valor mayor que cero." como alerta y no envía nada',
    async (_case, amount) => {
      await sheetWithAmount('');
      await writeAmount(amount);

      await fireEvent.press(buttonSavePayment());

      expect(await screen.findByText(TEXT_PAYMENT.valueEmpty)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT_PAYMENT.valueEmpty);
      expect(pay()).not.toHaveBeenCalled();
      expect(sheetOpen()).toBe(true);
    },
  );

  it.each([
    ['el monto', () => writeAmount('5000')],
    ['la fecha', () => tap('Ayer')],
    ['la nota', () => writeNotePayment('Cuota')],
  ])('CA-RF37-F10 el aviso desaparece al cambiar %s', async (_field, change) => {
    await sheetWithAmount('');
    await fireEvent.press(buttonSavePayment());
    await screen.findByText(TEXT_PAYMENT.valueEmpty);

    await change();

    expect(screen.queryByText(TEXT_PAYMENT.valueEmpty)).toBeNull();
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF37-F10 la app no compara el monto con el saldo: un abono mayor al saldo lo decide el backend', async () => {
    await sheetWithAmount('900000');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(paymentSent().amount).toBe(900000);
  });
});

describe('Registrar un abono: guardar', () => {
  it('CA-RF37-F11 "Guardar abono" envía el abono una sola vez, con una clave UUID y solo el monto, la fecha y el método', async () => {
    await sheetWithAmount('100000');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(pay()).toHaveBeenCalledWith(
      'deuda-papa',
      { amount: 100000, date: '2026-11-28', paymentMethod: 'CASH' },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF37-F11 el monto es un número y el cuerpo no lleva descripcion, tipo, categoriaId ni deudaId', async () => {
    await sheetWithAmount('100000');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    const data = paymentSent();
    expect(typeof data.amount).toBe('number');
    expect(Object.keys(data).sort()).toEqual(['amount', 'date', 'paymentMethod']);
  });

  it('CA-RF37-F11 se guarda en la deuda que se está mirando, no en otra de la misma persona', async () => {
    await sheetWithAmount('10000', JUAN);

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(pay().mock.calls[0][0]).toBe('deuda-juan');
  });

  it('CA-RF37-F12 con "Ayer" y una nota con espacios se envía lo elegido, con la nota sin los espacios de los extremos', async () => {
    await sheetWithAmount('100000');
    await tap('Ayer');
    await writeNotePayment('  Cuota de noviembre  ');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(pay()).toHaveBeenCalledWith(
      'deuda-papa',
      {
        amount: 100000,
        date: '2026-11-27',
        paymentMethod: 'CASH',
        description: 'Cuota de noviembre',
      },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF37-F12 con otra fecha elegida en el calendario (el 15 de noviembre) la fecha es 2026-11-15', async () => {
    await sheetWithAmount('100000');
    await tap('Otra fecha');
    await fireEvent.press(screen.getByLabelText('domingo, 15 de noviembre de 2026'));

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(paymentSent().date).toBe('2026-11-15');
  });

  it('CA-RF37-F12 con una nota de solo espacios no se envía descripcion', async () => {
    await sheetWithAmount('100000');
    await writeNotePayment('     ');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(pay()).toHaveBeenCalledTimes(1));
    expect(Object.keys(paymentSent()).sort()).toEqual(['amount', 'date', 'paymentMethod']);
  });

  it('CA-RF37-F13 mientras guarda, el botón muestra un indicador en lugar de su texto, no se puede tocar y la hoja sigue abierta con lo escrito', async () => {
    const response = pending<RegisteredDebtPayment>();
    await sheetWithAmount('100000');
    await writeNotePayment('Cuota');
    pay().mockReturnValueOnce(response.promise);
    const save = buttonSavePayment();

    await fireEvent.press(save);

    expect(screen.queryByText('Guardar abono')).toBeNull();
    expect(save).toBeDisabled();
    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 100.000,00');
    expect(fieldNotePayment()).toHaveDisplayValue('Cuota');
    await act(async () => response.resolvePromise(paymentRegistered()));
  });

  it('CA-RF37-F13 dos toques seguidos en "Guardar abono" llaman una sola vez, con una sola clave', async () => {
    const response = pending<RegisteredDebtPayment>();
    await sheetWithAmount('100000');
    pay().mockReturnValueOnce(response.promise);
    const save = buttonSavePayment();

    await fireEvent.press(save);
    await fireEvent.press(save);

    expect(pay()).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise(paymentRegistered()));
    expect(pay()).toHaveBeenCalledTimes(1);
    expect(keysOfPayment()).toHaveLength(1);
  });

  it('CA-RF37-F13 mientras el guardado está en vuelo, "Volver" y el gesto de atrás no cierran la hoja', async () => {
    const response = pending<RegisteredDebtPayment>();
    await sheetWithAmount('100000');
    pay().mockReturnValueOnce(response.promise);
    await fireEvent.press(buttonSavePayment());

    await fireEvent.press(backFromPaymentSheet());
    await gestureBack();

    expect(sheetOpen()).toBe(true);
    expect(screen.getByText('Pago de deuda')).toBeOnTheScreen();
    expect(fieldAmount()).toHaveDisplayValue('$ 100.000,00');

    await act(async () => response.resolvePromise(paymentRegistered()));

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(pay()).toHaveBeenCalledTimes(1);
  });
});
