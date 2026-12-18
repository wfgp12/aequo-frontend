import Home from '@/app/index';
import { fireEvent, render, screen } from '@testing-library/react-native';

// El acceso a Ingresos recurrentes y a Seguridad social desde el inicio (criteria/07-income-contributions.md,
// CA-RF44-F08 y CA-RF45-F01). Mismo armado que budget-home.test.tsx.
const mockGo = jest.fn();

jest.mock('expo-router', () => {
  const { cloneElement } = require('react');
  return {
    Link: ({ children, href }: { children: React.ReactElement<any>; href: unknown }) =>
      cloneElement(children, { onPress: () => mockGo(href) }),
  };
});
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({ session: { user: { name: 'Ana' } } }),
}));

beforeEach(() => mockGo.mockReset());

describe('Inicio: ingresos recurrentes y seguridad social', () => {
  it('CA-RF44-F08 el botón "Ingresos recurrentes" lleva a /recurring-incomes y los dos botones de registro siguen igual', async () => {
    await render(<Home />);

    expect(screen.getByRole('button', { name: 'Registrar ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar egreso' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Registrar / })).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Ingresos recurrentes' }));

    expect(mockGo).toHaveBeenCalledWith('/recurring-incomes');
  });

  it('CA-RF45-F01 el botón "Seguridad social" lleva a /contributions y los dos botones de registro siguen igual', async () => {
    await render(<Home />);

    expect(screen.getAllByRole('button', { name: /^Registrar / })).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Seguridad social' }));

    expect(mockGo).toHaveBeenCalledWith('/contributions');
  });
});
