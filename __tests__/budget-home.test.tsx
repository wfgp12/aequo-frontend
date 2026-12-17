import Home from '@/app/index';
import { fireEvent, render, screen } from '@testing-library/react-native';

// El acceso a Presupuesto desde el inicio (criteria/07-budgets.md, CA-RF42-F01). Mismo armado que home.test.tsx.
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

describe('Inicio: presupuesto', () => {
  it('CA-RF42-F01 el botón "Presupuesto" lleva a /budget y los dos botones de registro siguen igual', async () => {
    await render(<Home />);

    expect(screen.getByRole('button', { name: 'Registrar ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar egreso' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^Registrar / })).toHaveLength(2);

    await fireEvent.press(screen.getByRole('button', { name: 'Presupuesto' }));

    expect(mockGo).toHaveBeenCalledWith('/budget');
  });
});
