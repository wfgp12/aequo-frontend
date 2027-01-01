import { createFixedCharge, listFixedCharges } from '@/lib/api/cards';
import { NetworkError } from '@/lib/api/client';
import { createDebtPayment, listDebtPayments, listDebts } from '@/lib/api/debts';
import { SessionProvider, useSession } from '@/lib/session/session';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Fragment, type ReactNode } from 'react';
import * as budget from './helpers/budget';
import { leaveClock, purchaseOf, useClock, wait } from './helpers/card-purchase';
import { theSheet } from './helpers/cards';
import { SPOTIFY, VISA_ID } from './helpers/cards-data';
import { resetDevice, saveStoredSession } from './helpers/device-storage';
import { openRegister } from './helpers/draft';
import { NETWORK_EN, SPANISH_MARKS } from './helpers/english';
import * as loans from './helpers/loans';
import * as recurring from './helpers/recurring';
import { DESKTOP, serve, setWidth } from './helpers/register-desktop';
import { fakeBackend, realWrites } from './helpers/replay';
import { resetRouter, setRouteParams } from './helpers/router-mock';
import { expectInWindow } from './helpers/feedback';

// El aviso de posible guardado en inglés (criteria/16-duplicados-formularios.md, CA-RF06-164, issue #148). Los cuatro
// textos distintos, cada uno en un formulario que lo usa.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/budgets');
jest.mock('@/lib/api/cards');
jest.mock('@/lib/api/categories');
jest.mock('@/lib/api/debts');
jest.mock('@/lib/api/recurring-incomes');
jest.mock('@/lib/api/transactions');
// Para la sesión con la que se hace el guardado real
jest.mock('expo-secure-store', () => require('./helpers/device-storage').secureStoreMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn() } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () =>
  require('./helpers/device-storage').sessionStorageMock(),
);

const settle = async () => {
  await act(async () => {});
  await act(async () => {});
};
const press = async (name: string | RegExp) => {
  await fireEvent.press(await screen.findByRole('button', { name }));
  await settle();
};
const screenOf = (path: () => { default: () => ReactNode }, Wrapper = Fragment as Shell) => {
  const Screen = path().default;
  return render(
    <Wrapper>
      <Screen />
    </Wrapper>,
  );
};
type Shell = (props: { children: ReactNode }) => ReactNode;

function Gate({ children }: { children: ReactNode }) {
  return useSession().status === 'active' ? children : null;
}

/** El guardado real pide una sesión abierta: la pantalla se monta con la de verdad. */
function signedIn(): Shell {
  saveStoredSession({
    accessToken: 'jwt',
    user: { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null },
    expiresAt: Date.now() + 3600_000,
  });
  return SignedIn;
}

function SignedIn({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Gate>{children}</Gate>
    </SessionProvider>
  );
}
const fail = async (mock: unknown, send: () => Parameters<typeof fireEvent.press>[0]) => {
  (mock as jest.Mock).mockRejectedValueOnce(new NetworkError());
  await fireEvent.press(send());
  await settle();
};

beforeEach(() => {
  resetRouter();
  recurring.useDecember18();
});
afterEach(() => jest.useRealTimers());

const textsOf = (node: any): string =>
  typeof node === 'string' ? node : (node?.children ?? []).map(textsOf).join(' ');

/** El aviso y el error de siempre, en inglés y sin códigos. */
async function expectEnglish(notice: string) {
  await expectInWindow(NETWORK_EN);
  expect(screen.getByRole('alert', { name: notice })).toBeOnTheScreen();
  expect(notice).not.toMatch(SPANISH_MARKS);
  expect(screen.queryByText(/Puede que ya/)).toBeNull();
  // Los códigos se buscan en el aviso y el error: las cifras («$ 500.000») no cuentan
  for (const shown of screen.queryAllByRole('alert')) {
    expect(textsOf(shown)).not.toMatch(/idempoten|\b(409|422|500|502|503)\b/i);
  }
}

it('CA-RF06-164 un abono: el aviso manda a Transactions y el enlace dice «View Transactions»', async () => {
  jest.mocked(listDebts).mockResolvedValue([loans.DAD]);
  jest.mocked(listDebtPayments).mockResolvedValue(loans.PAYMENTS_OF['deuda-papa']);
  setRouteParams({ id: loans.DAD.id, name: loans.DAD.creditor });
  await screenOf(() => require('@/app/loans/[id]'));
  await screen.findByText('PAYMENT HISTORY');
  await press('Add payment');
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '10000000');

  await fail(createDebtPayment, () => screen.getByRole('button', { name: 'Save payment' }));

  await expectEnglish('It may already be saved. Check Transactions before saving.');
  expect(screen.getByRole('link', { name: 'View Transactions' })).toBeOnTheScreen();
});

it('CA-RF06-164 un ingreso recurrente: manda a revisar los ingresos recurrentes', async () => {
  recurring.resetApi();
  await screenOf(() => require('@/app/recurring-incomes'));
  await press('+ Add recurring income');
  await recurring.fill({ day: '15' });

  await fail(recurring.api.create, () => recurring.save());

  await expectEnglish('It may already be saved. Check your recurring income before saving.');
});

it('CA-RF06-164 un cargo fijo: manda a revisar los cargos fijos', async () => {
  setRouteParams({ id: VISA_ID, name: 'Visa' });
  jest.mocked(listFixedCharges).mockResolvedValue([SPOTIFY]);
  await screenOf(() => require('@/app/cards/[id]/charges'));
  await press('+ Add fixed charge');
  await fireEvent.changeText(screen.getByLabelText('Description'), 'Netflix');
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');

  await fail(createFixedCharge, () => screen.getByRole('button', { name: 'Save fixed charge' }));

  await expectEnglish('It may already be saved. Check your fixed charges before saving.');
});

it('CA-RF06-164 un gasto fijo nuevo: manda a revisar los gastos fijos', async () => {
  budget.resetApi();
  await screenOf(() => require('@/app/budget'));
  await press('+ Add fixed expense');
  await fireEvent.changeText(theSheet().getByPlaceholderText('E.g. Rent'), 'Internet');
  await budget.pressInSheet('Choose category');
  await press(/^(Servicios|Utilities|Services)$/);
  await budget.writeAmount('80000');

  await fail(budget.api.create, () => budget.sheetButton('Save'));

  await expectEnglish('It may already be saved. Check your fixed expenses before saving.');
});

/** El servidor repite el guardado anterior. */
async function replay(body: unknown, send: () => Parameters<typeof fireEvent.press>[0]) {
  realWrites();
  fakeBackend(body).next('replayed');
  await fireEvent.press(send());
  await settle();
}

async function expectReplayedInEnglish() {
  expect(
    await screen.findByText(/It was already saved\. We didn.t create another one\./),
  ).toBeOnTheScreen();
  expect(screen.getByText('If you deleted or undid it, save it again.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  expect(screen.queryByText(/Ya se había guardado|Si lo eliminaste|All set!/)).toBeNull();
}

it('CA-RF06-172 un abono repetido: en inglés, con «View Transactions»', async () => {
  jest.mocked(listDebts).mockResolvedValue([loans.DAD]);
  jest.mocked(listDebtPayments).mockResolvedValue(loans.PAYMENTS_OF['deuda-papa']);
  setRouteParams({ id: loans.DAD.id, name: loans.DAD.creditor });
  await screenOf(() => require('@/app/loans/[id]'), signedIn());
  await screen.findByText('PAYMENT HISTORY');
  await press('Add payment');
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '10000000');

  await replay(loans.paymentRegistered(), () =>
    screen.getByRole('button', { name: 'Save payment' }),
  );

  await expectReplayedInEnglish();
  expect(screen.getByRole('link', { name: 'View Transactions' })).toBeOnTheScreen();
});

it('CA-RF06-172 un ingreso recurrente repetido: en inglés y sin enlace', async () => {
  recurring.resetApi();
  await screenOf(() => require('@/app/recurring-incomes'), signedIn());
  await press('+ Add recurring income');
  await recurring.fill({ day: '15' });

  await replay({ id: 'r1' }, () => recurring.save());

  await expectReplayedInEnglish();
  expect(screen.queryByRole('link', { name: 'View Transactions' })).toBeNull();
});

it('CA-RF06-172 una compra con tarjeta repetida: en inglés, con «View card»', async () => {
  resetDevice();
  setWidth(DESKTOP);
  useClock();
  serve();
  setRouteParams({ type: 'EXPENSE' });
  await openRegister();
  await screen.findByRole('button', { name: 'Food' });
  await fireEvent.changeText(screen.getByLabelText('Amount in pesos'), '4500000');
  await press('Food');
  await press('Credit card');
  await press(/^Visa Bancolombia/);
  await wait(400);

  await replay(purchaseOf(), () => screen.getByRole('button', { name: 'Save' }));

  await expectReplayedInEnglish();
  expect(screen.getByRole('link', { name: 'View card' })).toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'View Transactions' })).toBeNull();
  await leaveClock();
  setWidth(360);
});
