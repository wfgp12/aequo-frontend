import NewTransaction from '@/app/new-transaction';
import { Stack, router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { DESKTOP, MOBILE, serve, setWidth } from './helpers/register-desktop';

// Los textos nuevos del registro en inglés (criteria/13-mejoras-registro.md, CA-RF06-39 y CA-RF06-58, issue #143).
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }],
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

const routes = {
  _layout: () => <Stack screenOptions={{ headerShown: false }} />,
  index: () => <Text>Home for tests</Text>,
  'new-transaction': NewTransaction,
};

async function open(width: number) {
  setWidth(width);
  await renderRouter(routes, { initialUrl: '/' });
  await act(async () => router.push('/new-transaction?type=EXPENSE' as never));
  await screen.findByLabelText('Amount in pesos');
}

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => serve());

describe('Mejoras del registro en inglés', () => {
  it('CA-RF06-39 el diálogo para cancelar está en inglés', async () => {
    await open(MOBILE);
    await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');

    await press('Close');

    expect(screen.getByText('Are you sure you want to cancel?')).toBeOnTheScreen();
    expect(screen.getByText('What you had written will be deleted.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Keep editing' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes, cancel' })).toBeOnTheScreen();
  });

  it('CA-RF06-58 la confirmación ofrece "Add another"', async () => {
    await open(DESKTOP);
    await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');
    await press('Food');
    await press('Debit card');

    await press('Save');
    await screen.findByText('All set!');

    expect(screen.getByRole('button', { name: 'Add another' })).toBeOnTheScreen();
  });
});
