import SavingsGoalScreen from '@/app/savings-goal';
import { NetworkError } from '@/lib/api/client';
import { getRecommendations, type Recommendation } from '@/lib/api/recommendations';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK_EN, useSeptemberClock } from './helpers/english';
import { button } from './helpers/cards';
import { unknown } from './helpers/errors';

// Recomendaciones en inglés (criteria/08-languages-part-2.md). El `message` llega en español y las cifras sin
// redondear; `systemKey` en CATEGORY_SPIKE es el campo nuevo del contrato (D11).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
// Lo demás de la pantalla se queda cargando: aquí solo se miran las recomendaciones
jest.mock('@/lib/api/savings', () => {
  const loading = () => new Promise(() => {});
  return {
    getMonthGoal: loading,
    getSavingsProgress: loading,
    getCumulativeSavings: loading,
  };
});
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));

const mock = jest.mocked(getRecommendations);
const respond = (recommendations: Recommendation[]) =>
  mock.mockResolvedValue({ period: '2026-09', recommendations });

const rec = (code: string, message: string, data: Record<string, unknown>): Recommendation => ({
  code,
  message,
  data,
});

const FIVE = [
  rec('NO_GOAL', 'Todavía no defines tu meta.', { monthSavings: 300000 }),
  rec('EXPENSES_EXCEED_INCOME', 'Gastaste de más.', { excess: 150000.6 }),
  rec('GOAL_AT_RISK', 'Tu meta está en riesgo.', { missing: 249999.5 }),
  rec('CATEGORY_SPIKE', 'En Alimentación gastaste más.', {
    categoryId: 'c-food',
    name: 'Alimentación',
    systemKey: 'FOOD',
    increase: 120000.4,
    increasePercentage: 59.6,
  }),
  rec('GOAL_MET', '¡Vas muy bien!', { goalAmount: 200000.4, surplus: 100000 }),
];

const PHRASES = [
  "You haven't set a savings goal for this month. Set one to know how much you can spend without touching your savings.",
  'This month your expenses are $ 150.001 higher than your own income.',
  "Your savings goal is at risk: you're $ 250.000 short.",
  'Your Food spending went up $ 120.000 (60 %) compared with last month.',
  "You've already covered your $ 200.000 savings goal.",
];

beforeEach(() => {
  useSeptemberClock();
  mock.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Recomendaciones en inglés', () => {
  it('CA-RF47-59 la carga se anuncia en inglés', async () => {
    mock.mockReturnValue(new Promise(() => {}));
    await render(<SavingsGoalScreen />);

    expect(screen.getByLabelText('Loading your recommendations')).toBeOnTheScreen();
  });

  it.each([
    [
      'falla',
      unknown(),
      "We couldn't load your recommendations. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-59 si %s, lo dice en inglés y deja reintentar', async (_case, failure, notice) => {
    mock.mockRejectedValue(failure);
    await render(<SavingsGoalScreen />);
    expect(await screen.findByText(notice)).toBeOnTheScreen();
    expect(screen.getByText('Try again')).toBeOnTheScreen();

    await fireEvent.press(button('Try loading recommendations again'));

    expect(mock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF47-59 el título está en inglés y un código desconocido se sigue ignorando', async () => {
    respond([rec('NEW_CODE', 'Un aviso que la app no conoce.', {}), FIVE[0]]);
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByRole('heading', { name: 'Recommendations for your savings' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Un aviso que la app no conoce.')).toBeNull();
  });

  it('CA-RF47-60 cada código se arma en inglés con las cifras redondeadas, sin mostrar el message', async () => {
    respond(FIVE);
    await render(<SavingsGoalScreen />);
    await screen.findByText(PHRASES[0]);

    for (const phrase of PHRASES) expect(screen.getByText(phrase)).toBeOnTheScreen();
    for (const { message } of FIVE) expect(screen.queryByText(message)).toBeNull();
  });

  it('CA-RF47-60 si la categoría llega sin systemKey, la frase usa el nombre del backend', async () => {
    respond([
      rec('CATEGORY_SPIKE', 'En Comida gastaste más.', {
        categoryId: 'c1',
        name: 'Comida',
        increase: 120000,
        increasePercentage: 60,
      }),
    ]);
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByText(
        'Your Comida spending went up $ 120.000 (60 %) compared with last month.',
      ),
    ).toBeOnTheScreen();
  });
});
