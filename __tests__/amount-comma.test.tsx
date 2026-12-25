import { AmountField } from '@/components/common/amount-field';
import { createTransaction } from '@/lib/api/transactions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { leaveClock, useClock } from './helpers/card-purchase';
import { resetDevice } from './helpers/device-storage';
import { inDialog, openRegister, press, settle } from './helpers/draft';
import {
  amountField,
  chip,
  DESKTOP,
  MOBILE,
  save,
  serve,
  setWidth,
  writeAmount,
} from './helpers/register-desktop';

// El monto no tiene centavos (criteria/14-borrador-registro.md, CA-RF06-123, 124 y 127, issue #147).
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

/** El campo con un dueño que guarda los dígitos, como en la app. */
function Host({ onValue }: { onValue: (value: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <AmountField
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}
async function show() {
  let value = '';
  await render(<Host onValue={(next) => (value = next)} />);
  return () => value;
}
const shown = () => amountField().props.value as string;
/** Tecla a tecla: cada una se agrega a lo que el campo está mostrando. */
async function type(keys: string) {
  for (const key of keys) await fireEvent.changeText(amountField(), shown() + key);
}
const erase = () => fireEvent.changeText(amountField(), shown().slice(0, -1));

describe('La coma en un monto', () => {
  it('CA-RF06-123 «12,50» tecla a tecla queda en $ 12: se ve «$ 12,» y al salir del campo «$ 12»', async () => {
    const value = await show();

    await type('12,50');

    expect(value()).toBe('12');
    expect(shown()).toBe('$ 12,');
    await fireEvent(amountField(), 'blur');
    expect(shown()).toBe('$ 12');
  });

  it('CA-RF06-123 «12,50» pegado queda en $ 12', async () => {
    const value = await show();

    await fireEvent.changeText(amountField(), '12,50');

    expect(value()).toBe('12');
  });

  it.each(['1.250', '1.250,50', '12.50'])(
    'CA-RF06-124 «%s» queda en $ 1.250: el punto es de miles',
    async (text) => {
      const value = await show();

      await fireEvent.changeText(amountField(), text);

      expect(value()).toBe('1250');
    },
  );

  it('CA-RF06-124 al borrar la coma se pueden seguir agregando dígitos', async () => {
    const value = await show();
    await type('12,');
    expect(shown()).toBe('$ 12,');

    await erase();
    await type('5');

    expect(value()).toBe('125');
  });

  it('CA-RF06-124 tras «12,», seleccionar todo y escribir «300» da $ 300', async () => {
    const value = await show();
    await type('12,');

    await fireEvent.changeText(amountField(), '3');
    await type('00');

    expect(value()).toBe('300');
    expect(shown()).toBe('$ 300');
  });
});

describe('La coma en el registro', () => {
  beforeEach(() => {
    resetDevice();
    useClock();
    serve();
  });
  afterEach(() => leaveClock());

  it('CA-RF06-123 así se envía: «12,50» guarda 12', async () => {
    setWidth(DESKTOP);
    await openRegister();
    await screen.findByRole('button', { name: 'Alimentación' });
    await type('12,50');
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta débito'));

    await fireEvent.press(save());
    await settle();

    expect(jest.mocked(createTransaction).mock.calls[0][0].amount).toBe(12);
  });

  it('CA-RF06-127 «0,50» no habilita «Siguiente»', async () => {
    setWidth(MOBILE);
    await openRegister();

    await type('0,50');

    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('CA-RF06-127 «0,50» no habilita «Guardar» en escritorio', async () => {
    setWidth(DESKTOP);
    await openRegister();
    await screen.findByRole('button', { name: 'Alimentación' });
    await fireEvent.press(chip('Alimentación'));
    await fireEvent.press(chip('Tarjeta débito'));

    await type('0,50');

    expect(save()).toBeDisabled();
  });

  it('CA-RF06-127 tras «Empezar de nuevo» el campo está vacío y la coma anterior no queda', async () => {
    setWidth(DESKTOP);
    const view = await openRegister();
    await screen.findByRole('button', { name: 'Alimentación' });
    await writeAmount('45000');
    await view.close();
    await openRegister();
    await type(',');

    await press('Empezar de nuevo');
    await fireEvent.press(inDialog('Empezar de nuevo'));
    await settle();

    expect(shown()).toBe('');
    await type('35');
    expect(shown()).toBe('$ 35');
  });
});
