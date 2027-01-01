import RootLayout from '@/app/_layout';
import { NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { NETWORK, pending, UUID } from './helpers/cards';
import { backToForeground, watchAppState } from './helpers/recurring-layout';
import { ADD_LABEL, DELETE_TITLE } from './helpers/recurring-texts';
import {
  api,
  fill,
  flip,
  listSwitch,
  modals,
  press,
  resetApi,
  save,
  settle,
  sheetButton,
  useClock,
  writeAmount,
} from './helpers/recurring';
import { expectRetryWindow, dismissWindow } from './helpers/feedback';

// La generación de la apertura y las acciones del usuario sobre un ingreso recurrente
// (criteria/07-income-contributions.md, CA-RF44-F03, F04 y F28). El layout pide la generación y la pantalla real de
// "Ingresos recurrentes" está abierta.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-safe-area-context', () =>
  require('./helpers/recurring-layout').safeAreaMock(),
);
jest.mock('@/lib/session/session', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => require('./helpers/layout-mocks').sessionOf('active'),
}));
jest.mock('@/lib/api/recurring-incomes', () => ({
  generateRecurringIncomes: jest.fn(),
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));
jest.mock('expo-router', () =>
  require('./helpers/recurring-layout').layoutWith('recurring-incomes'),
);

let testNumber = 0;
const FAILED =
  'No pudimos actualizar tus ingresos recurrentes. Inténtalo de nuevo en unos minutos.';

beforeEach(() => {
  testNumber += 1;
  // Un día distinto para cada prueba y distinto de 3 (el día con el que se crea el ingreso)
  useClock(2027, 0, 1 + testNumber * 10);
  resetApi();
  watchAppState();
});
afterEach(() => jest.useRealTimers());

async function showScreen() {
  await render(<RootLayout />);
  await screen.findByRole('button', { name: ADD_LABEL });
}

describe('La generación que está en curso y las acciones del usuario', () => {
  it('CA-RF44-F04 si la de la apertura sigue en curso, el cambio espera su resultado y no se envía otra generación', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();

    await flip(() => listSwitch('Salario'));

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.update).not.toHaveBeenCalled();
    await act(async () => opening.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F04 si la de la apertura falla, el cambio no se hace y se ofrece "Reintentar", que genera otra vez y hace el cambio', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();
    await flip(() => listSwitch('Salario'));

    await act(async () => opening.rejectPromise(new NetworkError()));

    await expectRetryWindow(NETWORK);
    expect(api.update).not.toHaveBeenCalled();
    expect(api.generate).toHaveBeenCalledTimes(1);

    await press('Reintentar');

    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(api.generate.mock.calls[1][0]).toMatch(UUID);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
  });

  it('CA-RF44-F04 un fallo de la generación de la apertura con otro motivo se explica con el texto de la app', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();
    await flip(() => listSwitch('Salario'));

    await act(async () => opening.rejectPromise(new Error('boom')));

    await expectRetryWindow(FAILED);
    expect(screen.queryByText('boom')).toBeNull();
    expect(api.update).not.toHaveBeenCalled();
  });

  it('CA-RF44-F04 si la de la apertura ya terminó, el cambio hace su propia generación antes', async () => {
    await showScreen();
    await act(async () => {});
    expect(api.generate).toHaveBeenCalledTimes(1);

    await flip(() => listSwitch('Salario'));

    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.generate.mock.invocationCallOrder[1]).toBeLessThan(
      api.update.mock.invocationCallOrder[0],
    );
  });
});

describe('La generación que sigue a crear un ingreso', () => {
  it('CA-RF44-F28 CA-RF44-F03 tras crear se genera otra vez aunque hoy ya haya salido bien una', async () => {
    await showScreen();
    await act(async () => {});
    expect(api.generate).toHaveBeenCalledTimes(1);
    await press(ADD_LABEL);
    await screen.findByText('Ingreso recurrente');
    await fill({ day: '3' });

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    expect(api.generate.mock.calls[1][0]).toMatch(UUID);
    expect(api.generate.mock.calls[1][0]).not.toBe(api.generate.mock.calls[0][0]);
    expect(api.create.mock.invocationCallOrder[0]).toBeLessThan(
      api.generate.mock.invocationCallOrder[1],
    );
  });

  it('CA-RF44-F28 si esa generación falla no se ve ningún error y el ingreso queda guardado', async () => {
    await showScreen();
    await act(async () => {});
    api.generate.mockRejectedValueOnce(new NetworkError());
    await press(ADD_LABEL);
    await screen.findByText('Ingreso recurrente');
    await dismissWindow();
    await fill({ day: '3' });

    await fireEvent.press(save());

    await waitFor(() => expect(modals()).toBe(0));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(NETWORK)).toBeNull();
    // El ingreso quedó guardado y el usuario no tiene nada que hacer
    expect(api.create).toHaveBeenCalledTimes(1);
  });
});

// --- Las demás carreras: la generación en curso puede ser la de la apertura, la de primer plano o la de después de crear ---

const nextDay = () => jest.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
const foreground = () => act(async () => backToForeground());
const openEdit = async () => {
  await fireEvent.press(await screen.findByRole('button', { name: /^Salario, / }));
  await screen.findByText('Ingreso recurrente');
};

describe('Guardar, eliminar y reactivar mientras una generación sigue en curso', () => {
  it('CA-RF44-F04 guardar una edición mientras la de la apertura sigue en curso espera, sin otra generación', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();
    await openEdit();
    await writeAmount('4000000');

    await fireEvent.press(save());

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.update).not.toHaveBeenCalled();
    await act(async () => opening.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { amount: 4000000 }));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F04 confirmar "Eliminar" mientras la de la apertura sigue en curso espera, sin otra generación', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();
    await openEdit();
    await fireEvent.press(sheetButton('Eliminar ingreso recurrente'));
    await screen.findByText(DELETE_TITLE);

    await fireEvent.press(sheetButton('Eliminar'));

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.remove).not.toHaveBeenCalled();
    await act(async () => opening.resolvePromise([]));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('ri-salary'));
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F04 reactivar mientras la de la apertura sigue en curso espera; después se hace el cambio y la generación posterior', async () => {
    const opening = pending<[]>();
    api.generate.mockReturnValueOnce(opening.promise);
    await showScreen();

    await flip(() => listSwitch('Clases particulares'));

    expect(api.generate).toHaveBeenCalledTimes(1);
    expect(api.update).not.toHaveBeenCalled();
    await act(async () => opening.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true }));
    // Una sola generación más: la de después de reactivar
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
  });

  it('CA-RF44-F04 un cambio mientras la generación de primer plano sigue en curso espera, sin otra generación', async () => {
    await showScreen();
    await settle();
    const returning = pending<[]>();
    api.generate.mockReturnValueOnce(returning.promise);
    nextDay();
    await foreground();
    expect(api.generate).toHaveBeenCalledTimes(2);

    await flip(() => listSwitch('Salario'));

    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.update).not.toHaveBeenCalled();
    await act(async () => returning.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    expect(api.generate).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F04 un cambio mientras la generación de después de crear sigue en curso espera, sin otra generación', async () => {
    await showScreen();
    await settle();
    const afterCreate = pending<[]>();
    api.generate.mockReturnValueOnce(afterCreate.promise);
    await press(ADD_LABEL);
    await screen.findByText('Ingreso recurrente');
    await fill({ day: '3' });
    await fireEvent.press(save());
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(modals()).toBe(0));

    await flip(() => listSwitch('Salario'));

    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(api.update).not.toHaveBeenCalled();
    await act(async () => afterCreate.resolvePromise([]));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('ri-salary', { active: false }));
    expect(api.generate).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F04 volver a primer plano durante la generación de después de crear no envía otra', async () => {
    await showScreen();
    await settle();
    const afterCreate = pending<[]>();
    api.generate.mockReturnValueOnce(afterCreate.promise);
    await press(ADD_LABEL);
    await screen.findByText('Ingreso recurrente');
    await fill({ day: '3' });
    await fireEvent.press(save());
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(2));

    nextDay();
    await foreground();
    await foreground();

    expect(api.generate).toHaveBeenCalledTimes(2);
    await act(async () => afterCreate.resolvePromise([]));
    expect(api.generate).toHaveBeenCalledTimes(2);
  });

  it('CA-RF44-F04 volver a primer plano durante la generación de después de reactivar no envía otra', async () => {
    await showScreen();
    await settle();
    const afterToggle = pending<[]>();
    api.generate.mockResolvedValueOnce([]).mockReturnValueOnce(afterToggle.promise);

    await flip(() => listSwitch('Clases particulares'));
    await waitFor(() => expect(api.generate).toHaveBeenCalledTimes(3));
    expect(api.update).toHaveBeenCalledWith('ri-classes', { active: true });

    nextDay();
    await foreground();

    expect(api.generate).toHaveBeenCalledTimes(3);
    await act(async () => afterToggle.resolvePromise([]));
    expect(api.generate).toHaveBeenCalledTimes(3);
  });
});
