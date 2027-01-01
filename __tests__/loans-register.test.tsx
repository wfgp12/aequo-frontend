import { ApiError, NetworkError } from '@/lib/api/client';
import type { DebtWithLoans } from '@/lib/api/debts';
import { act, fireEvent, screen } from '@testing-library/react-native';
import {
  aTheDate,
  aTheNote,
  back,
  advance,
  chooseMethod,
  BANCOLOMBIA,
  fieldValue,
  dataSent,
  leaveToday,
  selectLender,
  setToday,
  save,
  saveFromInterest,
  toInterest,
  toLender,
  toSummary,
  listMock,
  mountRegister,
  newLender,
  DAD,
  DAD_PAID,
  flat,
  registered,
  registerMock,
  next,
  TEXT,
  timesThatReturned,
} from './helpers/loans';
import { resetRouter, router } from './helpers/router-mock';
import { button, pending, NETWORK, textsInOrder } from './helpers/cards';
import { expectAmount } from './helpers/amount';

// Los pasos del registro de un préstamo (criteria/06-prestamos.md, CA-RF34-F10 a F15 y F19, CA-RF35-F01 a F03 y
// CA-RF36-F01 a F04). El backend se simula en el borde del adaptador; hoy es el 28 de noviembre de 2026.
let mockCanReturn = true;
jest.mock('expo-router', () => {
  const mock = require('./helpers/router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => mockCanReturn }),
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
}));

const NEW = '+ Nuevo prestamista';
const JUAN_PAID: DebtWithLoans = { ...DAD_PAID, id: 'juan-pagada', creditor: 'Juan' };
// "Papá" con un interés propio, para ver que el resumen lo conserva
const DAD_WITH_INTEREST: DebtWithLoans = {
  ...DAD,
  interestType: 'FIXED_AMOUNT',
  interestValue: 50000,
};

const percentage = () => screen.getByLabelText('Porcentaje de interés al mes');
const option = (name: string) => button(name);

beforeEach(() => {
  setToday();
  resetRouter();
  mockCanReturn = true;
  listMock().mockReset().mockResolvedValue([BANCOLOMBIA, DAD, DAD_PAID]);
  registerMock().mockReset().mockResolvedValue(registered());
});
afterEach(() => leaveToday());

describe('Paso 1 y encabezado', () => {
  it('CA-RF34-F10 pide el valor y "Siguiente" solo se puede tocar con un valor mayor que cero', async () => {
    await mountRegister();

    expect(screen.getByText('Préstamo recibido')).toBeOnTheScreen();
    expect(button('Cerrar')).toBeOnTheScreen();
    expect(screen.getByText('1 de 5')).toBeOnTheScreen();
    expect(screen.getByText('¿Cuánto te prestaron?')).toBeOnTheScreen();
    expect(next()).toBeDisabled();

    await fireEvent.changeText(fieldValue(), '0');
    expect(next()).toBeDisabled();

    await fireEvent.changeText(fieldValue(), '50000000');
    expectAmount(fieldValue(), '$ 500.000,00');
    expect(next()).not.toBeDisabled();
  });
});

describe('Paso 2: quién te prestó', () => {
  it('CA-RF34-F11 muestra cada persona una sola vez, "+ Nuevo prestamista" y "Atrás"', async () => {
    await toLender();

    expect(await screen.findByRole('button', { name: 'Papá' })).toBeOnTheScreen();
    expect(screen.getByText('2 de 5')).toBeOnTheScreen();
    expect(screen.getAllByText('Papá')).toHaveLength(1);
    expect(screen.getAllByText('Bancolombia')).toHaveLength(1);
    expect(button(NEW)).toBeOnTheScreen();
    expect(back()).toBeOnTheScreen();
    const texts = textsInOrder();
    expect(texts.indexOf('Bancolombia')).toBeLessThan(texts.indexOf('Papá'));
  });

  async function staysTheValueOnReturn() {
    await fireEvent.press(back());
    expect(screen.getByText('¿Cuánto te prestaron?')).toBeOnTheScreen();
    expectAmount(fieldValue(), '$ 500.000,00');
  }

  it('CA-RF34-F12 mientras carga ve el indicador, y "Atrás" conserva el valor', async () => {
    listMock().mockReturnValue(pending<DebtWithLoans[]>().promise);
    await toLender();

    expect(screen.getByLabelText(TEXT.loading)).toBeOnTheScreen();
    await staysTheValueOnReturn();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['otro fallo', new ApiError(500, 'x'), TEXT.errorLoad],
  ])('CA-RF34-F12 %s: avisa y permite reintentar', async (_case, failure, message) => {
    listMock().mockRejectedValueOnce(failure);
    await toLender();

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(back()).toBeOnTheScreen();

    await fireEvent.press(button('Reintentar'));

    expect(await screen.findByRole('button', { name: 'Papá' })).toBeOnTheScreen();
  });

  it('CA-RF34-F12 si falla, "Atrás" conserva el valor', async () => {
    listMock().mockRejectedValue(new NetworkError());
    await toLender();
    await screen.findByText(NETWORK);

    await staysTheValueOnReturn();
  });

  it('CA-RF34-F12 sin préstamos ve solo "+ Nuevo prestamista" y "Atrás" conserva el valor', async () => {
    listMock().mockResolvedValue([]);
    await toLender();

    expect(await screen.findByRole('button', { name: NEW })).toBeOnTheScreen();
    expect(screen.queryByText('Papá')).toBeNull();
    await staysTheValueOnReturn();
  });

  it('CA-RF34-F13 una persona nueva escribe su nombre; "Siguiente" no se puede tocar si está vacío', async () => {
    await toLender();
    await fireEvent.press(await screen.findByRole('button', { name: NEW }));
    const field = screen.getByLabelText('¿Cómo se llama?');

    expect(field.props.maxLength).toBe(50);
    expect(next()).toBeDisabled();
    await fireEvent.changeText(field, '    ');
    expect(next()).toBeDisabled();
    await fireEvent.changeText(field, '  Marta  ');
    await advance();

    expect(await screen.findByText('¿Tiene interés?')).toBeOnTheScreen();
    await saveFromInterest();
    expect(dataSent().creditor).toBe('Marta');
  });
});

describe('Sumar a una deuda que ya existe', () => {
  it('CA-RF35-F01 elegir a quien ya le debes salta el interés, y "Atrás" regresa a "¿Quién te prestó?"', async () => {
    await toLender();
    await selectLender('Papá');

    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    expect(screen.queryByText('¿Tiene interés?')).toBeNull();

    await fireEvent.press(back());
    expect(await screen.findByText('¿Cómo lo recibiste?')).toBeOnTheScreen();
    await fireEvent.press(back());

    expect(await screen.findByText('¿Quién te prestó?')).toBeOnTheScreen();
  });

  it('CA-RF35-F01 el resumen muestra las condiciones que ya tiene y no se envía el interés', async () => {
    listMock().mockResolvedValue([DAD_WITH_INTEREST, DAD_PAID]);
    await toLender();
    await selectLender('Papá');
    await aTheNote();

    expect(flat()).toContain('Condiciones Interés total: $ 50.000');

    await save();
    await screen.findByText('¡Listo!');
    expect(dataSent()).toStrictEqual({
      creditor: 'Papá',
      amount: 500000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
    });
  });

  it('CA-RF35-F02 escribir " papá " es lo mismo que elegir "Papá"', async () => {
    await toLender();
    await screen.findByRole('button', { name: 'Papá' });
    await newLender(' papá ');

    await chooseMethod();
    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    await aTheNote();
    await save();
    await screen.findByText('¡Listo!');
    expect(dataSent()).toStrictEqual({
      creditor: 'Papá',
      amount: 500000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
    });
  });

  it('CA-RF35-F02 "Papa" sin tilde es otra persona y pide el interés', async () => {
    await toLender();
    await screen.findByRole('button', { name: 'Papá' });
    await newLender('Papa');

    expect(await screen.findByText('¿Tiene interés?')).toBeOnTheScreen();
    await saveFromInterest();
    expect(dataSent()).toMatchObject({ creditor: 'Papa', interestType: 'NO_INTEREST' });
  });

  it('CA-RF35-F03 si las deudas de la persona están pagadas, se pregunta el interés', async () => {
    listMock().mockResolvedValue([JUAN_PAID]);
    await toLender();

    await fireEvent.press(await screen.findByRole('button', { name: 'Juan' }));

    expect(await screen.findByText('¿Tiene interés?')).toBeOnTheScreen();
    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    await saveFromInterest();
    expect(dataSent()).toMatchObject({ creditor: 'Juan', interestType: 'NO_INTEREST' });
  });
});

describe('Paso 3: con o sin interés', () => {
  it('CA-RF36-F01 ofrece tres opciones, con "Sin interés" elegida', async () => {
    await toInterest();

    expect(screen.getByText('3 de 5')).toBeOnTheScreen();
    expect(option('Sin interés')).toBeSelected();
    expect(option('Cada mes')).not.toBeSelected();
    expect(option('Valor fijo')).not.toBeSelected();
    expect(back()).toBeOnTheScreen();
    expect(next()).not.toBeDisabled();
  });

  it('CA-RF36-F02 "Cada mes" pide el porcentaje, con coma y hasta 2 decimales', async () => {
    await toInterest();
    await fireEvent.press(option('Cada mes'));

    expect(option('Cada mes')).toBeSelected();
    expect(screen.getByText('Ej: 2 es 2 % al mes')).toBeOnTheScreen();
    expect(next()).toBeDisabled();

    await fireEvent.changeText(percentage(), '1,555');

    expect(percentage()).toHaveDisplayValue('1,55');
  });

  it.each(['', '0', '100,01', '101'])(
    'CA-RF36-F02 con el porcentaje "%s" no se puede seguir',
    async (text) => {
      await toInterest();
      await fireEvent.press(option('Cada mes'));

      await fireEvent.changeText(percentage(), '2');
      await fireEvent.changeText(percentage(), text);

      expect(next()).toBeDisabled();
    },
  );

  it.each([
    ['2', 0.02, 'Interés: 2 % al mes'],
    ['1,5', 0.015, 'Interés: 1,5 % al mes'],
    ['100', 1, 'Interés: 100 % al mes'],
  ])(
    'CA-RF36-F02 "%s" se envía como TASA %s y el resumen dice "%s"',
    async (text, interestValue, terms) => {
      await toInterest();
      await fireEvent.press(option('Cada mes'));
      await fireEvent.changeText(percentage(), text);
      await aTheDate();
      await aTheNote();

      expect(flat()).toContain(`Condiciones ${terms}`);

      await save();
      await screen.findByText('¡Listo!');
      expect(dataSent()).toStrictEqual({
        creditor: 'Juan',
        amount: 500000,
        date: '2026-11-28',
        paymentMethod: 'CASH',
        interestType: 'RATE',
        interestValue,
      });
    },
  );

  it('CA-RF36-F03 "Valor fijo" pide el interés total y se envía como MONTO_FIJO', async () => {
    await toInterest();
    await fireEvent.press(option('Valor fijo'));

    expect(screen.getByText('Es el interés total, no por mes')).toBeOnTheScreen();
    expect(next()).toBeDisabled();
    await fireEvent.changeText(fieldValue(), '0');
    expect(next()).toBeDisabled();
    await fireEvent.changeText(fieldValue(), '5000000');
    await aTheDate();
    await aTheNote();

    expect(flat()).toContain('Condiciones Interés total: $ 50.000');

    await save();
    await screen.findByText('¡Listo!');
    expect(dataSent()).toStrictEqual({
      creditor: 'Juan',
      amount: 500000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
      interestType: 'FIXED_AMOUNT',
      interestValue: 50000,
    });
  });

  it('CA-RF36-F04 "Sin interés" no envía valorInteres, aunque antes hubiera escrito un porcentaje', async () => {
    await toInterest();
    await fireEvent.press(option('Cada mes'));
    await fireEvent.changeText(percentage(), '2');
    await fireEvent.press(option('Sin interés'));

    await saveFromInterest();

    expect(dataSent()).toStrictEqual({
      creditor: 'Juan',
      amount: 500000,
      date: '2026-11-28',
      paymentMethod: 'CASH',
      interestType: 'NO_INTEREST',
    });
  });
});

describe('Pasos 4 y 5', () => {
  it('CA-RF34-F14 la fecha ofrece "Hoy" elegida, "Ayer" y "Otra fecha", y "Atrás" vuelve al medio de pago y al interés', async () => {
    await toInterest();
    await aTheDate();

    expect(screen.getByText('4 de 5')).toBeOnTheScreen();
    expect(button('Hoy')).toBeSelected();
    expect(button('Ayer')).toBeOnTheScreen();
    expect(button('Otra fecha')).toBeOnTheScreen();

    await fireEvent.press(back());
    expect(await screen.findByText('¿Cómo lo recibiste?')).toBeOnTheScreen();
    await fireEvent.press(back());

    expect(await screen.findByText('¿Tiene interés?')).toBeOnTheScreen();
  });

  it('CA-RF34-F15 el resumen muestra valor, quién, condiciones y fecha, con la aclaración', async () => {
    listMock().mockResolvedValue([]);
    await toSummary('Juan');

    expect(screen.getByText('5 de 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nota')).toBeOnTheScreen();
    expect(flat()).toContain('Valor $ 500.000');
    expect(flat()).toContain('Te prestó Juan');
    expect(flat()).toContain('Condiciones Sin interés');
    expect(flat()).toContain('Método Efectivo');
    expect(flat()).toContain('Fecha Hoy');
    expect(screen.getByText(TEXT.borrowedMoney)).toBeOnTheScreen();
    expect(back()).toBeOnTheScreen();
    expect(button('Guardar')).toBeOnTheScreen();
    expect(flat()).not.toMatch(/Categoría|cuota|total/i);
    expect(registerMock()).not.toHaveBeenCalled();
  });
});

describe('Cerrar sin guardar', () => {
  const STEPS: [string, () => Promise<unknown>][] = [
    ['el valor', () => mountRegister()],
    ['quién te prestó', () => toLender()],
    ['el interés', () => toInterest()],
    [
      'el medio de pago',
      async () => {
        await toInterest();
        await advance();
        await screen.findByText('¿Cómo lo recibiste?');
      },
    ],
    [
      'la fecha',
      async () => {
        await toInterest();
        await aTheDate();
      },
    ],
    ['el resumen', () => toSummary()],
  ];

  it.each(STEPS)(
    'CA-RF34-F19 "Cerrar" en %s vuelve a "Mis préstamos" sin guardar',
    async (_step, reach) => {
      await reach();

      await fireEvent.press(button('Cerrar'));
      await act(async () => {});

      expect(timesThatReturned()).toBe(1);
      expect(registerMock()).not.toHaveBeenCalled();
    },
  );

  it('CA-RF34-F19 si no hay pantalla anterior, "Cerrar" va a "Mis préstamos"', async () => {
    mockCanReturn = false;
    await mountRegister();

    await fireEvent.press(button('Cerrar'));

    expect(router.back).not.toHaveBeenCalled();
    expect(timesThatReturned()).toBe(1);
  });
});
