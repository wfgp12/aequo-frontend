// Los simulacros comunes de las pruebas de préstamos y abonos desde «Registrar ingreso» y «Registrar egreso»
// (criteria/23-debts-from-register.md). No son pruebas. Se importa ANTES que cualquier cosa de la app:
//   import './helpers/debt-register-mocks';
// `jest.mock` vale para todo el archivo de prueba que lo importa: el backend se simula en el borde de los adaptadores y
// la sesión es la real (de ella depende de quién son el borrador y lo que se recuerda de un envío).
jest.mock('expo-router', () => {
  const mock = require('./router-mock');
  return {
    ...mock.expoRouterMock(),
    useRouter: () => ({ ...mock.router, canGoBack: () => true }),
    Redirect: () => null,
  };
});
jest.mock('@/lib/api/debts', () => ({
  listDebts: jest.fn(),
  fetchDebts: jest.fn(),
  createLoan: jest.fn(),
  deleteLoan: jest.fn(),
  listDebtPayments: jest.fn(),
  createDebtPayment: jest.fn(),
  deleteDebtPayment: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  ...jest.requireActual('@/lib/api/categories'),
  listCategories: jest.fn(),
}));
jest.mock('@/lib/api/transactions', () => ({
  ...jest.requireActual('@/lib/api/transactions'),
  createTransaction: jest.fn(),
}));
jest.mock('@/lib/api/cards', () => ({
  ...jest.requireActual('@/lib/api/cards'),
  listCards: jest.fn(),
  getInstallmentPreview: jest.fn(),
  createPurchase: jest.fn(),
}));
jest.mock('expo-secure-store', () => require('./device-storage').secureStoreMock());
jest.mock('@/lib/session/session-storage', () => require('./device-storage').sessionStorageMock());
jest.mock('@/lib/session/firebase', () => ({ auth: { signOut: jest.fn(async () => {}) } }));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
