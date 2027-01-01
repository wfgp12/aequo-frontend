import NewTransaction from '@/app/new-transaction';
import { createPurchase, getInstallmentPreview } from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { createTransaction } from '@/lib/api/transactions';
import { longDate } from '@/lib/utils/dates';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import {
  flat,
  installmentOf,
  leaveClock,
  monthNext,
  OPTION,
  reachOnSummary,
  selectInstallments,
  useClock,
  VISA_ID,
  wait,
  writeValue,
} from './helpers/card-purchase';
import { MOBILE, serve, setWidth } from './helpers/register-desktop';
import { expectAmount } from './helpers/amount';

// Opción elegida a la vista y corrección desde el resumen (criteria/13-mejoras-registro.md, CA-RF06-40 a 49 y 66 a 68, issue
// #143). Móvil; hoy es el 19 de noviembre de 2026 (reloj simulado).
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => ({ type: 'EXPENSE' }),
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const SUMMARY = '¿Quieres agregar una nota?';
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));
const summary = async () => {
  await screen.findByText(SUMMARY);
  expect(screen.getByText('5 de 5')).toBeOnTheScreen();
};

async function toSummary() {
  await render(<NewTransaction />);
  await writeValue('45000');
  await press('Alimentación');
  await press('Tarjeta débito');
  await press('Hoy');
  await summary();
  await fireEvent.changeText(screen.getByLabelText('Nota'), 'almuerzo');
}

/** Guarda y devuelve el movimiento enviado. */
async function saved() {
  await fireEvent.press(button('Guardar'));
  await screen.findByText('¡Listo!');
  return jest.mocked(createTransaction).mock.calls[0][0];
}

const BASE = {
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-11-19',
  categoryId: 'cat-1',
  paymentMethod: 'DEBIT',
  description: 'almuerzo',
};

beforeEach(() => {
  setWidth(MOBILE);
  useClock();
  serve();
});
afterEach(() => leaveClock());

function expectChosen(chosen: string, others: string[]) {
  expect(button(chosen)).toBeSelected();
  expect(
    within(button(chosen)).getByTestId('selected-mark', { includeHiddenElements: true }),
  ).toBeTruthy();
  for (const name of others) {
    expect(button(name)).not.toBeSelected();
    expect(
      within(button(name)).queryByTestId('selected-mark', { includeHiddenElements: true }),
    ).toBeNull();
  }
}

describe('La opción elegida se ve marcada', () => {
  it('CA-RF06-40 al volver a categoría, la elegida tiene marca y está seleccionada', async () => {
    await render(<NewTransaction />);
    await writeValue('45000');
    await screen.findByRole('button', { name: 'Transporte' });
    expect(screen.queryByTestId('selected-mark', { includeHiddenElements: true })).toBeNull();
    await press('Transporte');

    await press('Atrás');

    await screen.findByRole('button', { name: 'Transporte' });
    expectChosen('Transporte', ['Alimentación', 'Mascotas']);
  });

  it('CA-RF06-41 al volver a método de pago, el elegido tiene marca y está seleccionado', async () => {
    await render(<NewTransaction />);
    await writeValue('45000');
    await press('Alimentación');
    expect(screen.queryByTestId('selected-mark', { includeHiddenElements: true })).toBeNull();
    await press('Efectivo');

    await press('Atrás');

    expectChosen('Efectivo', ['Tarjeta débito', 'Transferencia', 'Tarjeta crédito']);
  });
});

describe('Corregir desde el resumen', () => {
  it('CA-RF06-42 la fila «Valor» lleva al monto y vuelve al resumen con todo lo demás', async () => {
    await toSummary();

    await press(/^Valor\b.*45\.000/);
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 45.000,00');
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '6000000');
    await press('Siguiente');

    await summary();
    expect(await saved()).toEqual({ ...BASE, amount: 60000 });
  });

  it('CA-RF06-43 la fila «Categoría» lleva a las categorías y al elegir vuelve al resumen', async () => {
    await toSummary();

    await press(/^Categoría\b.*Alimentación/);
    expect(await screen.findByRole('button', { name: 'Alimentación' })).toBeSelected();
    await press('Transporte');

    await summary();
    expect(await saved()).toEqual({ ...BASE, categoryId: 'cat-2' });
  });

  it('CA-RF06-44 la fila «Método» lleva a los métodos y al elegir vuelve al resumen', async () => {
    await toSummary();

    await press(/^Método\b.*Tarjeta débito/);
    await press('Efectivo');

    await summary();
    expect(await saved()).toEqual({ ...BASE, paymentMethod: 'CASH' });
  });

  it('CA-RF06-45 la fila «Fecha» con «Ayer» vuelve al resumen con esa fecha', async () => {
    await toSummary();

    await press(/^Fecha\b.*Hoy/);
    await press('Ayer');

    await summary();
    expect(await saved()).toEqual({ ...BASE, date: '2026-11-18' });
  });

  it('CA-RF06-45 la fila «Fecha» con otra fecha vuelve al resumen al tocar «Siguiente»', async () => {
    await toSummary();

    await press(/^Fecha\b.*Hoy/);
    await press('Otra fecha');
    await press(longDate('2026-11-05'));
    await press('Siguiente');

    await summary();
    expect(await saved()).toEqual({ ...BASE, date: '2026-11-05' });
  });

  it('CA-RF06-46 al cambiar el método a tarjeta de crédito pide tarjeta y cuotas y vuelve al resumen', async () => {
    await toSummary();
    await press(/^Fecha\b.*Hoy/);
    await press('Ayer');

    await press(/^Método\b.*Tarjeta débito/);
    await press('Tarjeta crédito');
    await press(OPTION.visa);
    await screen.findByText('¿Cuántas cuotas?');
    await wait(400);
    await press('Siguiente');

    await summary();
    expect(flat()).toContain('Tarjeta Visa Bancolombia');
    expect(flat()).toContain('Fecha Ayer');
    expect(screen.getByLabelText('Nota').props.value).toBe('almuerzo');
  });

  it('CA-RF06-47 las filas «Tarjeta» y «Cuotas» llevan a su paso y vuelven al resumen', async () => {
    await reachOnSummary();

    await press(/^Tarjeta\b.*Visa Bancolombia/);
    await press(OPTION.amex);
    await screen.findByText('¿Cuántas cuotas?');
    expect(button('12 cuotas')).toBeSelected();
    await wait(400);
    await press('Siguiente');
    await summary();
    expect(flat()).toContain('Tarjeta Amex');

    await press(/^Cuotas\b.*12 cuotas/);
    expect(button('12 cuotas')).toBeSelected();
    await selectInstallments(6);
    await press('Siguiente');
    await summary();
    expect(flat()).toContain('Cuotas 6 cuotas');
    expect(flat()).toContain('Tarjeta Amex');
  });

  it('CA-RF06-48 al cambiar el valor con tarjeta vuelve al resumen con la cuota recalculada por el servidor', async () => {
    await reachOnSummary();
    jest.mocked(getInstallmentPreview).mockResolvedValue(installmentOf(215000.7, '2027-11'));

    await press(/^Valor\b/);
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '250000000');
    await press('Siguiente');
    await summary();
    await wait(400);

    expect(flat()).toContain('Cuotas 12 cuotas');
    expect(flat()).toContain('Primer pago diciembre 2026');
    expect(flat()).toContain('$ 215.001');
    expect(flat()).not.toContain('119.802');
    expect(getInstallmentPreview).toHaveBeenLastCalledWith(VISA_ID, {
      value: 2500000,
      installments: 12,
      firstPayment: '2026-12',
    });
    await fireEvent.press(button('Guardar'));
    await screen.findByText('¡Listo!');
    expect(createPurchase).toHaveBeenCalledWith(
      VISA_ID,
      expect.objectContaining({ value: 2500000, installments: 12, firstPayment: '2026-12' }),
      expect.any(String),
    );
  });

  it.each([
    ['todavía no responde', () => new Promise<never>(() => undefined)],
    ['no se puede calcular', () => Promise.reject(new NetworkError())],
  ])('CA-RF06-48 si la cuota nueva %s, no muestra la anterior', async (_case, answer) => {
    await reachOnSummary();
    jest.mocked(getInstallmentPreview).mockImplementation(answer);

    await press(/^Valor\b/);
    await fireEvent.changeText(screen.getByLabelText('Monto en pesos'), '250000000');
    await press('Siguiente');
    await summary();
    await wait(400);

    expect(flat()).not.toContain('119.802');
  });

  it('CA-RF06-49 mientras guarda, tocar una fila no cambia de paso', async () => {
    jest.mocked(createTransaction).mockReturnValue(new Promise(() => undefined));
    await toSummary();
    await fireEvent.press(button('Guardar'));

    await fireEvent.press(button(/^Valor\b/));

    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
  });

  it.each([
    ['Categoría', /^Categoría\b/],
    ['Método', /^Método\b/],
  ])('CA-RF06-66 «Atrás» en el paso de «%s» vuelve al resumen sin cambios', async (_row, name) => {
    await toSummary();
    await press(name);

    await press('Atrás');

    await summary();
    expect(await saved()).toEqual(BASE);
  });

  it('CA-RF06-66 «Atrás» en la fecha deshace el día elegido y vuelve al resumen', async () => {
    await toSummary();
    await press(/^Fecha\b/);
    await press('Otra fecha');
    await press(longDate('2026-11-05'));

    await press('Atrás');

    await summary();
    expect(await saved()).toEqual(BASE);
  });

  it.each([
    ['Tarjeta', /^Tarjeta\b.*Visa/, async () => {}],
    ['Cuotas', /^Cuotas\b/, () => selectInstallments(6)],
    [
      'Primer pago',
      /^Primer pago\b/,
      async () => {
        await monthNext();
        await wait(400);
      },
    ],
  ])(
    'CA-RF06-66 «Atrás» desde la fila «%s» deja la compra como estaba',
    async (_row, name, edit) => {
      await reachOnSummary();
      await press(name);
      await edit();

      await press('Atrás');

      await summary();
      await wait(400);
      expect(flat()).toContain('Tarjeta Visa Bancolombia');
      expect(flat()).toContain('Cuotas 12 cuotas');
      expect(flat()).toContain('Primer pago diciembre 2026');
      expect(flat()).toContain('Cuota estimada $ 119.802');
    },
  );

  it('CA-RF06-67 al cambiar de tarjeta a efectivo se quitan las filas de la tarjeta', async () => {
    await reachOnSummary();

    await press(/^Método\b.*Tarjeta crédito/);
    await press('Efectivo');

    await summary();
    for (const gone of ['Visa', 'Cuotas', 'Cuota estimada', 'Primer pago', 'Último pago'])
      expect(flat()).not.toContain(gone);
    await fireEvent.press(button('Guardar'));
    await screen.findByText('¡Listo!');
    expect(jest.mocked(createTransaction).mock.calls[0][0].paymentMethod).toBe('CASH');
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it('CA-RF06-68 «Primer pago» lleva a las cuotas; «Cuota estimada» y «Último pago» no se tocan', async () => {
    await reachOnSummary();
    expect(screen.queryByRole('button', { name: /^Cuota estimada/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Último pago/ })).toBeNull();

    await press(/^Primer pago\b.*diciembre 2026/);
    await screen.findByText('¿Cuántas cuotas?');
    expect(button('12 cuotas')).toBeSelected();
    await monthNext();
    await wait(400);
    await press('Siguiente');

    await summary();
    expect(flat()).toContain('Primer pago enero 2027');
  });
});
