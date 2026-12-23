import { screen } from 'expo-router/testing-library';
import { MOBILE, DESKTOP, resetApp } from './helpers/navigation';
import { DEBT, SHOWN, TEXT_DEBT, TEXT_DEBT_EN } from './helpers/debt-summary';
import {
  type Handler,
  gate,
  homeBackend,
  OFFLINE,
  openHome,
  serverError,
  useSeptember,
} from './helpers/home';

// La deuda pendiente del Inicio en inglés (criteria/11-deuda-inicio-reportes.md, CA-RF48-G21): con el dispositivo en
// inglés, los textos nuevos salen del diccionario en inglés y no queda ninguno en español.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

const fetchMock = jest.fn();
const SPANISH = [
  TEXT_DEBT.loading,
  TEXT_DEBT.failed,
  TEXT_DEBT.note,
  TEXT_DEBT.homeTitle,
  'Ver tarjetas',
  'Ver préstamos',
];

beforeEach(() => {
  useSeptember();
  resetApp();
  jest.clearAllMocks();
  homeBackend(fetchMock);
});

describe.each([
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
])('Inicio, deuda pendiente en inglés: en %s', (_name, width) => {
  it('CA-RF48-G21 la tarjeta con cifras sale en inglés, con la nota y las cifras «label, value»', async () => {
    await openHome(width);

    expect(await screen.findByText(TEXT_DEBT_EN.homeTitle)).toBeOnTheScreen();
    expect(await screen.findByText(SHOWN.total)).toBeOnTheScreen();
    expect(screen.getByText(TEXT_DEBT_EN.note)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Total, ${SHOWN.total}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Cards, ${SHOWN.cards}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Loans, ${SHOWN.loans}`)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'See cards' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'See loans' })).toBeOnTheScreen();
    SPANISH.forEach((text) => expect(screen.queryByText(text)).toBeNull());
    expect(screen.queryByLabelText('Tarjetas, ' + SHOWN.cards)).toBeNull();
  });

  it('CA-RF48-G21 el indicador de carga sale en inglés', async () => {
    const answer = gate(DEBT);
    homeBackend(fetchMock, { debt: () => answer.promise });
    await openHome(width);

    expect(await screen.findByLabelText(TEXT_DEBT_EN.loading)).toBeOnTheScreen();
    expect(screen.queryByLabelText(TEXT_DEBT.loading)).toBeNull();
  });

  it.each([
    ['un error del servidor', () => serverError(), TEXT_DEBT_EN.failed],
    [
      'falta de conexión',
      OFFLINE,
      "We can't reach the server. Check your internet connection and try again.",
    ],
  ])(
    'CA-RF48-G21 el aviso por %s y «Retry debt» salen en inglés',
    async (_case, broken, message) => {
      homeBackend(fetchMock, { debt: broken as Handler });
      await openHome(width);

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: TEXT_DEBT_EN.retry })).toBeOnTheScreen();
      expect(screen.queryByText(TEXT_DEBT.failed)).toBeNull();
      expect(screen.queryByRole('button', { name: TEXT_DEBT.retry })).toBeNull();
    },
  );
});
