import { NetworkError } from '@/lib/api/client';
import { listCategories } from '@/lib/api/categories';
import { listTransactions } from '@/lib/api/transactions';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import {
  advanceForm,
  cardPaymentForm,
  debtPaymentForm,
  failWith,
  LINK,
  loanForm,
  payNowForm,
  posts,
  rows,
  settle,
} from './helpers/duplicates';
import { VISA_ID } from './helpers/cards-data';
import * as loans from './helpers/loans';
import { mockBackend, openApp, resetApp, route } from './helpers/navigation';

// «Ver Movimientos» pide la lista de nuevo, como CA-RF06-119 (criteria/16-duplicados-formularios.md, CA-RF06-156,
// issue #148). App real: rutas y navegación; los Adapters y `fetch` están simulados.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn() } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/transactions');

afterEach(() => jest.useRealTimers());

const go = async (path: string) => {
  await act(async () => router.push(path as never));
  await settle();
};

it.each(
  rows([loanForm, advanceForm, debtPaymentForm, cardPaymentForm, payNowForm]).map(
    ([name, form]) => {
      const path = {
        Préstamo: '/new-loan',
        Avance: '/cash-advance',
        Abono: `/loans/${loans.DAD.id}?name=${loans.DAD.creditor}`,
        'Pago de tarjeta': `/cards/${VISA_ID}?name=Visa`,
        'Pago de gasto fijo': '/budget',
      }[name]!;
      return [name, form, path] as const;
    },
  ),
)('CA-RF06-156 (%s) «Ver Movimientos» pide la lista de nuevo', async (_name, form, path) => {
  resetApp();
  mockBackend(jest.fn());
  jest.useFakeTimers({ now: form.today });
  jest.mocked(listCategories).mockResolvedValue([]);
  jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
  await openApp('/transactions', { validForMs: 24 * 3600_000 });
  jest.setSystemTime(form.today);
  await settle();
  form.prepare();
  jest.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
  await go(path);
  await form.open();
  await form.fill();
  await settle();
  await failWith(form, new NetworkError());
  const before = jest.mocked(listTransactions).mock.calls.length;

  await fireEvent.press(screen.getByRole('link', { name: LINK }));
  await settle();

  expect(route.path()).toBe('/transactions');
  await waitFor(() =>
    expect(jest.mocked(listTransactions).mock.calls.length).toBeGreaterThan(before),
  );
  expect(posts(form)).toBe(1);
});
