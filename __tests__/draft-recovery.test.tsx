import { createPurchase, getInstallmentPreview, listCards } from '@/lib/api/cards';
import { listCategories } from '@/lib/api/categories';
import { ApiError, NetworkError } from '@/lib/api/client';
import { createTransaction, MAX_DESCRIPTION } from '@/lib/api/transactions';
import { longDate } from '@/lib/utils/dates';
import { fireEvent, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import {
  FOOD,
  installmentOf,
  leaveClock,
  useClock,
  VISA_T,
  wait,
  writeValue,
} from './helpers/card-purchase';
import { device, disk, releaseWrites, resetDevice } from './helpers/device-storage';
import {
  BETO,
  button,
  inDialog,
  openRegister,
  press,
  RECOVERED,
  RESTART,
  settle,
  toMobileSummary,
  WARNING,
} from './helpers/draft';
import {
  amountField,
  chip,
  chooseVisa,
  DESKTOP,
  fillIn,
  indicators,
  MOBILE,
  modals,
  noteField,
  save,
  serve,
  setWidth,
  TRANSPORT,
  writeAmount,
} from './helpers/register-desktop';
import { openModals } from './helpers/sheets';
import { expectAmount } from './helpers/amount';
import { dismissWindow } from './helpers/feedback';

// Recuperar el borrador y «Empezar de nuevo» (criteria/14-borrador-registro.md, CA-RF06-71 a 79, 83 a 87, 90, 96 y
// 106 a 108, issue #145). Cerrar y volver a abrir simula una recarga. Hoy es el 19 de noviembre de 2026.
let mockType = 'EXPENSE';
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
  useLocalSearchParams: () => ({ type: mockType }),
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
const preview = jest.mocked(getInstallmentPreview);

type View = { close: () => Promise<void> };
async function open() {
  const view = await openRegister();
  return view;
}
async function reload(view: View) {
  await view.close();
  return open();
}
const step = async (n: number) => expect(await screen.findByText(`${n} de 5`)).toBeOnTheScreen();
const expectEmpty = async () => {
  expect((await screen.findByLabelText('Monto en pesos')).props.value).toBe('');
  expect(screen.queryByText(RECOVERED)).toBeNull();
};
async function typed(view: Promise<View> | View) {
  const opened = await view;
  await screen.findByRole('button', { name: 'Alimentación' });
  await fillIn();
  await settle();
  return opened;
}
async function typedCard() {
  const view = await open();
  await screen.findByRole('button', { name: 'Alimentación' });
  await writeAmount('1254700');
  await fireEvent.press(chip('Alimentación'));
  await chooseVisa();
  await settle();
  return view;
}

beforeEach(() => {
  mockType = 'EXPENSE';
  resetDevice();
  setWidth(MOBILE);
  useClock();
  serve();
});
afterEach(() => {
  leaveClock();
  jest.restoreAllMocks();
});

describe('Guardar y recuperar', () => {
  it('CA-RF06-71 lo escrito queda en el teléfono al momento, sin enviar nada', async () => {
    setWidth(DESKTOP);
    await typed(open());

    await fireEvent.changeText(noteField(), 'almuerzo');
    await settle();

    expect([...disk.values()].join('')).toContain('almuerzo');
    expect(create).not.toHaveBeenCalled();
    expect(createPurchase).not.toHaveBeenCalled();
  });

  it('CA-RF06-72 con solo el monto escrito vuelve al primer paso', async () => {
    const view = await open();
    await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), '4500000');
    await settle();

    await reload(view);

    await step(1);
    expectAmount(screen.getByLabelText('Monto en pesos'), '$ 45.000,00');
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
  });

  it.each([
    ['la categoría', 3, async () => press('Alimentación')],
    [
      'el método',
      4,
      async () => {
        await press('Alimentación');
        await press('Tarjeta débito');
      },
    ],
  ])('CA-RF06-72 tras confirmar %s vuelve al paso %i', async (_c, expected, advance) => {
    const view = await open();
    await writeValue('45000');
    await advance();

    await reload(view);

    await step(expected);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
  });

  it('CA-RF06-72 con todo completo vuelve al resumen, y «Atrás» entre pasos no borra nada', async () => {
    const view = await open();
    await toMobileSummary();
    await fireEvent.changeText(screen.getByLabelText('Nota'), 'almuerzo');
    await press('Atrás');

    await reload(view);

    await step(5);
    expect(screen.getByLabelText('Nota').props.value).toBe('almuerzo');
    await press('Guardar');
    expect(create.mock.calls[0][0]).toEqual({
      type: 'EXPENSE',
      amount: 45000,
      date: '2026-11-19',
      categoryId: 'cat-1',
      paymentMethod: 'DEBIT',
      description: 'almuerzo',
    });
  });

  it('CA-RF06-72 con la tarjeta elegida pero sin confirmar las cuotas vuelve a las cuotas', async () => {
    const view = await open();
    await writeValue('1254700');
    await press('Alimentación');
    await press('Tarjeta crédito');
    await press(/^Visa Bancolombia/);

    await reload(view);

    expect(await screen.findByText('¿Cuántas cuotas?')).toBeOnTheScreen();
  });

  it('CA-RF06-73 en escritorio los campos vienen llenos, aunque se escribiera en móvil', async () => {
    const view = await open();
    await toMobileSummary();
    setWidth(DESKTOP);

    await reload(view);

    expectAmount(await screen.findByLabelText('Monto en pesos'), '$ 45.000,00');
    expect(await screen.findByRole('button', { name: 'Alimentación' })).toBeSelected();
    expect(chip('Tarjeta débito', true)).toBeOnTheScreen();
    expect(save()).toBeEnabled();
  });

  it('CA-RF06-74 el borrador del egreso no aparece en el ingreso y sigue ahí', async () => {
    setWidth(DESKTOP);
    let view = await typed(open());
    mockType = 'INCOME';
    view = await reload(view);
    await expectEmpty();

    mockType = 'EXPENSE';
    await reload(view);

    expectAmount(amountField(), '$ 45.000,00');
  });

  it.each([
    ['egreso', 'EXPENSE', '$ 70.000,00'],
    ['ingreso', 'INCOME', '$ 45.000,00'],
  ])('CA-RF06-88 guardar el %s conserva el borrador del otro tipo', async (_c, saved, other) => {
    setWidth(DESKTOP);
    let view = await typed(open());
    mockType = 'INCOME';
    view = await reload(view);
    await press('Salario');
    await writeAmount('70000');
    await press('Efectivo');
    mockType = 'EXPENSE';
    view = await reload(view);
    expectAmount(amountField(), '$ 45.000,00');

    mockType = saved;
    view = await reload(view);
    await press('Guardar');
    await screen.findByText('¡Listo!');
    mockType = saved === 'EXPENSE' ? 'INCOME' : 'EXPENSE';
    await reload(view);

    expectAmount(amountField(), other);
  });

  it('CA-RF06-75 otra persona no ve el borrador; la dueña lo sigue teniendo', async () => {
    setWidth(DESKTOP);
    const view = await typed(open());
    await view.close();

    const other = await openRegister(BETO);
    await expectEmpty();
    await other.close();
    await open();

    expectAmount(amountField(), '$ 45.000,00');
  });

  it('CA-RF06-75 lo que escribe la segunda persona no pisa lo de la primera', async () => {
    setWidth(DESKTOP);
    const ana = await typed(open());
    await ana.close();
    const beto = await openRegister(BETO);
    await writeAmount('99000');
    await settle();
    await beto.close();

    const again = await open();
    expectAmount(amountField(), '$ 45.000,00');
    await again.close();
    await openRegister(BETO);

    expectAmount(amountField(), '$ 99.000,00');
  });

  it.each([
    ['sin escribir nada', async () => {}],
    [
      'después de borrar lo escrito',
      async () => {
        await writeAmount('45000');
        await settle();
        await writeAmount('');
        await settle();
      },
    ],
  ])('CA-RF06-76 %s no queda borrador', async (_c, act) => {
    const view = await open();
    await screen.findByLabelText('Monto en pesos');
    await act();

    await reload(view);

    await expectEmpty();
  });

  it('CA-RF06-77 mientras lee el borrador muestra que está cargando, no un formulario vacío', async () => {
    device.hangReads = true;

    await open();

    expect(screen.queryByLabelText('Monto en pesos')).toBeNull();
    expect(indicators()).toBeGreaterThan(0);
  });

  it.each([
    ['leer falla', () => (device.failReads = true)],
    ['escribir falla', () => (device.failWrites = true)],
  ])('CA-RF06-78 si %s, se puede registrar igual', async (_c, breakIt) => {
    setWidth(DESKTOP);
    breakIt();
    await typed(open());

    await press('Guardar');

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-78 si lo guardado está dañado, empieza vacío y deja registrar', async () => {
    setWidth(DESKTOP);
    const view = await typed(open());
    expect(disk.size).toBeGreaterThan(0);
    for (const key of disk.keys()) disk.set(key, '{roto');

    await reload(view);

    await expectEmpty();
    await typed({ close: async () => {} });
    await press('Guardar');
    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
  });

  it('CA-RF06-79 con los textos más largos se recupera todo y ningún valor pasa de 2048 bytes', async () => {
    setWidth(DESKTOP);
    const category = {
      ...FOOD,
      name: 'Ñ'.repeat(40),
      isDefault: false,
      systemKey: null,
      icon: 'TAG' as const,
    } as never;
    const card = { ...VISA_T, name: 'É'.repeat(50) };
    jest.mocked(listCategories).mockResolvedValue([category]);
    jest.mocked(listCards).mockResolvedValue([card]);
    jest.mocked(createPurchase).mockRejectedValueOnce(new NetworkError());
    const note = '€'.repeat(MAX_DESCRIPTION - 20) + '😀'.repeat(10);
    const view = await open();
    await writeAmount('999999999999');
    await press('Ñ'.repeat(40));
    await dismissWindow();
    await press('Tarjeta crédito');
    await press(/^ÉÉ/);
    await wait(400);
    await fireEvent.changeText(noteField(), note);
    await settle();
    await press('Guardar');

    await reload(view);
    await wait(400);

    expect(noteField().props.value).toBe(note);
    await press('Guardar');
    const calls = jest.mocked(createPurchase).mock.calls;
    expect(calls[1]).toEqual(calls[0]);
    expect(device.oversized).toEqual([]);
  });

  it.each([
    ['móvil', MOBILE],
    ['escritorio', DESKTOP],
  ])('CA-RF06-83 en la web (%s), recargar o cerrar la pestaña no avisa', async (_c, width) => {
    const web = globalThis as unknown as { window: Record<string, unknown> };
    const { addEventListener, removeEventListener } = web.window;
    const listeners: string[] = [];
    web.window.addEventListener = (type: string) => void listeners.push(type);
    web.window.removeEventListener = () => {};
    jest.replaceProperty(Platform, 'OS', 'web');
    setWidth(width);
    await openRegister();

    await fireEvent.changeText(await screen.findByLabelText('Monto en pesos'), '4500000');
    await settle();

    expect(listeners).not.toContain('beforeunload');
    expect(web.window.onbeforeunload ?? null).toBeNull();
    Object.assign(web.window, { addEventListener, removeEventListener });
  });
});

describe('Empezar de nuevo', () => {
  async function recovered() {
    const view = await typed(open());
    const next = await reload(view);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    return next;
  }

  beforeEach(() => setWidth(DESKTOP));

  it('CA-RF06-84 solo aparece cuando se recuperó un borrador', async () => {
    const view = await open();
    await screen.findByRole('button', { name: 'Alimentación' });
    expect(screen.queryByRole('button', { name: RESTART })).toBeNull();
    await fillIn();
    await settle();
    expect(screen.queryByRole('button', { name: RESTART })).toBeNull();

    await reload(view);

    expect(button(RESTART)).toBeOnTheScreen();
  });

  it('CA-RF06-84 en móvil está en cualquier paso', async () => {
    setWidth(MOBILE);
    const view = await open();
    await toMobileSummary();
    await reload(view);
    expect(button(RESTART)).toBeOnTheScreen();

    await press('Atrás');

    expect(button(RESTART)).toBeOnTheScreen();
  });

  it('CA-RF06-85 confirmar descarta, deja el registro vacío y el siguiente envío lleva otra clave', async () => {
    create.mockRejectedValueOnce(new NetworkError());
    let view = await typed(open());
    await press('Guardar');
    await dismissWindow();
    view = await reload(view);

    await press(RESTART);
    expect(screen.getByText('¿Empezar de nuevo?')).toBeOnTheScreen();
    expect(screen.getByText('Se borrará lo que habías escrito.')).toBeOnTheScreen();
    await fireEvent.press(inDialog(RESTART));
    await settle();

    await expectEmpty();
    expect(screen.queryByText(WARNING)).toBeNull();
    await reload(view);
    await expectEmpty();
    await typed({ close: async () => {} });
    await press('Guardar');
    expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
  });

  it.each([
    ['«Seguir registrando»', () => fireEvent.press(inDialog('Seguir registrando'))],
    [
      'tocar fuera',
      () => fireEvent.press(screen.getByTestId('dialog-backdrop', { includeHiddenElements: true })),
    ],
    ['atrás de Android', () => fireEvent(openModals().at(-1)!, 'requestClose')],
  ])('CA-RF06-86 con %s no cambia nada', async (_c, cancel) => {
    const view = await recovered();
    await press(RESTART);

    await cancel();
    await settle();

    expect(modals()).toBe(0);
    expectAmount(amountField(), '$ 45.000,00');
    await reload(view);
    expectAmount(amountField(), '$ 45.000,00');
  });

  it('CA-RF06-87 dos toques seguidos abren una sola confirmación y no envían nada', async () => {
    await recovered();
    const restart = button(RESTART);

    await fireEvent.press(restart);
    await fireEvent.press(restart);
    expect(screen.getAllByText('¿Empezar de nuevo?')).toHaveLength(1);
    const confirm = inDialog(RESTART);
    await fireEvent.press(confirm);
    await fireEvent.press(confirm);
    await settle();

    await expectEmpty();
    expect(create).not.toHaveBeenCalled();
  });

  it('CA-RF06-90 una escritura pendiente no revive el borrador descartado', async () => {
    const view = await recovered();
    device.holdWrites = true;
    await fireEvent.changeText(noteField(), 'almuerzo');

    await press(RESTART);
    await fireEvent.press(inDialog(RESTART));
    await releaseWrites();
    await settle();

    await reload(view);
    await expectEmpty();
  });

  it('CA-RF06-96 «Registrar otro» empieza vacío, y lo nuevo tiene su propio borrador', async () => {
    const view = await typed(open());
    await press('Guardar');
    await press('Registrar otro');

    await expectEmpty();
    await writeAmount('1000');
    await settle();
    await reload(view);

    expectAmount(amountField(), '$ 1.000,00');
  });
});

describe('Lo que se revisa al recuperar', () => {
  beforeEach(() => setWidth(DESKTOP));

  it('CA-RF06-106 si la categoría ya no existe, tras el rechazo se elige otra y se guarda', async () => {
    const view = await typed(open());
    jest.mocked(listCategories).mockResolvedValue([TRANSPORT]);
    create.mockRejectedValueOnce(new ApiError(404, 'x', 'CATEGORY_NOT_FOUND'));
    await reload(view);
    await press('Guardar');
    await dismissWindow();

    await press('Transporte');
    await press('Guardar');

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(create.mock.calls[1][0]).toMatchObject({ amount: 45000, categoryId: 'cat-2' });
  });

  it('CA-RF06-106 si falla la cuota de la tarjeta recuperada, se puede elegir otra y guardar', async () => {
    const view = await typedCard();
    preview.mockReset().mockRejectedValueOnce(new ApiError(404, 'x', 'CARD_NOT_FOUND'));
    preview.mockResolvedValue(installmentOf(100000, '2027-11'));
    await reload(view);
    await wait(400);

    await press(/^Amex/);
    await wait(400);
    await press('Guardar');

    expect(await screen.findByText('¡Listo!')).toBeOnTheScreen();
    expect(amountCalls()).toBe(1);
  });
  const amountCalls = () => jest.mocked(createPurchase).mock.calls.length;

  it.each([
    ['no toqué la fecha', async () => {}, '2026-11-20'],
    ['toqué «Hoy»', () => fireEvent.press(chip('Hoy')), '2026-11-20'],
    ['elegí «Ayer»', () => fireEvent.press(chip('Ayer')), '2026-11-18'],
    [
      'elegí otra fecha',
      async () => {
        await fireEvent.press(chip('Otra fecha'));
        await fireEvent.press(button(longDate('2026-11-05')));
      },
      '2026-11-05',
    ],
  ])(
    'CA-RF06-107 recuperado al día siguiente, si %s se envía la fecha que toca',
    async (_c, pick, date) => {
      const view = await typed(open());
      await pick();
      await settle();
      jest.setSystemTime(Date.now() + 24 * 3600_000);

      await reload(view);
      expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
      await press('Guardar');

      expect(create.mock.calls[0][0].date).toBe(date);
    },
  );

  it('CA-RF06-107 con un envío sin confirmar se conserva la fecha enviada, aunque fuera «Hoy»', async () => {
    create.mockRejectedValueOnce(new NetworkError());
    const view = await typed(open());
    await fireEvent.press(chip('Hoy'));
    await dismissWindow();
    await press('Guardar');
    jest.setSystemTime(Date.now() + 22 * 3600_000);

    await reload(view);
    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    await press('Guardar');

    expect(create.mock.calls[1][0].date).toBe('2026-11-19');
    expect(create.mock.calls[1][1]).toBe(create.mock.calls[0][1]);
  });

  it('CA-RF06-108 la cuota se vuelve a pedir: se ve la de ahora, no la guardada', async () => {
    const view = await typedCard();
    preview.mockResolvedValue(installmentOf(215000.7, '2027-11'));

    await reload(view);
    await wait(400);

    expect(screen.getAllByText(/215\.001/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/119\.802/)).toBeNull();
  });

  it.each([
    ['todavía no llega', () => new Promise<never>(() => undefined)],
    ['falla', () => Promise.reject(new NetworkError())],
  ])('CA-RF06-108 si la cuota %s, no hay valor viejo ni se puede guardar', async (_c, answer) => {
    const view = await typedCard();
    preview.mockReset().mockImplementation(answer);

    await reload(view);
    await wait(400);

    expect(screen.getByText(RECOVERED)).toBeOnTheScreen();
    expect(screen.queryByText(/119\.802/)).toBeNull();
    expect(save()).toBeDisabled();
  });
});
