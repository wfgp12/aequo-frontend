import { NetworkError } from '@/lib/api/client';
import { fireEvent, screen } from '@testing-library/react-native';
import { expectNoDoubtAfter, CODES_AND_JARGON, withCode } from './helpers/errors';
import {
  PAYMENT_YESTERDAY,
  PAYMENT_OCT,
  pay,
  paymentRegistered,
  payments,
  openSheetOfPayment,
  BANCOLOMBIA,
  buttonSavePayment,
  fetchDebtsMock,
  leaveToday,
  deleteMock,
  setToday,
  saveAndConfirm,
  sheetWithAmount,
  JUAN,
  listMock,
  mountDetail,
  mountList,
  showDetailComplete,
  DAD,
  DAD_PAID,
  flat,
  removePayment,
  registerMock,
  summary,
  servePayments,
  TEXT,
  TEXT_PAYMENT,
  ZOE,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet } from './helpers/cards';
import { expectInWindow, dismissWindow } from './helpers/feedback';

// Lenguaje y accesibilidad de lo nuevo de los abonos (criteria/06-abonos.md, CA-RF37-F24 y F25). El backend se simula
// en el borde del adaptador (lib/api/debts). Hoy es el 28 de noviembre de 2026.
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
const OF_OCTOBER = 'Eliminar el abono de $ 50.000, 20 de octubre de 2026';

// Palabras sueltas que el usuario nunca debe leer (un monto como "$ 1.409.000" no cuenta como un "409")
const TECHNICAL =
  /\b(DEBT_PAYMENT|DEBT_SETTLED|saldada|settled|idempotencia|payload|NaN|undefined|null|amortización|capital|cuotas)\b|E\.A\.|Deuda no encontrada|Abono no encontrado|La deuda ya está saldada/i;

function withoutJargon() {
  expect(flat()).not.toMatch(TECHNICAL);
  expect(flat()).not.toMatch(CODES_AND_JARGON);
  expect(screen.queryByRole('progressbar')).toBeNull();
}

beforeEach(() => {
  setToday();
  resetRouter();
  listMock().mockReset().mockResolvedValue(ALL);
  fetchDebtsMock().mockReset().mockResolvedValue(summary(ALL, 1570000));
  servePayments();
  payments().mockResolvedValue([PAYMENT_OCT, PAYMENT_YESTERDAY]);
  pay().mockReset().mockResolvedValue(paymentRegistered());
  removePayment().mockReset();
  registerMock().mockReset();
  deleteMock().mockReset();
});
afterEach(() => leaveToday());

describe('Abonos: accesibilidad', () => {
  it('CA-RF37-F24 en el detalle, "Registrar abono" y cada "Eliminar el abono de…" se anuncian como botones', async () => {
    await showDetailComplete(DAD);

    expect(screen.getByRole('button', { name: 'Registrar abono' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: OF_OCTOBER })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Eliminar el abono de \$ 30\.000, / }),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 cada fila del historial y el resumen se anuncian como una sola frase con sus cifras', async () => {
    await showDetailComplete(DAD);

    expect(screen.getByLabelText('Saldo pendiente, $ 550.000')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Abono a deuda, 20 de octubre de 2026, $ 50.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en la lista, cada fila anuncia su saldo en la misma frase', async () => {
    await mountList();

    expect(
      await screen.findByLabelText('Papá, Sin interés · 2 préstamos, Saldo $ 550.000'),
    ).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en la hoja, los botones, los campos y la fecha elegida se anuncian bien', async () => {
    await showDetailComplete(DAD);
    await openSheetOfPayment();

    expect(button('Guardar abono')).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota')).toBeOnTheScreen();
    expect(button('Hoy')).toBeSelected();
    expect(button('Ayer')).not.toBeSelected();
    expect(button('Otra fecha')).not.toBeSelected();

    await fireEvent.press(button('Ayer'));

    expect(button('Ayer')).toBeSelected();
    expect(button('Hoy')).not.toBeSelected();
  });

  it('CA-RF37-F24 el aviso de la hoja se anuncia como alerta', async () => {
    await showDetailComplete(DAD);
    await openSheetOfPayment();

    await fireEvent.press(buttonSavePayment());

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_PAYMENT.valueEmpty);
  });

  it('CA-RF37-F24 en la confirmación, "Listo" y "Volver" se anuncian como botones', async () => {
    await sheetWithAmount('100000');
    await saveAndConfirm();

    expect(button('Listo')).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  it('CA-RF37-F24 en el diálogo de eliminar, "Cancelar" y "Eliminar" se anuncian como botones y el error como alerta', async () => {
    removePayment().mockRejectedValueOnce(new NetworkError());
    await showDetailComplete(DAD);
    await fireEvent.press(screen.getByRole('button', { name: OF_OCTOBER }));
    await screen.findByText(TEXT_PAYMENT.titleDialog);

    expect(button('Cancelar')).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Eliminar' })).toBeOnTheScreen();

    await fireEvent.press(theSheet().getByRole('button', { name: 'Eliminar' }));

    await expectInWindow(
      'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    );
  });
});

describe('Abonos: lenguaje cotidiano', () => {
  it('CA-RF37-F25 la lista con el total y los saldos no tiene términos técnicos ni cuotas', async () => {
    await mountList();
    await screen.findByText('Debes en total');

    withoutJargon();
  });

  it.each([
    ['con abonos', DAD],
    ['con saldo a favor', ZOE],
    ['pagada', DAD_PAID],
  ])('CA-RF37-F25 el detalle de una deuda %s no tiene términos técnicos', async (_case, debt) => {
    await showDetailComplete(debt);

    withoutJargon();
  });

  it('CA-RF37-F25 la hoja y la validación no tienen términos técnicos', async () => {
    await showDetailComplete(DAD);
    await openSheetOfPayment();
    withoutJargon();

    await fireEvent.press(buttonSavePayment());
    await screen.findByRole('alert');
    withoutJargon();
  });

  it.each([
    ['saldada', paymentRegistered(550000, { settled: true, balance: 0, paid: 700000 })],
    ['con saldo', paymentRegistered(100000)],
  ])('CA-RF37-F25 la confirmación (%s) no tiene términos técnicos', async (_case, response) => {
    pay().mockResolvedValue(response);
    await sheetWithAmount('100000');

    await saveAndConfirm();

    withoutJargon();
  });

  it.each([
    [
      'DEBT_PAYMENT_EXCEEDS_BALANCE',
      409,
      'El abono supera el saldo de la deuda',
      'Abona como máximo el saldo pendiente',
    ],
    ['DEBT_SETTLED', 409, 'La deuda ya está saldada', 'No necesita más abonos'],
    ['DEBT_NOT_FOUND', 404, 'Deuda no encontrada', 'Revisa que el préstamo exista'],
    ['IDEMPOTENCY_IN_PROGRESS', 409, 'Solicitud en proceso', 'Reintenta en unos segundos'],
    ['VALIDATION_ERROR', 400, 'monto must be a positive number', 'Revisa los datos marcados'],
  ])(
    'CA-RF37-F25 el aviso de %s no muestra lo que manda el backend ni términos técnicos',
    async (code, status, message, action) => {
      pay().mockRejectedValueOnce(withCode(status, code, message, action));
      await sheetWithAmount('100000');

      await fireEvent.press(buttonSavePayment());
      await screen.findAllByRole('alert');
      await dismissWindow();
      expectNoDoubtAfter(withCode(status, code, message, action));

      expect(flat()).not.toContain(message);
      expect(flat()).not.toContain(action);
      withoutJargon();
    },
  );

  it('CA-RF37-F25 el diálogo de eliminar un abono y su error no tienen términos técnicos', async () => {
    removePayment().mockRejectedValueOnce(
      withCode(409, 'DEBT_ALREADY_ACTIVE', 'Ya existe una deuda activa', 'Salda la otra'),
    );
    await showDetailComplete(DAD);
    await fireEvent.press(screen.getByRole('button', { name: OF_OCTOBER }));
    await screen.findByText(TEXT_PAYMENT.titleDialog);
    await dismissWindow();
    withoutJargon();

    await fireEvent.press(theSheet().getByRole('button', { name: 'Eliminar' }));
    await screen.findByRole('alert');

    expect(flat()).not.toContain('Ya existe una deuda activa');
    withoutJargon();
  });

  it('CA-RF37-F25 el detalle sin abonos no tiene términos técnicos', async () => {
    payments().mockResolvedValue([]);

    await showDetailComplete(JUAN);

    expect(screen.getByText(TEXT_PAYMENT.withoutPayments)).toBeOnTheScreen();
    withoutJargon();
  });

  it('CA-RF37-F25 el aviso de carga del detalle no muestra lo que manda el backend ni términos técnicos', async () => {
    payments().mockRejectedValue(
      withCode(500, 'INTERNAL_ERROR', 'Internal server error', 'Inténtalo más tarde'),
    );

    await mountDetail();

    expect(await screen.findByText(TEXT.errorLoad)).toBeOnTheScreen();
    expect(flat()).not.toContain('Internal server error');
    withoutJargon();
  });
});
