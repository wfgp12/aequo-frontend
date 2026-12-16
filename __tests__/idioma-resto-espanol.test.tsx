import Profile from '@/app/profile';
import SavingsGoalScreen from '@/app/savings-goal';
import { NetworkError } from '@/lib/api/client';
import { getRecommendations } from '@/lib/api/recommendations';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK } from './helpers/cards';

// Lo que la segunda entrega debe dejar (o poner) en español (criteria/08-languages-part-2.md). El idioma es el es-CO
// que fija __tests__/setup/idioma.ts para toda la suite.
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signOut: jest.fn() }) }));
jest.mock('@/lib/api/users', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));
jest.mock('@/lib/api/savings', () => {
  const loading = () => new Promise(() => {});
  return {
    getMonthGoal: loading,
    getSavingsProgress: loading,
    getCumulativeSavings: loading,
  };
});
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));

const FIELD = 'Escribe ELIMINAR para confirmar';

async function openDialog() {
  await render(<Profile />);
  await fireEvent.press(await screen.findByText('Eliminar mi cuenta'));
}
const confirm = () => screen.getByRole('button', { name: 'Eliminar cuenta' });

beforeEach(() => {
  jest
    .mocked(getProfile)
    .mockReset()
    .mockResolvedValue({ id: 'u1', name: 'Ana', email: 'ana@correo.com', photoUrl: null });
  jest.mocked(deleteAccount).mockReset();
});

describe('En español', () => {
  it('CA-RF47-61 las recomendaciones muestran el message del backend tal cual', async () => {
    const message = 'En Alimentación gastaste $ 120.000 más que el mes pasado.';
    jest.mocked(getRecommendations).mockResolvedValue({
      period: '2026-09',
      recommendations: [
        {
          code: 'CATEGORY_SPIKE',
          message,
          data: {
            name: 'Alimentación',
            systemKey: 'FOOD',
            increase: 120000.4,
            increasePercentage: 60,
          },
        },
      ],
    });
    await render(<SavingsGoalScreen />);

    expect(await screen.findByText(message)).toBeOnTheScreen();
  });

  it('CA-RF47-85 sin conexión, eliminar la cuenta muestra el mensaje de red', async () => {
    jest.mocked(deleteAccount).mockRejectedValue(new NetworkError());
    await openDialog();
    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');

    await fireEvent.press(confirm());

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK, { exact: true });
  });

  it('CA-RF47-86 la palabra sigue siendo "ELIMINAR": con "DELETE" no se habilita', async () => {
    await openDialog();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'DELETE');
    expect(confirm()).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText(FIELD), 'ELIMINAR');
    expect(confirm()).toBeEnabled();
  });
});
