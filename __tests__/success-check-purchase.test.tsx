import { listCategories } from '@/lib/api/categories';
import { createCashAdvance, createPurchase, listCards } from '@/lib/api/cards';
import { fireEvent, screen } from '@testing-library/react-native';
import { cashAdvanceToTheSummary } from './helpers/cash-advance';
import {
  AMEX_T,
  FOOD,
  leaveClock,
  purchaseOf,
  reachOnSummary,
  useClock,
  VISA_T,
} from './helpers/card-purchase';
import { VIEW_ALL } from './helpers/cards';

// La marca de éxito de la confirmación «¡Listo!» de una compra con tarjeta y de un avance en efectivo
// (criteria/12-ajustes-iphone.md, CA-RF49-21, issue #138). Es decorativa: se busca incluyendo los elementos ocultos. El
// backend se simula en el borde de los adaptadores; hoy es el 19 de noviembre de 2026.
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  Redirect: () => null,
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  createCard: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
  createCashAdvance: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));

const check = () => screen.queryByTestId('success-check', VIEW_ALL);

beforeEach(() => {
  useClock();
  jest.mocked(listCategories).mockReset().mockResolvedValue([FOOD]);
  jest.mocked(listCards).mockReset().mockResolvedValue([AMEX_T, VISA_T]);
  jest.mocked(createPurchase).mockReset().mockResolvedValue(purchaseOf());
  jest
    .mocked(createCashAdvance)
    .mockReset()
    .mockResolvedValue(
      purchaseOf({
        type: 'CASH_ADVANCE',
        categoryId: null as never,
        description: 'Avance en efectivo',
      }),
    );
});
afterEach(() => leaveClock());

it('CA-RF49-21 al guardar una compra con tarjeta la confirmación trae la marca de éxito; antes de guardar no', async () => {
  mockParams = { type: 'EXPENSE' };
  await reachOnSummary();
  expect(check()).toBeNull();

  await fireEvent.press(screen.getByText('Guardar'));
  await screen.findByText('¡Listo!');

  expect(check()).toBeOnTheScreen();
});

it('CA-RF49-21 al guardar un avance en efectivo la confirmación trae la marca de éxito; antes de guardar no', async () => {
  mockParams = {};
  await cashAdvanceToTheSummary();
  expect(check()).toBeNull();

  await fireEvent.press(screen.getByText('Guardar'));
  await screen.findByText('¡Listo!');

  expect(check()).toBeOnTheScreen();
});
