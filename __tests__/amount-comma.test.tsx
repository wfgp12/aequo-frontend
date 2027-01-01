import { createPurchase } from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { createTransaction } from '@/lib/api/transactions';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { EMPTY_AMOUNT, eraseLast, typeKeys, expectAmount, shownAmount } from './helpers/amount';
import { leaveClock, useClock } from './helpers/card-purchase';
import { disk, resetDevice } from './helpers/device-storage';
import { inDialog, openRegister, press, settle } from './helpers/draft';
import {
  amountField,
  chip,
  chooseVisa,
  DESKTOP,
  MOBILE,
  save,
  serve,
  setWidth,
} from './helpers/register-desktop';

// El valor con centavos en el registro, por pasos y en escritorio, y los borradores sin enviar
// (criteria/20-amount-cents.md, issue #165). El punto y la coma ya no cuentan (sustituye a CA-RF06-123, 124 y 127).
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn(async () => {}) } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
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

const create = jest.mocked(createTransaction);
const sentAmount = () => create.mock.calls[0][0].amount;

beforeEach(() => {
  resetDevice();
  useClock();
  serve();
});
afterEach(() => leaveClock());

/** Móvil: teclea el valor y, si se puede, recorre los pasos hasta el resumen. */
async function mobile(typed: string) {
  setWidth(MOBILE);
  await openRegister();
  await typeKeys(amountField, typed);
}
async function toSummary() {
  await press('Siguiente');
  await press('Alimentación');
  await press('Tarjeta débito');
  await press('Hoy');
  await screen.findByText('5 de 5');
}

/** Escritorio: el formulario con categoría y método elegidos y el valor tecleado. */
async function desktop(typed: string, method = 'Tarjeta débito') {
  setWidth(DESKTOP);
  const view = await openRegister();
  await screen.findByRole('button', { name: 'Alimentación' });
  await fireEvent.press(chip('Alimentación'));
  if (method) await fireEvent.press(chip(method));
  await typeKeys(amountField, typed);
  return view;
}

async function confirm() {
  await fireEvent.press(save());
  await settle();
}

const SENT: [string, number][] = [
  ['150075', 1500.75],
  ['29', 0.29],
  ['57', 0.57], // 57 * 0.01 daría 0.5700000000000001
  ['4500000', 45000],
  ['1500.75', 1500.75],
];

describe('El registro con centavos', () => {
  it.each(SENT)(
    'CA-RF06-182 por pasos: al teclear «%s» el backend recibe %d',
    async (typed, sent) => {
      await mobile(typed);
      await toSummary();

      await confirm();

      expect(sentAmount()).toBe(sent);
    },
  );

  it.each(SENT)(
    'CA-RF06-182 en escritorio: al teclear «%s» el backend recibe %d',
    async (typed, sent) => {
      await desktop(typed);

      await confirm();

      expect(sentAmount()).toBe(sent);
    },
  );

  it('CA-RF06-175 sin valor, «Siguiente» sigue deshabilitado y el campo se ve «$ 0,00»', async () => {
    await mobile('');

    expect(amountField().props.placeholder).toBe(EMPTY_AMOUNT);
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('CA-RF06-183 por pasos, «$ 0,01» habilita «Siguiente» y «$ 0,00» no', async () => {
    await mobile('0');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();

    await typeKeys(amountField, '1');

    expectAmount(amountField(), '$ 0,01');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled();
  });

  it('CA-RF06-183 en escritorio, «$ 0,01» habilita «Guardar» y «$ 0,00» no', async () => {
    await desktop('0');
    expect(save()).toBeDisabled();

    await typeKeys(amountField, '1');

    expectAmount(amountField(), '$ 0,01');
    expect(save()).toBeEnabled();
  });

  it.each([
    ['150075', '$ 1.500,75'],
    ['4500000', '$ 45.000'],
  ])('CA-RF06-192 por pasos, con «%s» el resumen y el aviso dicen «%s»', async (typed, shown) => {
    const exact = new RegExp(`\\${shown}(?![\\d,.]*\\d)`);
    await mobile(typed);
    await toSummary();

    expect(screen.getAllByText(exact).length).toBeGreaterThan(0);

    await confirm();
    await screen.findByText('¡Listo!');
    expect(
      screen.getByText(new RegExp(`Registramos tu egreso de ${exact.source}`)),
    ).toBeOnTheScreen();
  });

  it('CA-RF06-192 en escritorio, el resumen dice el valor con sus centavos', async () => {
    await desktop('150075');

    expect(screen.getAllByText(/\$ 1\.500,75/).length).toBeGreaterThan(0);

    await confirm();
    expect(await screen.findByText(/Registramos tu egreso de \$ 1\.500,75/)).toBeOnTheScreen();
  });

  it('CA-RF06-192 la compra con tarjeta dice el valor con sus centavos y envía lo que se ve', async () => {
    await desktop('150075', '');
    await chooseVisa();
    await settle();

    expect(screen.getAllByText(/\$ 1\.500,75/).length).toBeGreaterThan(0);

    await confirm();

    expect(jest.mocked(createPurchase).mock.calls[0][1]).toMatchObject({ value: 1500.75 });
    // La cuota la calcula el backend y se redondea al peso
    expect(
      await screen.findByText(
        /Registramos tu compra de \$ 1\.500,75 en Alimentación con Visa Bancolombia, .* de \$ 119\.802\./,
      ),
    ).toBeOnTheScreen();
  });
});

describe('Borradores sin enviar', () => {
  /** Un borrador como lo dejaba la versión anterior: el valor en pesos enteros, sin centavos. */
  function oldDraft(value: string, unconfirmed = false) {
    const category = {
      id: 'cat-1',
      name: 'Alimentación',
      type: 'EXPENSE',
      isDefault: true,
      systemKey: 'FOOD',
      icon: 'TAG' as const,
      entries: 0,
      usageCount: 0,
    };
    disk.set(
      'aequo.draft.u1.EXPENSE.form',
      JSON.stringify({
        data: {
          value,
          category,
          method: 'DEBIT',
          date: '2026-11-19',
          description: '',
          choice: {
            card: null,
            installments: '1',
            custom: false,
            firstPayment: '2026-11',
            preview: null,
          },
        },
        isToday: true,
        done: [],
      }),
    );
    if (!unconfirmed) return;
    disk.set(
      'aequo.draft.u1.EXPENSE.send',
      JSON.stringify({
        key: '24e2111e-e345-43f4-bf40-d4eb92e49404',
        request: JSON.stringify({
          transaction: {
            type: 'EXPENSE',
            amount: Number(value),
            date: '2026-11-19',
            categoryId: 'cat-1',
            paymentMethod: 'DEBIT',
          },
        }),
        firstSentAt: Date.now(),
        unconfirmed: true,
        purchase: false,
        otherKeyDoubt: false,
      }),
    );
  }

  it('CA-RF06-190 un borrador de antes del cambio no se divide entre 100', async () => {
    oldDraft('45000');
    setWidth(DESKTOP);
    await openRegister();

    expectAmount(amountField(), '$ 45.000,00');

    await confirm();
    expect(sentAmount()).toBe(45000);
  });

  it('CA-RF06-190 en el registro por pasos, lo mismo', async () => {
    oldDraft('45000');
    setWidth(MOBILE);
    await openRegister();

    expectAmount(amountField(), '$ 45.000,00');

    await toSummary();
    await confirm();
    expect(sentAmount()).toBe(45000);
  });

  it('CA-RF06-190 con un envío sin confirmar, reintentar sin cambios usa la misma clave', async () => {
    oldDraft('45000', true);
    create.mockRejectedValueOnce(new NetworkError());
    setWidth(DESKTOP);
    await openRegister();
    expectAmount(amountField(), '$ 45.000,00');

    await confirm();

    expect(create.mock.calls[0]).toEqual([
      expect.objectContaining({ amount: 45000 }),
      '24e2111e-e345-43f4-bf40-d4eb92e49404',
    ]);
  });

  it('CA-RF06-191 un egreso con centavos a medio llenar se recupera igual', async () => {
    const view = await desktop('150075');
    await settle();
    await view.close();

    await openRegister();

    expectAmount(amountField(), '$ 1.500,75');
    await confirm();
    expect(sentAmount()).toBe(1500.75);
  });

  it('CA-RF06-191 tras «Empezar de nuevo» el campo vuelve a «$ 0,00»', async () => {
    const view = await desktop('150075');
    await settle();
    await view.close();
    await openRegister();

    await press('Empezar de nuevo');
    await fireEvent.press(inDialog('Empezar de nuevo'));
    await settle();

    expect(amountField()).toHaveDisplayValue('');
    expect(amountField().props.placeholder).toBe(EMPTY_AMOUNT);
    await typeKeys(amountField, '35');
    expectAmount(amountField(), '$ 0,35');
  });
});

describe('El teclado en el registro', () => {
  const numeric = (field: ReturnType<typeof amountField>) =>
    expect(field.props.keyboardType).toBe('number-pad');
  const text = (field: ReturnType<typeof amountField>) => {
    expect([undefined, 'default']).toContain(field.props.keyboardType);
    expect([undefined, 'text']).toContain(field.props.inputMode);
  };

  it('CA-RF06-197 en el registro el valor y las cuotas son numéricos; la nota, de texto', async () => {
    await desktop('45000', '');
    await chooseVisa();
    await fireEvent.press(chip('Otra'));

    numeric(amountField());
    numeric(screen.getByLabelText('Número de cuotas'));
    text(screen.getByLabelText('Nota'));
  });

  it('CA-RF06-197 el buscador de categorías es de texto', async () => {
    await mobile('45000');

    await press('Siguiente');

    text(await screen.findByLabelText('Buscar categoría'));
  });
});

describe('El número grande del paso 1 cabe entero', () => {
  /** El tamaño de letra del valor que se ve (no el del campo donde se escribe); sin tamaño en su estilo, 36. */
  const size = () => {
    const shown = screen.getByText(shownAmount(amountField()), { includeHiddenElements: true });
    return StyleSheet.flatten(shown.props.style)?.fontSize ?? 36;
  };
  const narrow = async () => {
    setWidth(320);
    return openRegister();
  };
  /** «$ 999.999.999.999,00», 20 caracteres: a 36 px mide 360 y el campo, 280. */
  const expectLongest = () => {
    expectAmount(amountField(), '$ 999.999.999.999,00');
    expect(size()).toBeLessThanOrEqual(28);
    expect(size()).toBeGreaterThanOrEqual(24);
  };

  it('CA-RNF05-194 al teclear: hasta «$ 15.000.000,00» no cambia, después se reduce y al borrar vuelve', async () => {
    await narrow();

    await typeKeys(amountField, '1500000000');
    expectAmount(amountField(), '$ 15.000.000,00');
    expect(size()).toBe(36);

    // «$ 150.000.000,00», 16 caracteres: a 36 px mide 288 y ya no cabe en 280
    await typeKeys(amountField, '0');
    expectAmount(amountField(), '$ 150.000.000,00');
    expect(size()).toBeLessThanOrEqual(35);
    expect(size()).toBeGreaterThanOrEqual(24);

    await eraseLast(amountField);
    expect(size()).toBe(36);
  });

  it('CA-RNF05-194 al pegar «$ 999.999.999.999,00» se reduce para verse entero', async () => {
    await narrow();

    await fireEvent.changeText(amountField(), '$ 999.999.999.999,00');

    expectLongest();
  });

  it('CA-RNF05-194 al recuperar un borrador con ese valor se ve reducido', async () => {
    const view = await narrow();
    await fireEvent.changeText(amountField(), '99999999999900');
    await settle();
    await view.close();

    await openRegister();

    expectLongest();
  });
});
