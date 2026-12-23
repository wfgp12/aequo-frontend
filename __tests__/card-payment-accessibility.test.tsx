import { ApiError, NetworkError } from '@/lib/api/client';
import { updateCard, createCard, deleteCard, listCards } from '@/lib/api/cards';
import { fireEvent, screen } from '@testing-library/react-native';
import {
  leaveToday,
  setToday,
  showDetail,
  PAYMENT_2,
  PAYMENT_3,
  PAYMENT_OF_MORE,
  PAYMENT_EXACT,
  PAYMENT_PARTIAL,
  flat,
  serveDetail,
  WITHOUT_PAYMENTS,
  EMPTY,
} from './helpers/card-detail';
import {
  openSheet,
  buttonSavePayment,
  deletePaymentMock,
  writeNote,
  writeValue,
  saveAndConfirm,
  paymentRegisteredOf,
  registerPaymentMock,
  TEXT_PAYMENT,
  backFromPaymentSheet,
} from './helpers/card-payment';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet } from './helpers/cards';

// Accesibilidad y lenguaje cotidiano de lo nuevo: botón, hoja, confirmación, avisos, bloque de lo pagado, lista,
// diálogo de eliminar (criteria/05-pago-de-tarjeta.md, CA-RF32-F42 y F43; RNF-04 y RNF-06). El backend se simula
// en el borde del adaptador (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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
}));

beforeEach(() => {
  setToday();
  resetRouter();
  jest.mocked(listCards).mockReset();
  jest.mocked(createCard).mockReset();
  jest.mocked(updateCard).mockReset();
  jest.mocked(deleteCard).mockReset();
  deletePaymentMock().mockReset();
  registerPaymentMock().mockReset().mockResolvedValue(paymentRegisteredOf());
  serveDetail();
});
afterEach(() => leaveToday());

const DELETE_PAYMENT_3 = 'Eliminar el pago de $ 100.000, 15 de noviembre de 2026';
const withPayments = () =>
  showDetail({
    projection: (month) => ({ ...PAYMENT_PARTIAL, month }),
    payments: () => [PAYMENT_3, PAYMENT_2],
  });
const buttons = (names: string[]) => {
  for (const name of names) {
    expect(screen.getByRole('button', { name: name })).toBeOnTheScreen();
  }
};

describe('Pago de tarjeta: se puede usar con lector de pantalla', () => {
  it('CA-RF32-F42 en el detalle, "Registrar un pago" y cada "Eliminar el pago de $ X, fecha" se anuncian como botones', async () => {
    await withPayments();

    buttons(['Registrar un pago', DELETE_PAYMENT_3]);
    expect(
      screen.getByRole('button', { name: 'Eliminar el pago de $ 50.000, 10 de noviembre de 2026' }),
    ).toBeOnTheScreen();
  });

  it('CA-RF32-F42 lo pagado se anuncia en una sola frase con su cifra y cada fila de pago como una frase', async () => {
    await withPayments();

    expect(screen.getByLabelText('Este mes has pagado, $ 100.000')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Pago de tarjeta, $ 100.000, 15 de noviembre de 2026, Transferencia'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Abono de la quincena, $ 50.000, 10 de noviembre de 2026, Efectivo'),
    ).toBeOnTheScreen();
  });

  it('CA-RF32-F42 en la hoja, los botones, las opciones con su estado, los campos y el aviso de error se anuncian bien', async () => {
    await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
    await openSheet();

    expect(backFromPaymentSheet()).toBeOnTheScreen();
    buttons(['Guardar pago']);
    for (const option of [
      'Hoy',
      'Ayer',
      'Otra fecha',
      'Efectivo',
      'Tarjeta débito',
      'Transferencia',
    ]) {
      const selected = option === 'Hoy' || option === 'Transferencia';
      const announced = screen.getByRole('button', { name: option });
      if (selected) expect(announced).toBeSelected();
      else expect(announced).not.toBeSelected();
    }
    expect(screen.getByLabelText('Monto en pesos')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota')).toBeOnTheScreen();

    await fireEvent.press(buttonSavePayment());
    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_PAYMENT.valueEmpty);
  });

  it('CA-RF32-F42 al cambiar de opción, la elegida se anuncia como seleccionada y la anterior ya no', async () => {
    await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
    await openSheet();

    await fireEvent.press(button('Ayer'));
    await fireEvent.press(button('Efectivo'));

    expect(button('Ayer')).toBeSelected();
    expect(button('Hoy')).not.toBeSelected();
    expect(button('Efectivo')).toBeSelected();
    expect(button('Transferencia')).not.toBeSelected();
  });

  it('CA-RF32-F42 en la confirmación, "Listo" y "Volver" se anuncian como botones', async () => {
    await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
    await openSheet();
    await writeValue('100000');
    await saveAndConfirm();

    expect(button('Listo')).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
  });

  it('CA-RF32-F42 en el diálogo de eliminar, "Cancelar" y "Eliminar" se anuncian como botones y el aviso de error como alerta', async () => {
    await withPayments();
    deletePaymentMock().mockRejectedValueOnce(new ApiError(500, 'x'));
    await fireEvent.press(button(DELETE_PAYMENT_3));
    await screen.findByText(TEXT_PAYMENT.titleDialog);

    buttons(['Cancelar', 'Eliminar']);
    await fireEvent.press(button('Eliminar'));

    expect(await screen.findByRole('alert')).toHaveTextContent(TEXT_PAYMENT.errorDelete);
  });
});

// Lo que el usuario nunca debe leer (RNF-04): los valores del backend tal cual, jerga y mensajes del servidor
const NEVER_IN_UPPERCASE = /CARD_PAYMENT|DEBT_PAYMENT|CASH|DEBIT|TRANSFER/;
const NEVER_TECHNICAL =
  /flowType|comparacion|comparison|diferencia|difference|paymentMethod|idempoten|payload|\b(409|422|404)\b|NaN|undefined|\bnull\b/i;
const NEVER_OF_BACKEND = /Pago no encontrado|Tarjeta no encontrada|mensaje del backend/;
// Lo que la API no da y el detalle no debe mostrar (CA-RF30-F33 sigue vigente)
// CAMBIA con el paquete #131: «Deuda total» ya sale en el detalle (criteria/05-card-debt.md, CA-RF48-F22)
const NEVER_WITHOUT_DATA = /marcar como pagada|próximo pago|vence|cupo disponible/i;

describe('Pago de tarjeta: los textos son cotidianos y sin datos crudos', () => {
  const states: [string, () => Promise<void>][] = [
    ['el detalle con lo pagado y la lista', async () => void (await withPayments())],
    [
      'el detalle sin pagos',
      async () =>
        void (await showDetail({ projection: (month) => ({ ...WITHOUT_PAYMENTS, month }) })),
    ],
    [
      'el detalle con el pago exacto',
      async () => void (await showDetail({ projection: (month) => ({ ...PAYMENT_EXACT, month }) })),
    ],
    [
      'el detalle con un pago de más',
      async () =>
        void (await showDetail({ projection: (month) => ({ ...PAYMENT_OF_MORE, month }) })),
    ],
    [
      'la hoja "Nuevo pago"',
      async () => {
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
      },
    ],
    [
      'la hoja con el aviso del valor',
      async () => {
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
        await fireEvent.press(buttonSavePayment());
        await screen.findByText(TEXT_PAYMENT.valueEmpty);
      },
    ],
    [
      'la confirmación',
      async () => {
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
        await writeValue('100000');
        await writeNote('Cuota');
        await saveAndConfirm();
      },
    ],
    [
      'la hoja sin conexión',
      async () => {
        registerPaymentMock().mockRejectedValueOnce(new NetworkError());
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
        await writeValue('100000');
        await fireEvent.press(buttonSavePayment());
        await screen.findByText(
          'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
        );
      },
    ],
    [
      'la hoja con un error del servidor',
      async () => {
        registerPaymentMock().mockRejectedValueOnce(new ApiError(422, 'mensaje del backend'));
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
        await writeValue('100000');
        await fireEvent.press(buttonSavePayment());
        await screen.findByText(TEXT_PAYMENT.errorSave);
      },
    ],
    [
      'la hoja cuando se está procesando',
      async () => {
        registerPaymentMock().mockRejectedValueOnce(new ApiError(409, 'mensaje del backend'));
        await showDetail({ projection: (month) => ({ ...EMPTY, month }) });
        await openSheet();
        await writeValue('100000');
        await fireEvent.press(buttonSavePayment());
        await screen.findByText(TEXT_PAYMENT.processing);
      },
    ],
    [
      'el diálogo de eliminar',
      async () => {
        await withPayments();
        await fireEvent.press(button(DELETE_PAYMENT_3));
        await screen.findByText(TEXT_PAYMENT.titleDialog);
      },
    ],
    [
      'el diálogo con un error al eliminar',
      async () => {
        deletePaymentMock().mockRejectedValueOnce(new ApiError(500, 'mensaje del backend'));
        await withPayments();
        await fireEvent.press(button(DELETE_PAYMENT_3));
        await screen.findByText(TEXT_PAYMENT.titleDialog);
        await fireEvent.press(button('Eliminar'));
        await screen.findByText(TEXT_PAYMENT.errorDelete);
      },
    ],
  ];

  it.each(states)(
    'CA-RF32-F43 %s no tiene términos técnicos, datos crudos ni mensajes del backend',
    async (_status, show) => {
      await show();

      const text = flat();
      expect(text).not.toMatch(NEVER_IN_UPPERCASE);
      expect(text).not.toMatch(NEVER_TECHNICAL);
      expect(text).not.toMatch(NEVER_OF_BACKEND);
    },
  );

  it.each(states)(
    'CA-RF32-F43 %s no muestra "Marcar como pagada", "Próximo pago", "Vence", "Cupo disponible" ni "Deuda total"',
    async (_status, show) => {
      await show();

      expect(flat()).not.toMatch(NEVER_WITHOUT_DATA);
    },
  );

  it('CA-RF32-F43 los textos de lo nuevo hablan de "pago", "has pagado", "te falta pagar", "pagaste de más" y "estimado"', async () => {
    registerPaymentMock().mockResolvedValue(
      paymentRegisteredOf({}, { difference: 53729.94983531 }),
    );
    await withPayments();

    const details = flat();
    expect(details).toMatch(/Registrar un pago/);
    expect(details).toMatch(/has pagado/);
    expect(details).toMatch(/Te falta pagar/);

    await openSheet();
    await writeValue('100000');
    await saveAndConfirm();

    const confirmation = flat();
    expect(confirmation).toMatch(/Registramos tu pago/);
    expect(confirmation).toMatch(/Estimado de/);
    expect(confirmation).toMatch(/Pagaste de más/);
  });
});
