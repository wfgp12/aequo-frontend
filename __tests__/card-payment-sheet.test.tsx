import { ApiError } from '@/lib/api/client';
import {
  updateCard,
  createCard,
  deleteCard,
  listCards,
  type CardProjection,
  type Card,
} from '@/lib/api/cards';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import {
  BEFORE_OF_FIRST_PAYMENT,
  leaveToday,
  renderDetail,
  setToday,
  hasButton,
  showDetail,
  paymentsRequested,
  projectionRequested,
  serveDetail,
  cardRequested,
  TEXT,
  VISA,
  VISA_ID,
} from './helpers/card-detail';
import {
  openSheet,
  buttonSavePayment,
  fieldNote,
  fieldValue,
  keysOfPayment,
  bodiesOfPayment,
  writeNote,
  writeValue,
  deletePaymentMock,
  sheetOpen,
  showSheetFilled,
  showSheetEmpty,
  paymentRegisteredOf,
  registerPaymentMock,
  TEXT_PAYMENT,
  backFromPaymentSheet,
} from './helpers/card-payment';
import { resetRouter } from './helpers/router-mock';
import { button, theSheet, pending, UUID, VIEW_ALL } from './helpers/cards';
import { expectCap } from './helpers/amount';

// Registrar un pago desde el detalle de la tarjeta: el botón, la hoja "Nuevo pago", la validación y lo que se envía
// al guardar (criteria/05-pago-de-tarjeta.md, CA-RF32-F01 a F12). El backend se simula en el borde del adaptador
// (lib/api/cards). Hoy es el 19 de noviembre de 2026.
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

const tap = (name: string) => fireEvent.press(button(name));
const hasAlert = () => screen.queryByRole('alert') !== null;

describe('Registrar un pago: el botón del detalle', () => {
  it('CA-RF32-F01 con los datos de la tarjeta cargados, "Registrar un pago" se ve junto a "Editar tarjeta" y "Ver cargos fijos"', async () => {
    await showDetail();

    expect(button('Registrar un pago')).toBeOnTheScreen();
    expect(button('Editar tarjeta')).toBeOnTheScreen();
    expect(button('Ver cargos fijos')).toBeOnTheScreen();
  });

  it('CA-RF32-F01 también se ve mientras se carga otro mes', async () => {
    await showDetail();
    projectionRequested().mockReturnValueOnce(pending<CardProjection>().promise);

    await tap('Mes siguiente');

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    expect(button('Registrar un pago')).toBeOnTheScreen();
  });

  it('CA-RF32-F01 también se ve si la proyección falló, mientras la tarjeta haya respondido', async () => {
    projectionRequested().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    expect(button('Registrar un pago')).toBeOnTheScreen();
  });

  it('CA-RF32-F01 no se ve mientras la tarjeta no responde, aunque ya hayan llegado las cifras; al llegar se ve', async () => {
    const card = pending<Card>();
    cardRequested().mockReturnValue(card.promise);

    await renderDetail();
    await screen.findByText(TEXT.thisMonth);

    expect(hasButton('Registrar un pago')).toBe(false);

    await act(async () => card.resolvePromise({ ...VISA }));

    expect(await screen.findByRole('button', { name: 'Registrar un pago' })).toBeOnTheScreen();
  });

  it('CA-RF32-F01 no se ve si la tarjeta falló', async () => {
    cardRequested().mockRejectedValue(new ApiError(500, 'x'));

    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    expect(hasButton('Registrar un pago')).toBe(false);
  });

  it.each([
    ['la proyección', () => projectionRequested().mockRejectedValue(new ApiError(404, 'x'))],
    ['la tarjeta', () => cardRequested().mockRejectedValue(new ApiError(404, 'x'))],
  ])('CA-RF32-F01 no se ve en "Esta tarjeta ya no existe." (404 en %s)', async (_query, fail) => {
    fail();

    await renderDetail();
    await screen.findByText(TEXT.isResourceGone);

    expect(hasButton('Registrar un pago')).toBe(false);
  });
});

describe('Registrar un pago: la hoja "Nuevo pago"', () => {
  it('CA-RF32-F02 al tocar "Registrar un pago" se abre la hoja con el valor vacío, hoy, transferencia, la nota vacía y "Guardar pago"', async () => {
    await showSheetEmpty();

    expect(screen.getByText('Nuevo pago')).toBeOnTheScreen();
    expect(screen.getByText('Valor del pago')).toBeOnTheScreen();
    expect(fieldValue()).toHaveDisplayValue('');
    expect(screen.getByPlaceholderText('$ 0,00')).toBeOnTheScreen();
    expect(screen.getByText('Fecha del pago')).toBeOnTheScreen();
    expect(button('Hoy')).toBeSelected();
    expect(screen.getByText('jueves, 19 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.getByText('Cómo pagaste')).toBeOnTheScreen();
    expect(button('Transferencia')).toBeSelected();
    expect(screen.getByText('Nota (opcional)')).toBeOnTheScreen();
    expect(fieldNote()).toHaveDisplayValue('');
    expect(button('Guardar pago')).toBeOnTheScreen();
  });

  it('CA-RF32-F02 abrir la hoja no llama a ningún adaptador y el detalle de atrás queda como estaba', async () => {
    await showSheetEmpty();

    expect(registerPaymentMock()).not.toHaveBeenCalled();
    expect(deletePaymentMock()).not.toHaveBeenCalled();
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Visa Bancolombia', VIEW_ALL)).toBeOnTheScreen();
    expect(screen.getByText('noviembre 2026', VIEW_ALL)).toBeOnTheScreen();
    expect(screen.getByText(TEXT.empty, VIEW_ALL)).toBeOnTheScreen();
  });

  it('CA-RF32-F03 "Volver" cierra la hoja sin guardar y deja el detalle como estaba', async () => {
    await showSheetFilled();
    await writeNote('Cuota de noviembre');

    await fireEvent.press(backFromPaymentSheet());

    await waitFor(() => expect(sheetOpen()).toBe(false));
    expect(registerPaymentMock()).not.toHaveBeenCalled();
    expect(deletePaymentMock()).not.toHaveBeenCalled();
    expect(cardRequested()).toHaveBeenCalledTimes(1);
    expect(projectionRequested()).toHaveBeenCalledTimes(1);
    expect(paymentsRequested()).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Visa Bancolombia')).toBeOnTheScreen();
    expect(screen.getByText(TEXT.empty)).toBeOnTheScreen();
  });

  it('CA-RF32-F03 al volver a abrir la hoja, el formulario está limpio: sin el valor, la fecha, el método ni la nota de antes', async () => {
    await showSheetFilled();
    await writeNote('Cuota de noviembre');
    await tap('Ayer');
    await tap('Efectivo');
    await fireEvent.press(backFromPaymentSheet());
    await waitFor(() => expect(sheetOpen()).toBe(false));

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('');
    expect(fieldNote()).toHaveDisplayValue('');
    expect(button('Hoy')).toBeSelected();
    expect(button('Ayer')).not.toBeSelected();
    expect(screen.getByText('jueves, 19 de noviembre de 2026')).toBeOnTheScreen();
    expect(button('Transferencia')).toBeSelected();
    expect(button('Efectivo')).not.toBeSelected();
    expect(hasAlert()).toBe(false);
  });

  it('CA-RF32-F04 el valor se escribe en pesos con puntos de miles y se anuncia como "Monto en pesos"', async () => {
    await showSheetEmpty();

    await writeValue('346270');

    expect(fieldValue()).toHaveDisplayValue('$ 346.270,00');
  });

  it('CA-RF32-F04 el campo solo admite dígitos, sin ceros a la izquierda y hasta 999.999.999.999', async () => {
    await showSheetEmpty();

    await writeValue('abc');
    expect(fieldValue()).toHaveDisplayValue('');

    await writeValue('-3a4b500');
    expect(fieldValue()).toHaveDisplayValue('$ 345,00');

    await writeValue('0012');
    expect(fieldValue()).toHaveDisplayValue('$ 12,00');

    await expectCap(fieldValue);
  });

  it('CA-RF32-F05 "Ayer" queda elegida y la fecha en letras pasa a ser la de ayer', async () => {
    await showSheetEmpty();

    await tap('Ayer');

    expect(button('Ayer')).toBeSelected();
    expect(button('Hoy')).not.toBeSelected();
    expect(screen.getByText('miércoles, 18 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText('jueves, 19 de noviembre de 2026')).toBeNull();
  });

  it('CA-RF32-F05 "Otra fecha" muestra el calendario y al tocar un día la fecha en letras pasa a ser esa; "Hoy" vuelve a la de hoy', async () => {
    await showSheetEmpty();

    await tap('Otra fecha');
    expect(button('Otra fecha')).toBeSelected();
    expect(theSheet().getByLabelText('Mes siguiente')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('jueves, 5 de noviembre de 2026'));

    expect(screen.getByText('jueves, 5 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText('jueves, 19 de noviembre de 2026')).toBeNull();

    await tap('Hoy');

    expect(button('Hoy')).toBeSelected();
    expect(screen.getByText('jueves, 19 de noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText('jueves, 5 de noviembre de 2026')).toBeNull();
  });

  it('CA-RF32-F05 el calendario no restringe días pasados ni futuros', async () => {
    await showSheetEmpty();
    await tap('Otra fecha');

    const day = (label: string) => screen.getByLabelText(label);
    expect(day('domingo, 1 de noviembre de 2026')).toBeEnabled();
    expect(day('miércoles, 25 de noviembre de 2026')).toBeEnabled();
    await fireEvent.press(day('miércoles, 25 de noviembre de 2026'));
    expect(screen.getByText('miércoles, 25 de noviembre de 2026')).toBeOnTheScreen();
    await fireEvent.press(day('domingo, 1 de noviembre de 2026'));
    expect(screen.getByText('domingo, 1 de noviembre de 2026')).toBeOnTheScreen();

    await fireEvent.press(theSheet().getByLabelText('Mes siguiente'));
    await fireEvent.press(screen.getByLabelText('martes, 15 de diciembre de 2026'));
    expect(screen.getByText('martes, 15 de diciembre de 2026')).toBeOnTheScreen();
  });

  it('CA-RF32-F06 el método elegido se marca y deja de estarlo el anterior: efectivo, tarjeta débito o transferencia', async () => {
    await showSheetEmpty();
    expect(button('Transferencia')).toBeSelected();

    await tap('Efectivo');
    expect(button('Efectivo')).toBeSelected();
    expect(button('Transferencia')).not.toBeSelected();
    expect(button('Tarjeta débito')).not.toBeSelected();

    await tap('Tarjeta débito');
    expect(button('Tarjeta débito')).toBeSelected();
    expect(button('Efectivo')).not.toBeSelected();
    expect(button('Transferencia')).not.toBeSelected();

    await tap('Transferencia');
    expect(button('Transferencia')).toBeSelected();
    expect(button('Tarjeta débito')).not.toBeSelected();
  });

  it('CA-RF32-F06 no hay una opción de tarjeta de crédito: no se paga una tarjeta con otra', async () => {
    await showSheetEmpty();

    expect(theSheet().queryByRole('button', { name: 'Tarjeta crédito' })).toBeNull();
    expect(theSheet().queryByText(/crédito/i)).toBeNull();
  });

  it('CA-RF32-F07 la nota es opcional y solo conserva los primeros 200 caracteres', async () => {
    await showSheetEmpty();

    await writeNote('a'.repeat(150) + 'b'.repeat(100));

    expect(fieldNote()).toHaveDisplayValue('a'.repeat(150) + 'b'.repeat(50));
  });
});

describe('Registrar un pago: el valor que empieza escrito', () => {
  it('CA-RF32-F08 en el mes de hoy el valor ya trae el total estimado redondeado al peso', async () => {
    await showDetail();

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('$ 346.270,00');
  });

  it('CA-RF32-F08 al guardar sin tocarlo viaja lo que se ve, 346270, y no el total con decimales', async () => {
    await showDetail();
    await openSheet();

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    const data = bodiesOfPayment()[0];
    expect(data.value).toBe(346270);
    expect(typeof data.value).toBe('number');
  });

  it('CA-RF32-F08 el usuario puede cambiarlo o borrarlo', async () => {
    await showDetail();
    await openSheet();

    await writeValue('200000');
    expect(fieldValue()).toHaveDisplayValue('$ 200.000,00');

    await writeValue('');
    expect(fieldValue()).toHaveDisplayValue('');
  });

  it('CA-RF32-F08 en otro mes empieza vacío, aunque ese mes también tenga total', async () => {
    await showDetail();
    await tap('Mes siguiente');
    await screen.findByText('Pagas en diciembre 2026');

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('');
  });

  it('CA-RF32-F08 si el total es 0 empieza vacío', async () => {
    await showDetail({ projection: (month) => ({ ...BEFORE_OF_FIRST_PAYMENT, month }) });

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('');
  });

  it('CA-RF32-F08 si todavía no hay cifras (la proyección está cargando) empieza vacío', async () => {
    projectionRequested().mockReturnValue(pending<CardProjection>().promise);
    await renderDetail();
    await screen.findByRole('button', { name: 'Registrar un pago' });

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('');
  });

  it('CA-RF32-F08 si las cifras fallaron empieza vacío', async () => {
    projectionRequested().mockRejectedValue(new ApiError(500, 'x'));
    await renderDetail();
    await screen.findByText(TEXT.errorLoad);

    await openSheet();

    expect(fieldValue()).toHaveDisplayValue('');
  });
});

describe('Registrar un pago: validación antes de llamar al backend', () => {
  it.each([
    ['vacío', ''],
    ['en cero', '0'],
  ])(
    'CA-RF32-F09 con el valor %s avisa "Escribe un valor mayor que cero." como alerta y no envía nada',
    async (_case, value) => {
      await showSheetEmpty();
      await writeValue(value);

      await fireEvent.press(buttonSavePayment());

      expect(await screen.findByText(TEXT_PAYMENT.valueEmpty)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(TEXT_PAYMENT.valueEmpty);
      expect(registerPaymentMock()).not.toHaveBeenCalled();
      expect(sheetOpen()).toBe(true);
    },
  );

  it.each([
    ['el valor', () => writeValue('5000')],
    ['la fecha', () => tap('Ayer')],
    ['el método', () => tap('Efectivo')],
    ['la nota', () => writeNote('Cuota')],
  ])('CA-RF32-F09 el aviso desaparece al cambiar %s', async (_field, change) => {
    await showSheetEmpty();
    await fireEvent.press(buttonSavePayment());
    await screen.findByText(TEXT_PAYMENT.valueEmpty);

    await change();

    expect(screen.queryByText(TEXT_PAYMENT.valueEmpty)).toBeNull();
    expect(hasAlert()).toBe(false);
  });
});

describe('Registrar un pago: guardar', () => {
  it('CA-RF32-F10 "Guardar pago" envía el pago con una clave UUID y solo lo necesario: valor, fecha y método', async () => {
    await showSheetFilled('100000');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    expect(registerPaymentMock()).toHaveBeenCalledWith(
      VISA_ID,
      { value: 100000, date: '2026-11-19', paymentMethod: 'TRANSFER' },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF32-F10 el valor es un número y el cuerpo no lleva descripcion, tarjetaId, tipo, monto ni categoriaId', async () => {
    await showSheetFilled('100000');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    const data = bodiesOfPayment()[0];
    expect(typeof data.value).toBe('number');
    expect(Object.keys(data).sort()).toEqual(['date', 'paymentMethod', 'value']);
  });

  it('CA-RF32-F11 con "Ayer", "Efectivo" y una nota con espacios se envía lo elegido, con la nota sin los espacios de los extremos', async () => {
    await showSheetFilled('100000');
    await tap('Ayer');
    await tap('Efectivo');
    await writeNote('  Cuota de noviembre  ');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    expect(registerPaymentMock()).toHaveBeenCalledWith(
      VISA_ID,
      {
        value: 100000,
        date: '2026-11-18',
        paymentMethod: 'CASH',
        description: 'Cuota de noviembre',
      },
      expect.stringMatching(UUID),
    );
  });

  it('CA-RF32-F11 con "Tarjeta débito" el método es DEBITO', async () => {
    await showSheetFilled('100000');
    await tap('Tarjeta débito');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    expect(bodiesOfPayment()[0].paymentMethod).toBe('DEBIT');
  });

  it('CA-RF32-F11 con otra fecha elegida en el calendario (el 5 de noviembre) la fecha es 2026-11-05', async () => {
    await showSheetFilled('100000');
    await tap('Otra fecha');
    await fireEvent.press(screen.getByLabelText('jueves, 5 de noviembre de 2026'));

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    expect(bodiesOfPayment()[0].date).toBe('2026-11-05');
  });

  it('CA-RF32-F11 con una nota de solo espacios no se envía descripcion', async () => {
    await showSheetFilled('100000');
    await writeNote('     ');

    await fireEvent.press(buttonSavePayment());

    await waitFor(() => expect(registerPaymentMock()).toHaveBeenCalledTimes(1));
    expect(Object.keys(bodiesOfPayment()[0]).sort()).toEqual(['date', 'paymentMethod', 'value']);
  });

  it('CA-RF32-F12 mientras guarda, el botón muestra un indicador en lugar de su texto, no se puede tocar y la hoja sigue abierta con lo escrito', async () => {
    const response = pending<ReturnType<typeof paymentRegisteredOf>>();
    await showSheetFilled('100000');
    await writeNote('Cuota');
    registerPaymentMock().mockReturnValueOnce(response.promise);
    const save = buttonSavePayment();

    await fireEvent.press(save);

    expect(screen.queryByText('Guardar pago')).toBeNull();
    expect(save).toBeDisabled();
    expect(screen.getByText('Nuevo pago')).toBeOnTheScreen();
    expect(fieldValue()).toHaveDisplayValue('$ 100.000,00');
    expect(fieldNote()).toHaveDisplayValue('Cuota');
    await act(async () => response.resolvePromise(paymentRegisteredOf()));
  });

  it('CA-RF32-F12 dos toques seguidos en "Guardar pago" llaman una sola vez, con una sola clave', async () => {
    const response = pending<ReturnType<typeof paymentRegisteredOf>>();
    await showSheetFilled('100000');
    registerPaymentMock().mockReturnValueOnce(response.promise);
    const save = buttonSavePayment();

    await fireEvent.press(save);
    await fireEvent.press(save);

    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
    await act(async () => response.resolvePromise(paymentRegisteredOf()));
    expect(registerPaymentMock()).toHaveBeenCalledTimes(1);
    expect(keysOfPayment()).toHaveLength(1);
  });
});
