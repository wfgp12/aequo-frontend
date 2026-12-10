import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { withCode } from './helpers/errors';
import {
  PAYMENT_NOV,
  PAYMENT_OCT,
  payments,
  leaveToday,
  deleteMock,
  setToday,
  JUAN,
  listMock,
  mountDetail,
  DAD,
  flat,
  removePayment,
  TEXT,
  timesThatReturned,
} from './helpers/loans';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, NETWORK, VIEW_ALL } from './helpers/cards';

// Eliminar un monto prestado (criterios/06-prestamos.md, CA-RF34-F22 a F26; criterios/06-abonos.md, CA-RF34-F30 y
// F31). El backend se simula en el borde del adaptador con una lista en memoria. Para que el backend deje eliminar un
// préstamo la deuda no puede tener abonos, así que aquí `listDebtPayments` entrega `[]` (salvo en F30 y en una de F31).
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

const OF_RENT = 'Eliminar el préstamo de $ 200.000, 20 de septiembre de 2026';
const OF_AUGUST = 'Eliminar el préstamo de $ 500.000, 15 de agosto de 2026';
const OF_JUAN = 'Eliminar el préstamo de $ 300.000, 5 de julio de 2026';
const DETAIL =
  'Se quitará el préstamo de $ 200.000 (20 de septiembre de 2026) y su movimiento. Esta acción no se puede deshacer.';
const IS_THE_SINGLE = /Es el único, así que Juan saldrá de tus préstamos\./;

const dialogOpen = () => screen.queryByText(TEXT.titleDialog) !== null;

/** Lo que el servidor tiene: lo que se elimina deja de venir en la siguiente consulta. */
let server: DebtWithLoans[] = [];
function removeMock(loanId: string) {
  server = server
    .map((d) => ({ ...d, loans: d.loans.filter((p) => p.id !== loanId) }))
    .filter((d) => d.loans.length > 0);
}

async function openDialog(debt: DebtWithLoans = DAD, name = OF_RENT) {
  await mountDetail(debt);
  await fireEvent.press(await screen.findByRole('button', { name: name }));
  await screen.findByText(TEXT.titleDialog);
}
// Las filas de detrás también dicen "Eliminar": el del diálogo se busca dentro del diálogo
const deleteOfDialog = () => theSheet().getByRole('button', { name: 'Eliminar' });
const confirm = () => fireEvent.press(deleteOfDialog());

beforeEach(() => {
  setToday();
  resetRouter();
  server = [DAD, JUAN];
  payments().mockReset().mockResolvedValue([]);
  listMock()
    .mockReset()
    .mockImplementation(async () => server);
  deleteMock()
    .mockReset()
    .mockImplementation(async (_debtId, loanId) => removeMock(loanId));
});
afterEach(() => leaveToday());

describe('Eliminar un monto: la confirmación', () => {
  it('CA-RF34-F22 pide confirmación sin llamar todavía al backend', async () => {
    await openDialog();

    expect(screen.getByText(DETAIL)).toBeOnTheScreen();
    expect(screen.queryByText(/Es el único/)).toBeNull();
    expect(button('Cancelar')).toBeOnTheScreen();
    expect(deleteOfDialog()).toBeOnTheScreen();
    expect(deleteMock()).not.toHaveBeenCalled();
  });

  it('CA-RF34-F22 "Cancelar" cierra el diálogo sin eliminar nada', async () => {
    await openDialog();

    await fireEvent.press(button('Cancelar'));

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).not.toHaveBeenCalled();
    expect(button(OF_RENT)).toBeOnTheScreen();
  });

  it('CA-RF34-F23 confirmar elimina solo ese monto, cierra el diálogo y vuelve a pedir el detalle', async () => {
    await openDialog();

    await confirm();

    await waitFor(() => expect(dialogOpen()).toBe(false));
    expect(deleteMock()).toHaveBeenCalledTimes(1);
    expect(deleteMock()).toHaveBeenCalledWith('deuda-papa', 'p-arriendo');
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(button(OF_AUGUST)).toBeOnTheScreen();
    expect(timesThatReturned()).toBe(0);
  });

  it('CA-RF34-F23 mientras elimina muestra un indicador y el doble toque no repite', async () => {
    const response = pending<void>();
    deleteMock().mockReturnValue(response.promise);
    await openDialog();
    const buttonDelete = deleteOfDialog();

    await fireEvent.press(buttonDelete);
    await fireEvent.press(buttonDelete);

    expect(deleteMock()).toHaveBeenCalledTimes(1);
    expect(theSheet().getByText(TEXT.titleDialog)).toBeOnTheScreen();
    expect(theSheet().queryByText('Eliminar')).toBeNull();
    expect(buttonDelete).toBeDisabled();

    await act(async () => response.resolvePromise());

    await waitFor(() => expect(dialogOpen()).toBe(false));
  });

  it('CA-RF34-F24 si es el único monto, lo advierte y al confirmar regresa a "Mis préstamos"', async () => {
    await openDialog(JUAN, OF_JUAN);

    expect(screen.getByText(IS_THE_SINGLE)).toBeOnTheScreen();
    expect(screen.getByText(/Se quitará el préstamo de \$ 300\.000/)).toBeOnTheScreen();
    expect(timesThatReturned()).toBe(0);

    await confirm();

    await waitFor(() => expect(timesThatReturned()).toBe(1));
    expect(deleteMock()).toHaveBeenCalledWith('deuda-juan', 'p-juan');
  });
});

describe('Eliminar un monto: si ya no existe', () => {
  const noFound = (code: string) => withCode(404, code);

  it.each(['DEBT_NOT_FOUND', 'LOAN_NOT_FOUND'])(
    'CA-RF34-F25 con %s cierra el diálogo sin aviso y vuelve a pedir el detalle',
    async (code) => {
      deleteMock().mockImplementation(async () => {
        removeMock('p-arriendo');
        throw noFound(code);
      });
      await openDialog();

      await confirm();

      await waitFor(() => expect(dialogOpen()).toBe(false));
      await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
      expect(listMock()).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it.each(['DEBT_NOT_FOUND', 'LOAN_NOT_FOUND'])(
    'CA-RF34-F25 con %s en el único monto regresa a "Mis préstamos" sin aviso',
    async (code) => {
      deleteMock().mockRejectedValue(noFound(code));
      await openDialog(JUAN, OF_JUAN);

      await confirm();

      await waitFor(() => expect(timesThatReturned()).toBe(1));
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});

describe('Eliminar un monto: errores', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['500', new ApiError(500, 'Internal server error'), TEXT.errorDelete],
  ])(
    'CA-RF34-F26 %s: el diálogo sigue abierto, el monto sigue ahí y lo explica',
    async (_case, failure, message) => {
      deleteMock().mockRejectedValue(failure);
      await openDialog();

      await confirm();

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(dialogOpen()).toBe(true);
      expect(flat()).not.toContain(failure.message);
      expect(screen.getByText('Para el arriendo', VIEW_ALL)).toBeTruthy();
      expect(timesThatReturned()).toBe(0);
    },
  );
});

describe('Eliminar un monto: la deuda tiene abonos', () => {
  const WITH_PAYMENTS = withCode(
    409,
    'DEBT_HAS_PAYMENTS',
    'No puedes eliminar un préstamo de una deuda con abonos',
    'Elimina primero sus abonos',
  );

  it.each([
    ['uno de varios montos', DAD, OF_RENT],
    ['el único monto', JUAN, OF_JUAN],
  ])(
    'CA-RF34-F30 con abonos, eliminar %s da 409 y dice qué hacer, sin el mensaje del backend',
    async (_case, debt, name) => {
      deleteMock().mockRejectedValue(WITH_PAYMENTS);
      payments().mockResolvedValue([PAYMENT_NOV]);
      await openDialog(debt, name);

      await confirm();

      expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.withPayments);
      expect(dialogOpen()).toBe(true);
      expect(flat()).not.toContain('No puedes eliminar un préstamo de una deuda con abonos');
      expect(
        screen.getByText(debt === DAD ? 'Para el arriendo' : 'Préstamo recibido', VIEW_ALL),
      ).toBeTruthy();
      expect(timesThatReturned()).toBe(0);
    },
  );

  it('CA-RF34-F30 tras cancelar y eliminar sus abonos, eliminar el préstamo vuelve a funcionar', async () => {
    let withPayments = [PAYMENT_NOV, PAYMENT_OCT];
    payments().mockImplementation(async () => withPayments);
    removePayment().mockImplementation(async (_debtId, paymentId) => {
      withPayments = withPayments.filter((a) => a.id !== paymentId);
    });
    deleteMock().mockImplementation(async (_debtId, loanId) => {
      if (withPayments.length > 0) throw WITH_PAYMENTS;
      removeMock(loanId);
    });
    await openDialog();
    await confirm();
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT.withPayments);
    await fireEvent.press(button('Cancelar'));
    await waitFor(() => expect(dialogOpen()).toBe(false));
    // Los abonos se eliminan desde el mismo detalle
    for (const [paymentId, amount, date] of [
      ['abono-nov', '100.000', '15 de noviembre de 2026'],
      ['abono-oct', '50.000', '20 de octubre de 2026'],
    ]) {
      await fireEvent.press(button(`Eliminar el abono de $ ${amount}, ${date}`));
      await fireEvent.press(theSheet().getByRole('button', { name: 'Eliminar' }));
      await waitFor(() => expect(removePayment()).toHaveBeenCalledWith('deuda-papa', paymentId));
      await waitFor(() => expect(screen.queryByText('¿Eliminar este abono?')).toBeNull());
    }

    await fireEvent.press(button(OF_RENT));
    await screen.findByText(TEXT.titleDialog);
    await confirm();

    await waitFor(() => expect(dialogOpen()).toBe(false));
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Eliminar un monto: el detalle vuelve a pedir la deuda y sus abonos', () => {
  it('CA-RF34-F31 tras eliminar un monto (no el único) se vuelven a pedir la deuda y sus abonos, una vez cada una', async () => {
    await openDialog();
    expect(payments()).toHaveBeenCalledTimes(1);

    await confirm();

    await waitFor(() => expect(dialogOpen()).toBe(false));
    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(payments()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Para el arriendo')).toBeNull());
    await act(async () => {});
    expect(listMock()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenCalledTimes(2);
    expect(payments()).toHaveBeenLastCalledWith('deuda-papa');
  });

  it('CA-RF34-F31 con un 404 PRESTAMO_NO_ENCONTRADO también se vuelven a pedir las dos', async () => {
    deleteMock().mockImplementation(async () => {
      removeMock('p-arriendo');
      throw withCode(404, 'LOAN_NOT_FOUND');
    });
    await openDialog();

    await confirm();

    await waitFor(() => expect(listMock()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(payments()).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(dialogOpen()).toBe(false));
  });

  it('CA-RF34-F31 muestra los abonos que respondan al volver a pedirlos (por ejemplo, uno hecho desde otro dispositivo)', async () => {
    await openDialog();
    payments().mockResolvedValue([PAYMENT_NOV]);

    await confirm();

    expect(await screen.findByText('Cuota de noviembre')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Eliminar el abono de $ 100.000, 15 de noviembre de 2026',
      }),
    ).toBeOnTheScreen();
  });

  it('CA-RF34-F31 si alguna de las dos consultas falla, ve el aviso con "Reintentar" y "Reintentar" no vuelve a eliminar', async () => {
    await openDialog();
    payments().mockRejectedValueOnce(new NetworkError());

    await confirm();

    expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
    expect(dialogOpen()).toBe(false);
    expect(button('Reintentar')).toBeOnTheScreen();
    expect(flat()).not.toMatch(
      /Para el arriendo|Préstamo recibido|HISTORIAL|LO QUE TE HAN PRESTADO/,
    );

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByText('Préstamo recibido')).toBeOnTheScreen();
    expect(listMock()).toHaveBeenCalledTimes(3);
    expect(payments()).toHaveBeenCalledTimes(3);
    expect(deleteMock()).toHaveBeenCalledTimes(1);
  });

  it('CA-RF34-F31 si era el único monto la deuda ya no existe: regresa a "Mis préstamos" y no pide nada más de esa deuda', async () => {
    await openDialog(JUAN, OF_JUAN);
    expect(payments()).toHaveBeenCalledTimes(1);

    await confirm();

    await waitFor(() => expect(timesThatReturned()).toBe(1));
    await act(async () => {});
    expect(payments()).toHaveBeenCalledTimes(1);
    expect(payments()).toHaveBeenCalledWith('deuda-juan');
  });
});
