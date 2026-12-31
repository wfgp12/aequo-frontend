import './helpers/debt-register-mocks';
import DebtDetail from '@/app/loans/[id]';
import { fireEvent, screen } from '@testing-library/react-native';
import { keys } from './helpers/amount';
import { textsInOrder } from './helpers/cards';
import { mount, openRegister, prepare, see, serveDebts, tap } from './helpers/debt-register';
import { SPANISH_MARKS } from './helpers/english';
import * as loans from './helpers/loans';
import { DESKTOP, setWidth } from './helpers/register-desktop';
import { setRouteParams } from './helpers/router-mock';

// Los textos en inglés de préstamos y abonos desde el registro (criteria/23-debts-from-register.md, CA-RF05-R21,
// issue #176). Hoy es el 31 de diciembre de 2026.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

const PAYMENT = "Loan payment, I'm paying who lent to me";
const LOAN = "I got a loan, It doesn't count as your income";
/** Sin texto en español: «Papá» es el nombre que escribió la persona. */
const inEnglish = () =>
  expect(textsInOrder().join(' ').replace(/Papá/g, '')).not.toMatch(SPANISH_MARKS);
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};
const flat = () => textsInOrder().join(' ').replace(/\s+/g, ' ');

async function toType(type: 'INCOME' | 'EXPENSE') {
  await openRegister(type);
  await fireEvent.changeText(await screen.findByLabelText('Amount in pesos'), keys('100000'));
  await tap('Next');
}

beforeEach(() => prepare());
afterEach(() => jest.useRealTimers());

it('CA-RF05-R21 el abono, de la pregunta a la confirmación', async () => {
  await toType('EXPENSE');
  texts('What kind of expense is it?', 'Loan payment', "I'm paying who lent to me");

  await tap(PAYMENT);
  await see('Who are you paying?');
  await screen.findByRole('button', { name: 'Papá, Left to pay $ 550.000' });
  texts('Loan payment');
  inEnglish();

  await tap('Papá, Left to pay $ 550.000');
  await see('How did you pay?');
  await tap('Bank transfer');
  await see('When was it?');
  await tap('Next');
  await see('Want to add a note?');
  for (const part of ['To Papá', 'You owe today $ 550.000', 'Method Bank transfer', 'Date Today']) {
    expect(flat()).toContain(part);
  }
  inEnglish();

  await tap('Save');
  await see('All set!');
  texts('We recorded your $ 100.000 payment to Papá.', 'You still owe $ 450.000.', 'Done');
  texts('Add another');
  inEnglish();
});

it('CA-RF05-R21 sin préstamos por pagar', async () => {
  serveDebts([]);
  await toType('EXPENSE');

  await tap(PAYMENT);

  await see('You have no loans to pay');
  inEnglish();
});

it('CA-RF05-R21 el préstamo', async () => {
  await toType('INCOME');
  texts('What kind of income is it?', 'I got a loan', "It doesn't count as your income");

  await tap(LOAN);
  await see('Who lent you the money?');
  await tap('Juan');
  await tap('Next');
  await see('How did you receive it?');
  inEnglish();
  await tap('Cash');
  await tap('Next');
  await see('Want to add a note?');
  texts('Loan received');
  expect(flat()).toContain('Method Cash');
  inEnglish();
});

it.each([
  ['EXPENSE' as const, 'Expense type', 'Food', '100000', PAYMENT],
  ['INCOME' as const, 'Income type', 'Salary', '', LOAN],
])(
  'CA-RF05-R21 en escritorio (%s) el campo se titula «%s»',
  async (type, title, category, value, option) => {
    setWidth(DESKTOP);
    await openRegister(type);
    await screen.findByRole('button', { name: category });

    texts(title);
    if (value) return;
    await tap(option);
    await see('How much did you borrow?');
  },
);

it('CA-RF05-R21 en escritorio, sin valor, el abono lo pide en inglés', async () => {
  setWidth(DESKTOP);
  await openRegister('EXPENSE');
  await screen.findByRole('button', { name: 'Food' });

  await tap(PAYMENT);

  await see('How much was the payment?');
});

it('CA-RF05-R21 «Pago de deuda» ofrece el método de pago en inglés', async () => {
  setRouteParams({ id: loans.DAD.id, name: loans.DAD.creditor });
  await mount(<DebtDetail />);
  await tap('Add payment');

  await see('Payment method');
  texts('Cash', 'Debit card', 'Bank transfer');
});
