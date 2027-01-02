import NotFound from '@/app/+not-found';
import Reports from '@/app/reports';
import Transactions from '@/app/transactions';
import { deleteTransaction, listTransactions } from '@/lib/api/transactions';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FOOD, useSeptemberClock } from './helpers/english';
import { button, theSheet } from './helpers/cards';
import { MESSAGE_AND_ACTION, unknown } from './helpers/errors';
import { expectInWindow } from './helpers/feedback';

// Lo que debe seguir (o quedar) en español (criteria/08-idiomas.md). El idioma es el es-CO que fija
// __tests__/setup/idioma.ts para toda la suite.
jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  return {
    useRouter: () => ({ back: jest.fn() }),
    useFocusEffect: require('./helpers/router-mock').useFocusEffectMock,
    Link: ({ children }: { children: React.ReactNode }) => children,
    Stack: {
      Screen: ({ options }: { options: { title: string } }) => <Text>título: {options.title}</Text>,
    },
  };
});
// CAMBIA con #134 (criteria/11-deuda-inicio-reportes.md): Reportes trae la tarjeta «Deuda total» (usa `useFocusEffect`
// y `GET /debt-summary`); aquí solo se simula para que la pantalla no falle. Su comportamiento está en reports-debt.test.tsx.
jest.mock('@/lib/api/debt-summary', () => ({ getDebtSummary: () => new Promise(() => {}) }));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  listTransactions: jest.fn(),
  deleteTransaction: jest.fn(),
}));
jest.mock('@/lib/api/reports', () => {
  const loading = () => new Promise(() => {});
  return {
    getPeriodReport: loading,
    getCategoryReport: loading,
    getTrendReport: loading,
    getComparisonReport: loading,
  };
});

beforeEach(() => {
  useSeptemberClock();
  jest
    .mocked(listTransactions)
    .mockReset()
    .mockResolvedValue({
      items: [
        {
          id: 't1',
          type: 'EXPENSE',
          amount: 45000,
          date: '2026-09-17',
          categoryId: FOOD.id,
          // Un nombre distinto al de la tabla: en español manda el del backend
          category: { ...FOOD, name: 'Comida' },
          paymentMethod: 'DEBIT',
          description: '',
          flowType: 'REGULAR',
          createdAt: '2026-09-17T15:00:00.000Z',
        },
      ],
      nextCursor: null,
    });
  jest.mocked(deleteTransaction).mockReset().mockRejectedValue(unknown());
});

afterEach(() => {
  jest.useRealTimers();
});

describe('En español', () => {
  it('CA-RF47-10 las categorías generales muestran el nombre que manda el backend', async () => {
    await render(<Transactions />);

    expect(await screen.findByText('Comida')).toBeOnTheScreen();
  });

  it('CA-RF47-21 un error sin texto propio muestra el mensaje del backend y su acción, como hoy', async () => {
    await render(<Transactions />);
    await fireEvent.press(await screen.findByText('Comida'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Eliminar movimiento' }));

    await fireEvent.press(theSheet().getByRole('button', { name: 'Eliminar' }));

    await expectInWindow(MESSAGE_AND_ACTION);
  });

  it('CA-RF47-39 en Movimientos los filtros se titulan "Desde" y "Hasta"', async () => {
    await render(<Transactions />);

    expect(screen.getByText('Desde')).toBeOnTheScreen();
    expect(screen.getByText('Hasta')).toBeOnTheScreen();
    expect(screen.queryByText(/^(from|to)$/i)).toBeNull();
  });

  it('CA-RF47-39 en Reportes, en modo rango, los filtros se titulan "Desde" y "Hasta"', async () => {
    await render(<Reports />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));

    expect(screen.getByText('Desde')).toBeOnTheScreen();
    expect(screen.getByText('Hasta')).toBeOnTheScreen();
    expect(screen.queryByText(/^(from|to)$/i)).toBeNull();
    await fireEvent.press(button('Desde: 01/09/2026'));
    expect(screen.getByText('Quitar esta fecha')).toBeOnTheScreen();
  });

  it('CA-RF47-08 la pantalla no encontrada conserva su título', async () => {
    await render(<NotFound />);

    expect(screen.getByText(/Pantalla no encontrada/)).toBeOnTheScreen();
  });
});
