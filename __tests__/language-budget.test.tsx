import Budget from '@/app/budget';
import BudgetLimits from '@/app/budget-limits';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { category, EMPTY_SUMMARY, obligation, row, SUMMARY } from './helpers/budget-data';
import { api, press, resetApi, sheetButton, texts, useDecemberClock } from './helpers/budget';
import { theSheet } from './helpers/cards';
import { SPANISH_MARKS } from './helpers/english';
import { setRouteParams } from './helpers/router-mock';

// Presupuesto en inglés (criteria/07-budgets.md, CA-RF42-F16). Los datos propios van sin tildes para poder
// detectar cualquier texto de la app que se quede en español.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/budgets', () => ({
  getBudgetSummary: jest.fn(),
  listBudgets: jest.fn(),
  putBudget: jest.fn(),
  deleteBudget: jest.fn(),
  listFixedObligations: jest.fn(),
  createFixedObligation: jest.fn(),
  updateFixedObligation: jest.fn(),
  deleteFixedObligation: jest.fn(),
  payFixedObligation: jest.fn(),
  undoFixedObligationPayment: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({ listCards: jest.fn(), listPurchases: jest.fn() }));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('@/lib/api/transactions', () => ({ listTransactions: jest.fn() }));

const paid = (id: string, description: string, amount: number, cardId: string | null) =>
  obligation({
    id,
    description,
    budgetedAmount: 900000,
    categoryId: 'c-home',
    paid: true,
    transactionId: cardId ? null : 't-1',
    purchaseId: cardId ? 'p-1' : null,
    payment: { amount, date: '2026-12-05', cardId },
  });
const OBLIGATIONS = [
  paid('ob-1', 'Rent', 950000, 'card-visa'),
  paid('ob-2', 'School', 950000, null),
  obligation({ description: 'Power', categoryId: 'c-utilities' }),
];
const noSpanish = () => expect(texts().filter((text) => SPANISH_MARKS.test(text))).toEqual([]);
const shows = (...expected: string[]) =>
  expected.forEach((text) => expect(screen.getAllByText(text).length).toBeGreaterThan(0));

beforeEach(() => {
  useDecemberClock();
  resetApi();
  api.summary.mockResolvedValue({
    ...SUMMARY,
    pending: {
      ...SUMMARY.pending,
      byCard: [{ cardId: 'card-visa', name: 'Visa', estimated: 0, paid: 100, pending: 0 }],
    },
    categories: [
      row('c-food', 'Alimentación', 'FOOD', [600000, 620000, 20000, 620000, 103]),
      row('c-utilities', 'Utilities', null, [180000, 0, -180000, 180000, 0]),
      row(null, 'Sin categoría', null, [null, 5000, null, 5000, null]),
    ],
  });
  api.obligations.mockImplementation(async (month) =>
    OBLIGATIONS.map((item) => ({ ...item, period: month })),
  );
  api.categories.mockResolvedValue([
    category('c-food', 'Alimentación', 'FOOD'),
    category('c-utilities', 'Utilities', null),
  ]);
});
afterEach(() => jest.useRealTimers());

async function showBudget() {
  await render(<Budget />);
  await screen.findByRole('button', { name: /^Power, / });
  await screen.findByText('Utilities');
}

describe('Presupuesto en inglés', () => {
  it('CA-RF42-F16 la pantalla principal', async () => {
    await showBudget();

    shows(
      'Budget',
      'December 2026',
      'Left to pay',
      'Unpaid fixed expenses',
      'Cards (estimate)',
      'Up to date',
      'Fixed expenses',
      'Paid by card · estimate $ 900.000',
      'Paid · estimate $ 900.000',
      'Estimate · pending',
      '+ Add fixed expense',
      'By category',
      'Food',
      'No limit',
      'No category',
      'Over by $ 20.000',
      'Budgeted',
      'Spent',
      'Projected',
    );
    expect(screen.getByText(/Edit category limits/)).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF42-F16 un mes sin nada pendiente', async () => {
    api.summary.mockResolvedValue(EMPTY_SUMMARY);
    api.obligations.mockResolvedValue([]);
    await render(<Budget />);

    expect(await screen.findByText('You have nothing pending this month.')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF42-F16 los límites por categoría', async () => {
    setRouteParams({ month: '2026-12' });
    api.budgets.mockResolvedValue([
      {
        id: 'b-1',
        categoryId: 'c-food',
        period: '2026-12',
        amount: 1,
        createdAt: '',
        updatedAt: '',
      },
    ]);
    await render(<BudgetLimits />);
    await screen.findByText('Food');

    shows(
      'Category limits',
      'With no limit of its own, the total of your fixed expenses is used.',
      'No limit',
    );
    noSpanish();

    await fireEvent.press(screen.getByText('Food'));

    expect(theSheet().getByText('Remove limit')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF42-F16 la hoja de un gasto fijo, marcarlo como pagado y deshacer', async () => {
    await showBudget();
    await press(/^Power, /);

    for (const text of [
      'Fixed expense',
      'Name',
      'Estimated monthly amount',
      'Mark as paid',
      'Remove from this month',
    ]) {
      expect(theSheet().getByText(text)).toBeOnTheScreen();
    }
    noSpanish();

    await fireEvent.press(sheetButton('Back'));
    await press(/^Rent, /);
    expect(theSheet().getByText('Undo payment')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF42-F16 pagar un gasto de otro mes pide la fecha en inglés', async () => {
    await showBudget();
    await press('Previous month');
    await fireEvent.press(await screen.findByRole('button', { name: /^Power, / }));
    await fireEvent.press(theSheet().getByText('Mark as paid'));
    for (const text of [
      'How did you pay?',
      'Record the payment now',
      'I already noted it in Transactions',
      'I paid with a credit card',
    ]) {
      expect(theSheet().getByText(text)).toBeOnTheScreen();
    }
    noSpanish();
    await fireEvent.press(theSheet().getByText('Record the payment now'));
    noSpanish();
    await fireEvent.press(sheetButton('Cash'));

    await fireEvent.press(sheetButton('Save payment'));

    expect(await theSheet().findByText('Choose the date.')).toBeOnTheScreen();
    noSpanish();
    expect(api.pay).not.toHaveBeenCalled();
  });
});
