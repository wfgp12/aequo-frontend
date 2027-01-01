import './helpers/debt-register-mocks';
import Categories from '@/app/categories';
import RecurringIncomes from '@/app/recurring-incomes';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { listCategories } from '@/lib/api/categories';
import { NetworkError } from '@/lib/api/client';
import { generateRecurringIncomes, listRecurringIncomes } from '@/lib/api/recurring-incomes';
import { createTransaction, type ListedTransaction } from '@/lib/api/transactions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { FOOD } from './helpers/card-purchase';
import { pending, textsInOrder } from './helpers/cards';
import {
  amountField,
  back,
  button,
  debtsAsked,
  holdDebts,
  inScreenOrder,
  mount,
  noteField,
  NOTE_STEP,
  openRegister,
  OPTION_LOAN,
  OPTION_PAYMENT,
  prepare,
  QUESTION_EXPENSE,
  QUESTION_INCOME,
  save,
  see,
  settle,
  tap,
  toType,
  writeNote,
  writeValue,
  fromMethodToSummary,
  gone,
} from './helpers/debt-register';
import { classesOf, drawn } from './helpers/jsx-spy';
import * as loans from './helpers/loans';
import { chip, DESKTOP, MOBILE, setWidth } from './helpers/register-desktop';
import { expectAmount } from './helpers/amount';

// La pregunta por el tipo, la opción de préstamo o abono y el escritorio (criteria/23-debts-from-register.md,
// CA-RF05-R01 a R08 y R18 a R20, issue #176). Hoy es el 31 de diciembre de 2026.
jest.mock('@/lib/api/recurring-incomes');
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);

const EITHER_OPTION = /Abono a un préstamo|Me prestaron/;
const categories = jest.mocked(listCategories);
const create = jest.mocked(createTransaction);

beforeEach(() => {
  prepare();
  drawn.length = 0;
});
afterEach(() => jest.useRealTimers());

describe('La pregunta por el tipo (móvil)', () => {
  it.each([
    ['EXPENSE' as const, QUESTION_EXPENSE],
    ['INCOME' as const, QUESTION_INCOME],
  ])('CA-RF05-R01 el paso 2 de %s pregunta «%s»', async (type, question) => {
    await toType(type);

    expect(screen.getByText(question)).toBeOnTheScreen();
    gone('¿En qué categoría?');
    expect(screen.getByLabelText('Buscar categoría')).toBeOnTheScreen();
    expect(screen.getByText('+ Agregar categoría')).toBeOnTheScreen();
  });

  it.each([
    ['EXPENSE' as const, 'Tipo de egreso', 'Alimentación', OPTION_PAYMENT],
    ['INCOME' as const, 'Tipo de ingreso', 'Salario', OPTION_LOAN],
  ])(
    'CA-RF05-R02 en escritorio el campo de %s se titula «%s» en lugar de «Categoría»',
    async (type, title, category, option) => {
      setWidth(DESKTOP);
      await openRegister(type);
      await screen.findByRole('button', { name: category });

      expect(screen.getByText(title)).toBeOnTheScreen();
      expect(button(option)).toBeOnTheScreen();
      // «Categoría» queda solo como fila del resumen (D5)
      const texts = textsInOrder();
      expect(texts.slice(0, texts.indexOf('Resumen'))).not.toContain('Categoría');
    },
  );
});

describe('La opción', () => {
  const WIDTHS: [string, number][] = [
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ];

  async function categoriesStep(type: 'INCOME' | 'EXPENSE', width: number, first: string) {
    setWidth(width);
    if (width === MOBILE) await toType(type);
    else await openRegister(type);
    await screen.findByRole('button', { name: first });
  }

  it.each(WIDTHS)(
    'CA-RF05-R03 (%s) el egreso ofrece «Abono a un préstamo» antes del buscador y de las categorías',
    async (_c, width) => {
      await categoriesStep('EXPENSE', width, 'Alimentación');

      expect(button(OPTION_PAYMENT)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: OPTION_LOAN })).toBeNull();
      const shown = inScreenOrder();
      const at = ['Abono a un préstamo', 'Le pago a quien me prestó', 'Buscar categoría'].map(
        (text) => shown.indexOf(text),
      );
      expect(at).not.toContain(-1);
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(at[2]).toBeLessThan(shown.indexOf('Alimentación'));
    },
  );

  it.each(WIDTHS)(
    'CA-RF05-R04 (%s) el ingreso ofrece «Me prestaron» antes del buscador y de las categorías',
    async (_c, width) => {
      await categoriesStep('INCOME', width, 'Salario');

      expect(button(OPTION_LOAN)).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: OPTION_PAYMENT })).toBeNull();
      const shown = inScreenOrder();
      const at = ['Me prestaron', 'No cuenta como ingreso tuyo', 'Buscar categoría'].map((text) =>
        shown.indexOf(text),
      );
      expect(at).not.toContain(-1);
      expect(at).toEqual([...at].sort((a, b) => a - b));
      expect(at[2]).toBeLessThan(shown.indexOf('Salario'));
    },
  );

  it.each([
    ['las categorías aún cargan', () => categories.mockReturnValue(pending<never>().promise)],
    ['las categorías fallan', () => categories.mockRejectedValue(new NetworkError())],
  ])('CA-RF05-R05 si %s, la opción se ve y se puede tocar', async (_c, breakIt) => {
    breakIt();
    await toType('EXPENSE');

    await tap(OPTION_PAYMENT);

    await see('¿A quién le abonas?');
  });

  it('CA-RF05-R05 si la búsqueda no encuentra nada, la opción sigue ahí', async () => {
    await toType('INCOME');
    await screen.findByRole('button', { name: 'Salario' });

    await fireEvent.changeText(screen.getByLabelText('Buscar categoría'), 'zzz');

    expect(screen.getByText('No encontramos categorías con ese nombre.')).toBeOnTheScreen();
    await tap(OPTION_LOAN);
    await see('¿Quién te prestó?');
  });

  it.each([
    ['EXPENSE' as const, OPTION_PAYMENT],
    ['INCOME' as const, OPTION_LOAN],
  ])('CA-RF05-R05 ver la opción en %s no consulta los préstamos', async (type, option) => {
    await toType(type);

    expect(button(option)).toBeOnTheScreen();
    expect(debtsAsked()).toBe(0);
  });

  it('CA-RF05-R06 una categoría sigue al método de pago y se guarda como hoy', async () => {
    await toType('EXPENSE');

    await tap('Alimentación');
    await see('¿Cómo pagaste?');
    await tap('Efectivo');
    await tap('Hoy');
    await save();

    expect(create.mock.calls[0][0]).toEqual({
      type: 'EXPENSE',
      amount: 100000,
      date: '2026-12-31',
      categoryId: FOOD.id,
      paymentMethod: 'CASH',
    });
    expect(loans.pay()).not.toHaveBeenCalled();
  });

  it('CA-RF05-R06 la opción no aparece en «Mis categorías»', async () => {
    await mount(<Categories />);

    expect((await screen.findAllByText('Alimentación')).length).toBeGreaterThan(0);
    gone(EITHER_OPTION);
  });

  it('CA-RF05-R06 la opción no aparece al editar un movimiento', async () => {
    const item: ListedTransaction = {
      id: 't1',
      type: 'EXPENSE',
      amount: 45000,
      date: '2026-12-30',
      categoryId: FOOD.id,
      category: FOOD,
      paymentMethod: 'CASH',
      description: '',
      flowType: 'REGULAR',
      createdAt: '2026-12-30T15:00:00.000Z',
    };
    await mount(<EditTransactionSheet item={item} onClose={() => {}} onChanged={() => {}} />);

    await tap(/^Categoría, /);

    expect(await screen.findByRole('button', { name: 'Transporte' })).toBeOnTheScreen();
    gone(EITHER_OPTION);
  });

  it('CA-RF05-R06 la opción no aparece en los ingresos recurrentes', async () => {
    jest.mocked(listRecurringIncomes).mockResolvedValue([]);
    jest.mocked(generateRecurringIncomes).mockResolvedValue([]);
    await mount(<RecurringIncomes />);
    await tap('+ Agregar ingreso recurrente');

    await fireEvent.press(await screen.findByText('Elegir categoría'));

    expect(await screen.findByRole('button', { name: 'Salario' })).toBeOnTheScreen();
    gone(EITHER_OPTION);
  });

  it.each([
    ['EXPENSE' as const, OPTION_PAYMENT, '¿A quién le abonas?', /^Papá, /, 'Cómo pagaste'],
    ['INCOME' as const, OPTION_LOAN, '¿Quién te prestó?', /^Papá$/, 'Cómo lo recibiste'],
  ])(
    'CA-RF05-R07 en %s elegir la opción conserva el valor hasta el resumen, sin volver a pedirlo',
    async (type, option, first, person, question) => {
      await toType(type);

      await tap(option);
      await see(first);
      await tap(person);
      await see(`¿${question}?`);
      await fromMethodToSummary();

      expect(loans.flat()).toContain('Valor $ 100.000');
    },
  );

  it('CA-RF05-R07 un valor con centavos viaja igual', async () => {
    await openRegister('EXPENSE');
    await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), '150050');
    await tap('Siguiente');
    await tap(OPTION_PAYMENT);
    await tap(/^Papá, /);
    await fromMethodToSummary();

    await save();

    expect(loans.paymentSent().amount).toBe(1500.5);
  });

  it('CA-RF05-R07 corregir la categoría desde el resumen ofrece la opción y solo queda el valor', async () => {
    await toType('EXPENSE');
    await tap('Alimentación');
    await tap('Tarjeta débito');
    await tap('Ayer');
    await see(NOTE_STEP);
    await writeNote('almuerzo');

    await tap(/^Categoría /);
    await tap(OPTION_PAYMENT);
    await see('¿A quién le abonas?');
    await back();

    await see(QUESTION_EXPENSE);
    expect(button('Alimentación')).not.toBeSelected();
    await tap('Alimentación');
    // Sigue al método, sin saltar al resumen, y no queda nada de lo anterior
    await see('¿Cómo pagaste?');
    expect(button('Tarjeta débito')).not.toBeSelected();
    await tap('Efectivo');
    expect(button('Hoy')).toBeSelected();
    await tap('Hoy');
    await see(NOTE_STEP);
    expect(noteField()).toHaveDisplayValue('');
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    ['EXPENSE' as const, OPTION_PAYMENT],
    ['INCOME' as const, OPTION_LOAN],
  ])(
    'CA-RF05-R08 la opción de %s se anuncia con sus dos frases y mide al menos 44 px',
    async (type, option) => {
      await toType(type);

      expect(button(option)).toBeOnTheScreen();
      const props = drawn.filter((p) => p.accessibilityLabel === option && p.onPress).at(-1);
      const tall = classesOf(props).some((name) => {
        const match = name.match(/^(?:min-h|h|size)-(?:\[(\d+)px\]|(\d+))$/);
        return match !== null && Number(match[1] ?? Number(match[2]) * 4) >= 44;
      });
      expect(tall).toBe(true);
    },
  );
});

describe('Escritorio', () => {
  beforeEach(() => setWidth(DESKTOP));

  async function filledForm(value: string) {
    await openRegister('EXPENSE');
    await screen.findByRole('button', { name: 'Alimentación' });
    if (value) await writeValue(value);
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta débito'));
    await tap('Ayer');
    await writeNote('almuerzo');
  }

  it('CA-RF05-R18 la opción reemplaza el formulario por los pasos, hasta la confirmación', async () => {
    await filledForm('100000');

    await tap(OPTION_PAYMENT);

    await see('¿A quién le abonas?');
    expect(screen.queryByLabelText('Buscar categoría')).toBeNull();
    expect(screen.queryByLabelText('Nota')).toBeNull();
    await tap(/^Papá, /);
    await see('¿Cómo pagaste?');
    await fromMethodToSummary();
    // La fecha y la nota del formulario no pasan a la rama
    expect(loans.flat()).toContain('Fecha Hoy');
    expect(noteField()).toHaveDisplayValue('');
    await save();
    await see('¡Listo!');
    expect(screen.getByText('Registramos tu abono de $ 100.000 a Papá.')).toBeOnTheScreen();
    expect(loans.paymentSent()).toStrictEqual({
      amount: 100000,
      date: '2026-12-31',
      paymentMethod: 'CASH',
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('CA-RF05-R18 el préstamo sigue los mismos pasos y la carga se ve igual', async () => {
    holdDebts();
    await openRegister('INCOME');
    await screen.findByRole('button', { name: 'Salario' });
    await writeValue('100000');

    await tap(OPTION_LOAN);

    await see('¿Quién te prestó?');
    expect(screen.getByLabelText('Cargando tus préstamos')).toBeOnTheScreen();
  });

  it('CA-RF05-R18 «Atrás» en el primer paso vuelve al formulario solo con el valor', async () => {
    await filledForm('100000');
    await tap(OPTION_PAYMENT);
    await see('¿A quién le abonas?');

    await back();

    expectAmount(amountField(), '$ 100.000,00');
    expect(await screen.findByRole('button', { name: 'Alimentación' })).not.toBeSelected();
    expect(button('Tarjeta débito')).not.toBeSelected();
    expect(button('Hoy')).toBeSelected();
    expect(noteField()).toHaveDisplayValue('');
  });

  it.each([
    [
      'EXPENSE' as const,
      OPTION_PAYMENT,
      '¿Cuánto fue el abono?',
      'Alimentación',
      '¿A quién le abonas?',
    ],
    ['INCOME' as const, OPTION_LOAN, '¿Cuánto te prestaron?', 'Salario', '¿Quién te prestó?'],
  ])(
    'CA-RF05-R19 sin valor, la rama de %s empieza pidiendo «%s»',
    async (type, option, question, category, next) => {
      await openRegister(type);
      await screen.findByRole('button', { name: category });

      await tap(option);

      await see(question);
      expect(button('Siguiente')).toBeDisabled();
      await writeValue('0');
      expect(button('Siguiente')).toBeDisabled();
      await writeValue('100000');
      expect(button('Siguiente')).not.toBeDisabled();
      await tap('Siguiente');
      await see(next);
    },
  );

  it.each([
    ['EXPENSE' as const, OPTION_PAYMENT, '¿Cuánto fue el abono?', 'Alimentación'],
    ['INCOME' as const, OPTION_LOAN, '¿Cuánto te prestaron?', 'Salario'],
  ])(
    'CA-RF05-R19 al pedir el valor (%s), «Atrás» vuelve al formulario',
    async (type, option, question, category) => {
      await openRegister(type);
      await screen.findByRole('button', { name: category });
      await tap(option);
      await see(question);

      await back();

      expect(await screen.findByRole('button', { name: category })).toBeOnTheScreen();
      expect(button(option)).toBeOnTheScreen();
      gone(question);
    },
  );

  it('CA-RF05-R19 la fecha y la nota del formulario no pasan a la rama', async () => {
    await filledForm('');
    await tap(OPTION_PAYMENT);
    await writeValue('100000');
    await tap('Siguiente');
    await tap(/^Papá, /);
    await tap('Efectivo');

    expect(button('Hoy')).toBeSelected();
    await tap('Siguiente');
    await see(NOTE_STEP);
    expect(noteField()).toHaveDisplayValue('');
  });

  it('CA-RF05-R20 cruzar los 768 px no pierde el paso ni lo elegido', async () => {
    setWidth(MOBILE);
    await toType('EXPENSE');
    await tap(OPTION_PAYMENT);
    await tap(/^Papá, /);
    await tap('Transferencia');
    await tap('Ayer');

    await act(async () => setWidth(DESKTOP));
    await settle();

    expect(screen.getByText('¿Cuándo fue?')).toBeOnTheScreen();
    expect(button('Ayer')).toBeSelected();
    await tap('Siguiente');
    await see(NOTE_STEP);

    await act(async () => setWidth(MOBILE));
    await settle();

    expect(screen.getByText(NOTE_STEP)).toBeOnTheScreen();
    await save();
    expect(loans.pay().mock.calls[0][0]).toBe('deuda-papa');
    expect(loans.paymentSent()).toStrictEqual({
      amount: 100000,
      date: '2026-12-30',
      paymentMethod: 'TRANSFER',
    });
  });
});
