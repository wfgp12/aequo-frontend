import Profile from '@/app/profile';
import { NetworkError } from '@/lib/api/client';
import { deleteAccount, getProfile } from '@/lib/api/users';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { button, pending, theSheet } from './helpers/cards';
import { NETWORK_EN } from './helpers/english';
import { unknown } from './helpers/errors';

// Perfil y eliminación de la cuenta en inglés (criteria/08-languages-part-2.md).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

const mockBack = jest.fn();
const mockSignOut = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/lib/session/session', () => ({ useSession: () => ({ signOut: mockSignOut }) }));
jest.mock('@/lib/api/users', () => ({ getProfile: jest.fn(), deleteAccount: jest.fn() }));

const USER = {
  id: 'u1',
  name: 'María Peña',
  email: 'maria@correo.com',
  photoUrl: 'https://correo.com/foto.png',
};
const profileMock = jest.mocked(getProfile);
const deleteMock = jest.mocked(deleteAccount);
const FIELD = 'Type DELETE to confirm';

beforeEach(() => {
  mockBack.mockReset();
  mockSignOut.mockReset().mockResolvedValue(undefined);
  profileMock.mockReset().mockResolvedValue(USER);
  deleteMock.mockReset().mockResolvedValue(undefined);
});

async function show() {
  await render(<Profile />);
  await screen.findByText(USER.name);
}
async function openDialog() {
  await show();
  await fireEvent.press(button('Delete my account'));
  await screen.findByText('Delete your account?');
}
const write = (word: string) => fireEvent.changeText(screen.getByLabelText(FIELD), word);
const confirm = () => theSheet().getByRole('button', { name: 'Delete account' });
const texts = (...list: string[]) => {
  for (const text of list) expect(screen.getByText(text)).toBeOnTheScreen();
};

describe('Pantalla de perfil', () => {
  it('CA-RF47-84 la pantalla está en inglés y el nombre y el correo no cambian', async () => {
    await show();

    texts(
      'Profile',
      'María Peña',
      'maria@correo.com',
      'Sign-in',
      'Google',
      'Your name and photo come from your Google account.',
      'Danger zone',
      'Deleting your account permanently erases all your transactions, cards, loans, budget, categories and goals.',
    );
    expect(screen.getByLabelText('Your profile photo')).toBeOnTheScreen();
    expect(button('Sign out')).toBeOnTheScreen();
    expect(button('Delete my account')).toBeOnTheScreen();
  });

  it('CA-RF47-45 el botón de volver se anuncia "Back"', async () => {
    await show();

    await fireEvent.press(button('Back'));

    expect(mockBack).toHaveBeenCalled();
  });

  it('CA-RF47-84 la carga se anuncia en inglés', async () => {
    profileMock.mockReturnValue(new Promise(() => {}));
    await render(<Profile />);

    expect(screen.getByLabelText('Loading your profile')).toBeOnTheScreen();
  });

  it.each([
    ['falla', unknown(), "We couldn't load your profile. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-84 si %s, lo dice en inglés con "Try again"', async (_case, failure, notice) => {
    profileMock.mockRejectedValue(failure);
    await render(<Profile />);
    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });

    await fireEvent.press(button('Try again'));

    expect(profileMock).toHaveBeenCalledTimes(2);
  });
});

describe('Eliminar la cuenta', () => {
  it('CA-RF47-85 el diálogo está en inglés', async () => {
    await openDialog();
    const sheet = theSheet();

    expect(sheet.getByLabelText('Delete your account?')).toBeOnTheScreen();
    for (const text of [
      "Your transactions, cards, loans, budget, custom categories and savings goal will be permanently erased. This can't be undone.",
      FIELD,
      'The button turns on when you type the exact word.',
    ]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    expect(sheet.getByPlaceholderText('DELETE')).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    expect(confirm()).toBeDisabled();
  });

  it('CA-RF47-86 con "DELETE" se habilita "Delete account"', async () => {
    await openDialog();

    await write('DELETE');

    expect(confirm()).toBeEnabled();
  });

  it.each(['delete', 'DELETE ', 'ELIMINAR'])(
    'CA-RF47-86 con "%s" sigue deshabilitado y no elimina',
    async (word) => {
      await openDialog();

      await write(word);

      expect(confirm()).toBeDisabled();
      await fireEvent.press(confirm());
      expect(deleteMock).not.toHaveBeenCalled();
    },
  );

  it('CA-RF47-46 con doble toque elimina la cuenta una sola vez y cierra la sesión', async () => {
    const response = pending<void>();
    deleteMock.mockReturnValue(response.promise);
    await openDialog();
    await write('DELETE');
    const remove = confirm();

    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['falla', unknown(), "We couldn't delete your account. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])(
    'CA-RF47-85 si la eliminación %s, avisa en inglés y no cierra la sesión',
    async (_c, failure, notice) => {
      deleteMock.mockRejectedValue(failure);
      await openDialog();
      await write('DELETE');

      await fireEvent.press(confirm());

      expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
      expect(mockSignOut).not.toHaveBeenCalled();
    },
  );
});
