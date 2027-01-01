import { NetworkError } from '@/lib/api/client';
import { createPurchase } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { fireEvent, screen } from '@testing-library/react-native';
import { leaveClock, useClock, wait } from './helpers/card-purchase';
import { resetDevice } from './helpers/device-storage';
import { openRegister, press } from './helpers/draft';
import { DESKTOP, serve, setWidth } from './helpers/register-desktop';
import { dismissWindow } from './helpers/feedback';

// Los textos del borrador en inglés (criteria/14-borrador-registro.md, CA-RF06-109 y 121, issues #145 y #147).
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }],
}));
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

beforeEach(() => {
  resetDevice();
  setWidth(DESKTOP);
  useClock();
  serve();
});
afterEach(() => leaveClock());

it('CA-RF06-109 el borrador recuperado, «Start over» y el aviso están en inglés', async () => {
  jest.mocked(createTransaction).mockRejectedValueOnce(new NetworkError());
  const view = await openRegister();
  await screen.findByRole('button', { name: 'Food' });
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');
  await press('Food');
  await dismissWindow();
  await press('Debit card');
  await press('Save');
  await view.close();

  await openRegister();

  expect(screen.getByText('We recovered what you were writing.')).toBeOnTheScreen();
  expect(screen.getByText(/It may already be saved/)).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: 'View Transactions' })).toBeOnTheScreen();
  await press('Start over');
  expect(screen.getByText('Start over?')).toBeOnTheScreen();
  expect(screen.getByText('What you had written will be deleted.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Keep editing' })).toBeOnTheScreen();
});

it('CA-RF06-121 en una compra con tarjeta el enlace dice «View card»', async () => {
  jest.mocked(createPurchase).mockRejectedValueOnce(new NetworkError());
  const view = await openRegister();
  await screen.findByRole('button', { name: 'Food' });
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');
  await press('Food');
  await dismissWindow();
  await press('Credit card');
  await press(/^Visa Bancolombia/);
  await wait(400);
  await press('Save');
  await view.close();

  await openRegister();

  expect(screen.getByRole('link', { name: 'View card' })).toBeOnTheScreen();
});
