import Transactions from '@/app/transactions';
import type { Category } from '@/lib/api/categories';
import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import {
  updateTransaction,
  deleteTransaction,
  listTransactions,
  type ListedTransaction,
} from '@/lib/api/transactions';
import { longDate } from '@/lib/utils/dates';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import {
  WITH_GENERAL_TEXT,
  withCode,
  unknown,
  httpError,
  MESSAGE_AND_ACTION,
  routeNotFound,
} from './helpers/errors';

// Edición y eliminación de un movimiento (criteria/02-registro-edicion-eliminacion.md).
// Se simula el backend en el borde de los adaptadores con un servidor en memoria: así las pruebas solo miran
// lo que ve el usuario, sin importar si la lista se recarga o se actualiza la fila.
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

/** Servidor en memoria: lo que la pantalla guarda o elimina es lo que la lista vuelve a mostrar. */
let server: ListedTransaction[];

function sorted() {
  return [...server].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function pending<T>() {
  let resolvePromise!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolvePromise = r));
  return { promise, resolvePromise };
}

const VIEW_ALL = { includeHiddenElements: true };
// Cambió con el paquete 5.2.4 (criteria/05-compra-con-tarjeta.md, decisión G2): la tarjeta ya se registra desde el egreso
const NOTICE_CARD =
  'Las compras con tarjeta de crédito se registran desde «Registrar egreso». Aquí elige otro método.';
const NETWORK = 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';

// Los campos pueden reutilizar los componentes del registro ("Monto en pesos", "Nota") o llevar el nombre del diseño
const fieldValue = () => screen.getByLabelText(/^(Valor|Monto en pesos)$/);
const fieldNote = () => screen.getByLabelText(/^(Descripción \(opcional\)|Nota)$/);
const fieldCategory = () => screen.getByLabelText(/^Categoría/);
const fieldMethod = () => screen.getByLabelText(/^Método de pago/);
const fieldDate = () => screen.getByLabelText(/^Fecha/);

async function openEdit(title = 'Almuerzo') {
  await fireEvent.press(await screen.findByText(title));
  await screen.findByText('Editar movimiento');
}

/** Lo que se le envió al backend, tal como viaja por la red (sin claves undefined). */
function changesSent(call = 0) {
  return JSON.parse(JSON.stringify(updateMock.mock.calls[call][1]));
}

async function sheetClosed() {
  await waitFor(() => expect(screen.queryByText('Editar movimiento')).toBeNull());
}

describe('Movimientos: editar y eliminar', () => {
  beforeEach(() => {
    server = [
      transaction(),
      transaction({
        id: 't-b',
        amount: 12000,
        description: '',
        paymentMethod: 'CASH',
        categoryId: 'c2',
        category: byId('c2'),
      }),
    ];
    listMock.mockReset().mockImplementation(async () => ({
      items: sorted().map((m) => ({ ...m })),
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

  describe('abrir la hoja de edición', () => {
    it('CA-RF08-01 tocar un movimiento abre "Editar movimiento" con todos sus datos', async () => {
      await render(<Transactions />);

      await openEdit();

      expect(screen.getByLabelText('Egreso')).toBeSelected();
      expect(fieldValue().props.value).toBe('$ 45.000,00');
      expect(screen.getByText('Alimentación')).toBeOnTheScreen();
      expect(screen.getByText('Tarjeta débito')).toBeOnTheScreen();
      expect(screen.getByText('17/09/2026')).toBeOnTheScreen();
      expect(fieldNote().props.value).toBe('Almuerzo');
    });

    it('CA-RF08-02 muestra todos los campos a la vez, con "Guardar cambios" y "Eliminar movimiento"', async () => {
      await render(<Transactions />);

      await openEdit();

      expect(screen.getByLabelText('Ingreso')).toBeOnTheScreen();
      expect(screen.getByLabelText('Egreso')).toBeOnTheScreen();
      expect(fieldValue()).toBeOnTheScreen();
      expect(fieldCategory()).toBeOnTheScreen();
      expect(fieldMethod()).toBeOnTheScreen();
      expect(fieldDate()).toBeOnTheScreen();
      expect(fieldNote()).toBeOnTheScreen();
      expect(screen.getByText('Guardar cambios')).toBeOnTheScreen();
      expect(screen.getByText('Eliminar movimiento')).toBeOnTheScreen();
    });

    it('CA-RF08-03 cerrar con la ✕ no guarda nada, ni con cambios escritos', async () => {
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '9999900');

      await fireEvent.press(screen.getByLabelText('Cerrar'));

      await sheetClosed();
      expect(updateMock).not.toHaveBeenCalled();
      expect(deleteMock).not.toHaveBeenCalled();
      expect(screen.getByText('− $ 45.000')).toBeOnTheScreen();
    });
  });

  describe('guardar cambios', () => {
    it('CA-RF08-04 solo envía lo que cambió', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.changeText(fieldValue(), '5000000');
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(updateMock.mock.calls[0][0]).toBe('t-a');
      expect(changesSent()).toEqual({ amount: 50000 });
    });

    it('CA-RF08-05 al guardar la hoja se cierra y la lista muestra el valor nuevo, sin duplicar', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.changeText(fieldValue(), '5000000');
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await sheetClosed();
      expect(await screen.findByText('− $ 50.000')).toBeOnTheScreen();
      expect(screen.queryByText('− $ 45.000')).toBeNull();
      expect(screen.getAllByText('Almuerzo')).toHaveLength(1);
    });

    it('CA-RF08-06 cambiar la fecha envía la fecha elegida y reubica el movimiento en su día', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(fieldDate());
      await fireEvent.press(screen.getByLabelText(longDate('2026-09-14')));
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(changesSent()).toEqual({ date: '2026-09-14' });
      await sheetClosed();
      expect(await screen.findByText('LUNES 14 SEP')).toBeOnTheScreen();
      expect(screen.getByText('JUEVES 17 SEP')).toBeOnTheScreen();
    });

    it('CA-RF08-07 vaciar la nota envía texto vacío y la fila pasa a titularse con la categoría', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.changeText(fieldNote(), '');
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(changesSent()).toEqual({ description: '' });
      await sheetClosed();
      await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
      expect(screen.getByText('Alimentación')).toBeOnTheScreen();
    });

    it('CA-RF08-08 sin cambios no llama al backend y cierra la hoja', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(screen.getByText('Guardar cambios'));

      await sheetClosed();
      expect(updateMock).not.toHaveBeenCalled();
    });

    it('CA-RF08-09 un valor en cero deja "Guardar cambios" deshabilitado y no envía nada', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.changeText(fieldValue(), '');

      expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
      await fireEvent.press(screen.getByText('Guardar cambios'));
      expect(updateMock).not.toHaveBeenCalled();
      expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
    });

    it('CA-RF08-10 el método de pago ofrece las opciones del registro y la tarjeta de crédito avisa', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(fieldMethod());
      expect(screen.getByLabelText('Efectivo')).toBeOnTheScreen();
      expect(screen.getByLabelText('Transferencia')).toBeOnTheScreen();

      await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));
      expect(screen.getByText(NOTICE_CARD)).toBeOnTheScreen();
      expect(updateMock).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByLabelText('Transferencia'));
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(changesSent()).toEqual({ paymentMethod: 'TRANSFER' });
    });

    it('CA-RF08-27 tocar "Tarjeta crédito" no impide guardar el resto: el método queda y el aviso se va al cerrar la lista', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.changeText(fieldNote(), 'Almuerzo con amigos');
      await fireEvent.press(fieldMethod());
      await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));
      expect(screen.getByText(NOTICE_CARD)).toBeOnTheScreen();

      await fireEvent.press(fieldMethod());
      expect(screen.queryByText(NOTICE_CARD)).toBeNull();

      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(changesSent()).toEqual({ description: 'Almuerzo con amigos' });
      await sheetClosed();
      expect(await screen.findByText('Almuerzo con amigos')).toBeOnTheScreen();
      expect(screen.getByText('Alimentación · Tarjeta débito')).toBeOnTheScreen();
    });

    it('CA-RF08-27 si solo tocó "Tarjeta crédito" no hay cambios: Guardar no llama al backend y cierra la hoja', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(fieldMethod());
      await fireEvent.press(screen.getByLabelText('Tarjeta crédito'));
      await fireEvent.press(fieldMethod());
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await sheetClosed();
      expect(updateMock).not.toHaveBeenCalled();
    });
  });

  describe('cambiar el tipo', () => {
    it('CA-RF08-11 al pasar a ingreso la categoría queda sin elegir y solo ofrece las de ingreso', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(screen.getByLabelText('Ingreso'));

      expect(screen.queryByText('Alimentación')).toBeNull();
      await fireEvent.press(screen.getByText('Guardar cambios'));
      expect(updateMock).not.toHaveBeenCalled();
      expect(screen.getByText('Elige una categoría de ingreso para guardar.')).toBeOnTheScreen();

      await fireEvent.press(fieldCategory());
      expect(await screen.findByLabelText('Otros ingresos')).toBeOnTheScreen();
      expect(screen.queryByLabelText('Alimentación')).toBeNull();
      expect(screen.queryByLabelText('Transporte')).toBeNull();
    });

    it('CA-RF08-12 con la categoría nueva envía tipo y categoría, y la lista lo muestra como ingreso', async () => {
      await render(<Transactions />);
      await openEdit();

      await fireEvent.press(screen.getByLabelText('Ingreso'));
      await fireEvent.press(fieldCategory());
      await fireEvent.press(await screen.findByLabelText('Otros ingresos'));
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
      expect(changesSent()).toEqual({ type: 'INCOME', categoryId: 'c9' });
      await sheetClosed();
      expect(await screen.findByText('+ $ 45.000')).toBeOnTheScreen();
      expect(screen.queryByText('− $ 45.000')).toBeNull();
    });
  });

  describe('carga y errores al guardar', () => {
    it('CA-RF08-13 dos toques seguidos en "Guardar cambios" envían una sola solicitud y muestran un indicador', async () => {
      const response = pending<never>();
      updateMock.mockReturnValueOnce(response.promise);
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');
      const save = screen.getByText('Guardar cambios');

      await fireEvent.press(save);
      await fireEvent.press(save);

      expect(updateMock).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Guardar cambios')).toBeNull();
      await act(async () => response.resolvePromise(server[0] as never));
    });

    it('CA-RF08-14 sin conexión avisa, conserva lo escrito y reintenta al volver a guardar', async () => {
      updateMock.mockRejectedValueOnce(new NetworkError());
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');

      await fireEvent.press(screen.getByText('Guardar cambios'));

      expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
      expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
      expect(fieldValue().props.value).toBe('$ 50.000,00');

      await fireEvent.press(screen.getByText('Guardar cambios'));

      await sheetClosed();
      expect(updateMock).toHaveBeenCalledTimes(2);
      expect(await screen.findByText('− $ 50.000')).toBeOnTheScreen();
      expect(screen.queryByText(NETWORK)).toBeNull();
    });

    it.each([400, 500])(
      'CA-RF08-15 ante un %s muestra el mensaje general y conserva todo',
      async (status) => {
        updateMock.mockRejectedValueOnce(new ApiError(status, 'x'));
        await render(<Transactions />);
        await openEdit();
        await fireEvent.changeText(fieldValue(), '5000000');

        await fireEvent.press(screen.getByText('Guardar cambios'));

        expect(
          await screen.findByText(
            'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.',
          ),
        ).toBeOnTheScreen();
        expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
        expect(fieldValue().props.value).toBe('$ 50.000,00');
      },
    );

    it('CA-RF08-16 si el movimiento ya no existe (404) avisa y la lista deja de mostrarlo al cerrar', async () => {
      updateMock.mockImplementationOnce(async () => {
        server = server.filter((m) => m.id !== 't-a');
        throw new ApiError(404, 'No se encontró la transacción');
      });
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');

      await fireEvent.press(screen.getByText('Guardar cambios'));

      expect(await screen.findByText('Este movimiento ya no existe.')).toBeOnTheScreen();
      await fireEvent.press(screen.getByLabelText('Cerrar'));
      await sheetClosed();
      await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
      expect(screen.getByText('Transporte')).toBeOnTheScreen();
    });

    it('CA-RF08-17 si lo generó otro módulo (409) explica que no se puede cambiar aquí', async () => {
      updateMock.mockRejectedValueOnce(new ApiError(409, 'Esta transacción la genera otro módulo'));
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');

      await fireEvent.press(screen.getByText('Guardar cambios'));

      expect(
        await screen.findByText(
          'Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
    });
  });

  describe('eliminar con confirmación', () => {
    async function openConfirmation() {
      await render(<Transactions />);
      await openEdit();
      await fireEvent.press(screen.getByText('Eliminar movimiento'));
      await screen.findByText('¿Eliminar este movimiento?');
    }

    it('CA-RF08-18 "Eliminar movimiento" pide confirmar y todavía no borra nada', async () => {
      await openConfirmation();

      expect(
        screen.getByText(/Almuerzo · \$ 45\.000 · 17 sep\. Esta acción no se puede deshacer\./),
      ).toBeOnTheScreen();
      expect(screen.getByText('Cancelar')).toBeOnTheScreen();
      expect(screen.getByText('Eliminar')).toBeOnTheScreen();
      expect(deleteMock).not.toHaveBeenCalled();
    });

    it('CA-RF08-19 "Cancelar" cierra el diálogo y deja la hoja y el movimiento como estaban', async () => {
      await openConfirmation();

      await fireEvent.press(screen.getByText('Cancelar'));

      await waitFor(() => expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull());
      expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
      expect(fieldValue().props.value).toBe('$ 45.000,00');
      expect(deleteMock).not.toHaveBeenCalled();
    });

    it('CA-RF08-20 confirmar elimina, cierra diálogo y hoja, y la lista deja de mostrarlo', async () => {
      await openConfirmation();

      await fireEvent.press(screen.getByText('Eliminar'));

      await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(1));
      expect(deleteMock).toHaveBeenCalledWith('t-a');
      await waitFor(() => expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull());
      await sheetClosed();
      await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
      expect(screen.getByText('Transporte')).toBeOnTheScreen();
    });

    it('CA-RF08-21 dos toques seguidos en "Eliminar" envían un solo borrado', async () => {
      const response = pending<void>();
      deleteMock.mockReturnValueOnce(response.promise);
      await openConfirmation();
      const confirm = screen.getByText('Eliminar');

      await fireEvent.press(confirm);
      await fireEvent.press(confirm);

      expect(deleteMock).toHaveBeenCalledTimes(1);
      await act(async () => response.resolvePromise());
    });

    it('CA-RF08-22 sin conexión avisa, deja el diálogo abierto y reintenta al volver a confirmar', async () => {
      deleteMock.mockRejectedValueOnce(new NetworkError());
      await openConfirmation();

      await fireEvent.press(screen.getByText('Eliminar'));

      expect(await screen.findByText(NETWORK)).toBeOnTheScreen();
      expect(screen.getByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo', VIEW_ALL)).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Eliminar'));

      await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
    });

    it('CA-RF08-22 ante otro fallo muestra el mensaje general y deja el diálogo abierto', async () => {
      deleteMock.mockRejectedValueOnce(new ApiError(500, 'x'));
      await openConfirmation();

      await fireEvent.press(screen.getByText('Eliminar'));

      expect(
        await screen.findByText(
          'No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo', VIEW_ALL)).toBeOnTheScreen();
    });

    it('CA-RF08-23 si ya estaba eliminado (404) se da por eliminado, sin mostrar un error', async () => {
      deleteMock.mockImplementationOnce(async () => {
        server = server.filter((m) => m.id !== 't-a');
        throw new ApiError(404, 'No se encontró la transacción');
      });
      await openConfirmation();

      await fireEvent.press(screen.getByText('Eliminar'));

      await waitFor(() => expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull());
      await sheetClosed();
      await waitFor(() => expect(screen.queryByText('Almuerzo')).toBeNull());
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('CA-RF08-24 si lo generó otro módulo (409) explica que no se puede eliminar aquí', async () => {
      deleteMock.mockRejectedValueOnce(new ApiError(409, 'Esta transacción la genera otro módulo'));
      await openConfirmation();

      await fireEvent.press(screen.getByText('Eliminar'));

      expect(
        await screen.findByText(
          'Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo', VIEW_ALL)).toBeOnTheScreen();
    });
  });

  // criteria/08-codigos-de-error.md
  describe('códigos de error', () => {
    const NO_SAVED = 'No pudimos guardar los cambios. Revisa los datos e inténtalo de nuevo.';
    const NO_DELETED = 'No pudimos eliminar el movimiento. Inténtalo de nuevo en unos minutos.';

    async function failOnSave(failure: Error) {
      updateMock.mockRejectedValueOnce(failure);
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');
      await fireEvent.press(screen.getByText('Guardar cambios'));
    }
    async function failOnDelete(failure: Error) {
      deleteMock.mockRejectedValueOnce(failure);
      await render(<Transactions />);
      await openEdit();
      await fireEvent.press(screen.getByText('Eliminar movimiento'));
      await screen.findByText('¿Eliminar este movimiento?');
      await fireEvent.press(screen.getByText('Eliminar'));
    }
    const says = async (text: string | RegExp) =>
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
    const staysInTheDialog = () => {
      expect(screen.getByText('¿Eliminar este movimiento?')).toBeOnTheScreen();
      expect(screen.getByText('Almuerzo', VIEW_ALL)).toBeOnTheScreen();
    };

    it('CA-RNF04-10 con TRANSACCION_DE_OTRO_MODULO al editar explica que no se puede cambiar aquí', async () => {
      await failOnSave(withCode(409, 'TRANSACTION_OWNED_BY_OTHER_MODULE'));

      await says('Este movimiento viene de tarjetas o deudas y no se puede cambiar aquí.');
    });

    it('CA-RNF04-10 con TRANSACCION_DE_OTRO_MODULO al eliminar explica que no se puede eliminar aquí', async () => {
      await failOnDelete(withCode(409, 'TRANSACTION_OWNED_BY_OTHER_MODULE'));

      await says('Este movimiento viene de tarjetas o deudas y no se puede eliminar aquí.');
      staysInTheDialog();
    });

    it('CA-RNF04-11 con TRANSACCION_NO_ENCONTRADA al editar dice que ya no existe', async () => {
      await failOnSave(withCode(404, 'TRANSACTION_NOT_FOUND'));

      await says('Este movimiento ya no existe.');
    });

    it('CA-RNF04-11 con TRANSACCION_NO_ENCONTRADA al eliminar se da por eliminado, sin aviso', async () => {
      await failOnDelete(withCode(404, 'TRANSACTION_NOT_FOUND'));

      await waitFor(() => expect(screen.queryByText('¿Eliminar este movimiento?')).toBeNull());
      await sheetClosed();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('CA-RNF04-15 una dirección que no existe al editar no dice que el movimiento ya no existe', async () => {
      await failOnSave(routeNotFound());

      await says(NO_SAVED);
      expect(fieldValue().props.value).toBe('$ 50.000,00');
    });

    it('CA-RNF04-15 una dirección que no existe al eliminar no lo da por eliminado', async () => {
      await failOnDelete(routeNotFound());

      await says(NO_DELETED);
      staysInTheDialog();
    });

    it.each(WITH_GENERAL_TEXT)(
      '%s con %s al editar muestra el texto general, sin lo que manda el servidor',
      async (_id, _code, failure) => {
        await failOnSave(failure);

        await says(NO_SAVED);
        expect(screen.queryByText(failure.message)).toBeNull();
        expect(fieldValue().props.value).toBe('$ 50.000,00');
      },
    );

    it('CA-RNF04-23 si la categoría elegida ya no existe lo dice, conserva lo escrito y deja elegir otra y guardar', async () => {
      updateMock.mockRejectedValueOnce(
        withCode(404, 'CATEGORY_NOT_FOUND', 'mensaje del servidor', 'acción del servidor'),
      );
      await render(<Transactions />);
      await openEdit();
      await fireEvent.changeText(fieldValue(), '5000000');
      await fireEvent.press(fieldCategory());
      await fireEvent.press(await screen.findByLabelText('Transporte'));

      await fireEvent.press(screen.getByText('Guardar cambios'));

      await says('Esta categoría ya no existe. Elige otra.');
      expect(screen.queryByText('Este movimiento ya no existe.')).toBeNull();
      expect(screen.queryByText(/del servidor/)).toBeNull();
      expect(screen.getByText('Editar movimiento')).toBeOnTheScreen();
      expect(fieldValue().props.value).toBe('$ 50.000,00');

      await fireEvent.press(fieldCategory());
      await fireEvent.press(await screen.findByLabelText('Alimentación'));
      await fireEvent.changeText(fieldValue(), '6000000');
      await fireEvent.press(screen.getByText('Guardar cambios'));

      await sheetClosed();
      expect(updateMock).toHaveBeenCalledTimes(2);
    });

    it('CA-RNF04-17 con ERROR_HTTP al eliminar muestra el texto general', async () => {
      await failOnDelete(httpError());

      await says(NO_DELETED);
      staysInTheDialog();
    });

    it('CA-RNF04-18 con un 409 sin texto propio al editar muestra el message y el action', async () => {
      await failOnSave(unknown());

      await says(MESSAGE_AND_ACTION);
      expect(fieldValue().props.value).toBe('$ 50.000,00');
    });

    it('CA-RNF04-18 con un 409 sin texto propio al eliminar muestra el message y el action', async () => {
      await failOnDelete(unknown());

      await says(MESSAGE_AND_ACTION);
      staysInTheDialog();
    });
  });
});

it('CA-RF06-146 la edición de un movimiento no ordena las categorías por uso', async () => {
  server = [transaction()];
  categoriesOfBackend.mockResolvedValue([
    { ...byId('c1'), usageCount: 0 },
    { ...byId('c2'), usageCount: 9 },
  ]);
  listMock.mockResolvedValue({ items: server, nextCursor: null });
  await render(<Transactions />);
  await openEdit();
  await fireEvent.press(screen.getByRole('button', { name: /^Categoría/ }));
  await screen.findByRole('button', { name: 'Transporte' });

  const shown = screen
    .getAllByRole('button')
    .map((b) => b.props.accessibilityLabel)
    .filter((label) => ['Alimentación', 'Transporte'].includes(label));
  expect(shown).toEqual(['Alimentación', 'Transporte']);
});
