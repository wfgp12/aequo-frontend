import {
  deleteCardPayment,
  createCardPayment,
  type PaymentComparison,
  type RegisteredCardPayment,
} from '@/lib/api/cards';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { showDetail, EMPTY, VISA_ID, type Options } from './card-detail';
import { button, backFromSheet, VIEW_ALL } from './cards';
import { keys } from './amount';

// Ayudas compartidas por las pruebas del pago de una tarjeta (criteria/05-pago-de-tarjeta.md). No son pruebas: Jest
// solo corre los archivos *.test.ts(x). Los `jest.mock` no se pueden compartir: cada archivo de prueba simula
// `expo-router` (ver ./router-mock) y `@/lib/api/cards` con las funciones que pide ./card-detail.

export const registerPaymentMock = () => jest.mocked(createCardPayment);
export const deletePaymentMock = () => jest.mocked(deleteCardPayment);

/** Los textos nuevos del pago (RNF-04). */
export const TEXT_PAYMENT = {
  errorSave: 'No pudimos guardar tu pago. Revisa los datos e inténtalo de nuevo.',
  processing: 'Tu pago todavía se está guardando. Espera unos segundos e inténtalo de nuevo.',
  valueEmpty: 'Escribe un valor mayor que cero.',
  errorDelete: 'No pudimos eliminar el pago. Inténtalo de nuevo en unos minutos.',
  titleDialog: '¿Eliminar este pago?',
};

/** Lo que responde POST …/pagos: el pago ($ 100.000 de hoy, por transferencia) y la comparación del mes del pago. */
export function paymentRegisteredOf(
  partial: Partial<RegisteredCardPayment> = {},
  comparison: Partial<PaymentComparison> = {},
): RegisteredCardPayment {
  return {
    id: 'pago-nuevo',
    cardId: VISA_ID,
    value: 100000,
    date: '2026-11-19',
    paymentMethod: 'TRANSFER',
    description: 'Pago de tarjeta',
    createdAt: '2026-11-19T17:00:00.000Z',
    ...partial,
    comparison: {
      month: '2026-11',
      estimated: 346270.05016469,
      paid: 100000,
      difference: -246270.05016469,
      ...comparison,
    },
  };
}

// --- La hoja "Nuevo pago": sus campos son únicos en la pantalla; "Volver" y "Mes anterior/siguiente" se repiten ---

export const fieldValue = () => screen.getByLabelText('Monto en pesos');
export const fieldNote = () => screen.getByLabelText('Nota');
export const buttonSavePayment = () => button('Guardar pago');
/** La hoja sigue abierta: se ve el formulario ("Nuevo pago") o la confirmación ("¡Listo!"). */
export const sheetOpen = () =>
  ['Nuevo pago', '¡Listo!'].some((text) => screen.queryByText(text, VIEW_ALL) !== null);
export const backFromPaymentSheet = () => backFromSheet('Nuevo pago');

export const writeValue = (value: string) => fireEvent.changeText(fieldValue(), keys(value));
export const writeNote = (note: string) => fireEvent.changeText(fieldNote(), note);

/** Del detalle ya cargado a la hoja "Nuevo pago" abierta. */
export async function openSheet() {
  await fireEvent.press(button('Registrar un pago'));
  await screen.findByText('Nuevo pago');
}

/**
 * El detalle con un mes sin nada que pagar (total 0: el valor de la hoja empieza vacío, CA-RF32-F08) y la hoja
 * abierta. Con `opciones` se cambia lo que responde el detalle.
 */
export async function showSheetEmpty(options: Options = {}) {
  await showDetail({ projection: (month) => ({ ...EMPTY, month }), ...options });
  await openSheet();
}

/** La hoja con el valor ya escrito (por defecto $ 100.000), lista para tocar "Guardar pago". */
export async function showSheetFilled(value = '100000', options: Options = {}) {
  await showSheetEmpty(options);
  await writeValue(value);
}

/** Guarda el pago y espera la confirmación "¡Listo!". */
export async function saveAndConfirm() {
  await fireEvent.press(buttonSavePayment());
  await screen.findByText('¡Listo!');
}

/** Espera a que la hoja se cierre del todo. */
export const waitSheetClosed = () => waitFor(() => expect(sheetOpen()).toBe(false));

/** Las claves con que se llamó a `createCardPayment`, en orden. */
export const keysOfPayment = () => registerPaymentMock().mock.calls.map(([, , key]) => key);
/** Los cuerpos con que se llamó a `createCardPayment`, en orden. */
export const bodiesOfPayment = () => registerPaymentMock().mock.calls.map(([, data]) => data);
