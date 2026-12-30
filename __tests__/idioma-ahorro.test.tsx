import SavingsGoalScreen from '@/app/savings-goal';
import { NetworkError } from '@/lib/api/client';
import { getRecommendations } from '@/lib/api/recommendations';
import {
  createGoal,
  deleteGoal,
  getCumulativeSavings,
  getMonthGoal,
  getSavingsProgress,
  saveActualSavings,
  updateGoal,
  type SavingsGoal,
  type SavingsProgress,
} from '@/lib/api/savings';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK_EN, useSeptemberClock } from './helpers/english';
import { button, pending, theSheet, UUID } from './helpers/cards';
import { unknown, withCode } from './helpers/errors';
import { keys } from './helpers/amount';

// Meta de ahorro en inglés: avance, meta y ahorro anotado (criteria/08-languages-part-2.md). Hoy es el 17 de
// septiembre de 2026; el backend se simula en el borde de los adaptadores.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('@/lib/api/savings', () => ({
  getMonthGoal: jest.fn(),
  getSavingsProgress: jest.fn(),
  createGoal: jest.fn(),
  updateGoal: jest.fn(),
  deleteGoal: jest.fn(),
  getCumulativeSavings: jest.fn(),
  saveActualSavings: jest.fn(),
}));
jest.mock('@/lib/api/recommendations', () => ({ getRecommendations: jest.fn() }));

const monthGoal = jest.mocked(getMonthGoal);
const progressMock = jest.mocked(getSavingsProgress);
const createMock = jest.mocked(createGoal);
const updateMock = jest.mocked(updateGoal);
const removeMock = jest.mocked(deleteGoal);
const cumulativeMock = jest.mocked(getCumulativeSavings);
const recordMock = jest.mocked(saveActualSavings);

const GOAL: SavingsGoal = {
  id: 'm9',
  goalType: 'FIXED_AMOUNT',
  targetValue: 1500000,
  period: '2026-09',
  actualSavings: 0,
  createdAt: '2026-09-01T10:00:00.000Z',
  updatedAt: '2026-09-01T10:00:00.000Z',
};
const PROGRESS: SavingsProgress = {
  period: '2026-09',
  ownIncome: 4500000,
  expenses: 3250000,
  monthSavings: 1250000,
  goal: { id: 'm9', goalType: 'FIXED_AMOUNT', targetValue: 1500000, goalAmount: 1500000 },
  available: -250000,
  progressPercentage: 83.3333,
};
const CUMULATIVE = {
  total: 500000,
  months: [
    { period: '2026-07', actualSavings: 300000, cumulative: 300000 },
    { period: '2026-08', actualSavings: 200000, cumulative: 500000 },
    { period: '2026-09', actualSavings: 0, cumulative: 500000 },
  ],
};

/** El backend con (o sin) meta de septiembre; los demás meses siempre tienen la suya. */
function serve(goal: SavingsGoal | null) {
  monthGoal
    .mockReset()
    .mockImplementation(async (month) =>
      month === '2026-09' ? goal : { ...GOAL, id: `m-${month}`, period: month },
    );
}

beforeEach(() => {
  useSeptemberClock();
  serve(GOAL);
  progressMock.mockReset().mockResolvedValue(PROGRESS);
  createMock.mockReset().mockResolvedValue(GOAL);
  updateMock.mockReset().mockResolvedValue(GOAL);
  removeMock.mockReset().mockResolvedValue(undefined);
  cumulativeMock.mockReset().mockResolvedValue(CUMULATIVE);
  recordMock.mockReset().mockResolvedValue(GOAL);
  jest
    .mocked(getRecommendations)
    .mockReset()
    .mockResolvedValue({ period: '2026-09', recommendations: [] });
});

afterEach(() => {
  jest.useRealTimers();
});

/** La pantalla con el progreso, el formulario y lo anotado ya cargados. */
async function show() {
  await render(<SavingsGoalScreen />);
  await screen.findByText(/\$ 1\.250\.000/);
  await screen.findByText('July 2026');
}
const amountField = () => screen.getByLabelText('Amount in pesos');
const writeAmount = (value: string) => fireEvent.changeText(amountField(), keys(value));
const percentField = () => screen.getByLabelText('Percentage of your income');

describe('Encabezado y avance del mes', () => {
  it('CA-RF47-53 título, mes, ahorro, barra y lo que falta, en inglés', async () => {
    await show();

    expect(screen.getByText('Savings goal')).toBeOnTheScreen();
    // El mes del progreso y el de la fila anotada se llaman igual
    expect(screen.getAllByText('September 2026').length).toBeGreaterThan(0);
    expect(screen.getByText("This month's savings")).toBeOnTheScreen();
    expect(screen.getByLabelText('Savings goal progress')).toBeOnTheScreen();
    expect(screen.getByText('You need $ 250.000 more to reach your goal')).toBeOnTheScreen();
  });

  it('CA-RF47-45 el botón de volver se anuncia "Back"', async () => {
    await show();

    await fireEvent.press(button('Back'));

    expect(mockBack).toHaveBeenCalled();
  });

  it.each([
    [
      'la meta cumplida con excedente',
      { available: 100000, progressPercentage: 108 },
      ["You reached this month's goal!", 'You saved $ 100.000 more than you planned.'],
    ],
    [
      'un mes sin meta',
      { goal: null, progressPercentage: null },
      ["You haven't set this month's goal yet. Set it below to see your progress here."],
    ],
    [
      'un mes sin ingresos',
      { progressPercentage: null },
      ["There's no income this month to measure your goal yet. Add one to see your progress."],
    ],
  ])('CA-RF47-53 %s se explica en inglés', async (_case, changes, expected) => {
    progressMock.mockResolvedValue({ ...PROGRESS, ...changes });
    await show();

    for (const text of expected) expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('CA-RF47-53 / 54 / 57 las tres cargas se anuncian en inglés', async () => {
    progressMock.mockReturnValue(new Promise(() => {}));
    monthGoal.mockReturnValue(new Promise(() => {}));
    cumulativeMock.mockReturnValue(new Promise(() => {}));
    await render(<SavingsGoalScreen />);

    expect(screen.getByLabelText('Loading your savings progress')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your savings goal')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your recorded savings')).toBeOnTheScreen();
  });

  it('CA-RF47-53 el fallo del progreso se explica en inglés y "Try again" lo vuelve a pedir', async () => {
    progressMock.mockRejectedValue(unknown());
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByText(
        "We couldn't load your savings progress. Please try again in a few minutes.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(button('Try loading savings progress again'));

    expect(progressMock).toHaveBeenCalledTimes(2);
  });

  it('CA-RF47-45 el fallo de la meta se explica en inglés y "Try again" la vuelve a pedir', async () => {
    monthGoal.mockReset().mockRejectedValue(unknown());
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByText(
        "We couldn't load your savings goal. Please try again in a few minutes.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(button('Try again'));

    expect(monthGoal).toHaveBeenCalledTimes(2);
  });

  it('CA-RF47-45 sin conexión el progreso, la meta y lo anotado muestran el mensaje de red en inglés', async () => {
    progressMock.mockRejectedValue(new NetworkError());
    monthGoal.mockReset().mockRejectedValue(new NetworkError());
    cumulativeMock.mockRejectedValue(new NetworkError());
    await render(<SavingsGoalScreen />);

    expect(await screen.findAllByText(NETWORK_EN)).toHaveLength(3);
    expect(screen.getAllByText('Try again')).toHaveLength(3);
  });
});

describe('Formulario de la meta', () => {
  it('CA-RF47-54 con meta: tipos, ayuda, nota del mes y botones en inglés', async () => {
    await show();

    expect(screen.getByRole('button', { name: 'Amount', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Percentage', selected: false })).toBeOnTheScreen();
    expect(screen.getByText('Monthly goal')).toBeOnTheScreen();
    expect(
      screen.getByText(
        "It's what you want to have left each month after subtracting your expenses from your income.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('This goal is for September 2026. You can set a new one every month.'),
    ).toBeOnTheScreen();
    expect(button('Save goal')).toBeOnTheScreen();
    expect(button('Remove goal')).toBeOnTheScreen();
  });

  it('CA-RF47-54 en porcentaje, el campo y su ayuda en inglés', async () => {
    serve(null);
    await show();

    await fireEvent.press(button('Percentage'));

    expect(percentField()).toBeOnTheScreen();
    expect(screen.getByText('% of your income')).toBeOnTheScreen();
    expect(
      screen.getByText(
        "It's the share of your income you want to have left each month, after subtracting your expenses.",
      ),
    ).toBeOnTheScreen();
  });

  it.each([
    ['Amount', '', 'Enter an amount greater than zero.'],
    ['Percentage', '', 'Enter a percentage greater than 0.'],
    ['Percentage', '150', "The percentage can't be more than 100."],
  ])('CA-RF47-55 en %s, "%s" avisa en inglés sin guardar', async (type, value, notice) => {
    serve(null);
    await show();
    await fireEvent.press(button(type));
    if (value) await fireEvent.changeText(percentField(), value);

    await fireEvent.press(button('Save goal'));

    expect(screen.getByRole('alert')).toHaveTextContent(notice);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF47-46 / CA-RF47-55 con doble toque crea una sola meta con lo escrito y avisa "Goal saved."', async () => {
    serve(null);
    const response = pending<SavingsGoal>();
    createMock.mockReturnValue(response.promise);
    await show();
    await writeAmount('1500000');
    const save = button('Save goal');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(GOAL));

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(createMock.mock.calls[0][0]).toStrictEqual({
      goalType: 'FIXED_AMOUNT',
      targetValue: 1500000,
      period: '2026-09',
    });
    expect(createMock.mock.calls[0][1]).toMatch(UUID);
    expect(await screen.findByText('Goal saved.')).toBeOnTheScreen();
  });

  it('CA-RF47-46 al actualizar la meta, con doble toque guarda una sola vez', async () => {
    const response = pending<SavingsGoal>();
    updateMock.mockReturnValue(response.promise);
    await show();
    await writeAmount('2000000');
    const save = button('Save goal');

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(GOAL));

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith('m9', {
      goalType: 'FIXED_AMOUNT',
      targetValue: 2000000,
    });
    expect(createMock).not.toHaveBeenCalled();
  });

  it('CA-RF47-46 el porcentaje escrito con coma se envía igual que en español', async () => {
    await show();
    await fireEvent.press(button('Percentage'));
    await fireEvent.changeText(percentField(), '12,5');

    await fireEvent.press(button('Save goal'));

    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(updateMock).toHaveBeenCalledWith('m9', { goalType: 'PERCENTAGE', targetValue: 12.5 });
  });

  it('CA-RF47-55 si la meta ya existía, lo dice en inglés', async () => {
    serve(null);
    createMock.mockRejectedValue(withCode(409, 'GOAL_ALREADY_EXISTS'));
    await show();
    await writeAmount('1500000');

    await fireEvent.press(button('Save goal'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "You already have a goal for this month. Here's the saved one.",
    );
  });

  it.each([
    [
      'ya no existe',
      withCode(404, 'GOAL_NOT_FOUND'),
      'This goal no longer exists. Save it again to create it.',
    ],
    [
      'sigue en proceso',
      withCode(409, 'IDEMPOTENCY_IN_PROGRESS'),
      'Your goal is still being saved. Wait a few seconds and try again.',
    ],
    ['falla', unknown(), "We couldn't save your goal. Check the value and try again."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-55 al guardar y %s, avisa en inglés', async (_case, failure, notice) => {
    updateMock.mockRejectedValue(failure);
    await show();
    await writeAmount('1600000');

    await fireEvent.press(button('Save goal'));

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
  });
});

describe('Quitar la meta', () => {
  async function openDialog() {
    await show();
    await fireEvent.press(button('Remove goal'));
    await screen.findByText('Remove your savings goal?');
  }
  const confirm = () => theSheet().getByRole('button', { name: 'Remove' });

  it('CA-RF47-45 / CA-RF47-56 el diálogo está en inglés, con "Cancel" y "Remove"', async () => {
    await openDialog();

    expect(theSheet().getByLabelText('Remove your savings goal?')).toBeOnTheScreen();
    expect(
      theSheet().getByText("The goal for September 2026 will be removed. This can't be undone."),
    ).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    expect(confirm()).toBeOnTheScreen();
  });

  it('CA-RF47-46 / CA-RF47-56 con doble toque la quita una sola vez y avisa "Goal removed."', async () => {
    const response = pending<void>();
    removeMock.mockReturnValue(response.promise);
    await openDialog();
    const remove = confirm();

    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise());

    expect(removeMock).toHaveBeenCalledTimes(1);
    expect(removeMock).toHaveBeenCalledWith('m9');
    expect(await screen.findByText('Goal removed.')).toBeOnTheScreen();
  });

  it.each([
    [
      'ya hay ahorro anotado',
      withCode(409, 'GOAL_HAS_SAVINGS'),
      "You already recorded savings this month, so the goal can't be removed. Delete what you recorded first.",
    ],
    ['falla', unknown(), "We couldn't remove your goal. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-56 si %s, lo explica en inglés', async (_case, failure, notice) => {
    removeMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(confirm());

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
  });
});

describe('Ahorro anotado', () => {
  it('CA-RF47-57 total, filas con y sin anotar y etiquetas accesibles en inglés', async () => {
    await show();

    expect(screen.getByText("Savings you've recorded")).toBeOnTheScreen();
    expect(screen.getByText('Total recorded')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total recorded, $ 500.000')).toBeOnTheScreen();
    expect(screen.getByText('Not recorded')).toBeOnTheScreen();
    expect(screen.getByText('You recorded $ 300.000')).toBeOnTheScreen();
    expect(screen.getAllByText('So far $ 500.000')).toHaveLength(2);
    expect(
      screen.getByLabelText('September 2026, not recorded, so far $ 500.000'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('July 2026, you recorded $ 300.000, so far $ 300.000'),
    ).toBeOnTheScreen();
    expect(button('Record savings for September 2026')).toBeOnTheScreen();
    expect(button('Change savings for August 2026')).toBeOnTheScreen();
    expect(screen.getByText('Record')).toBeOnTheScreen();
    expect(screen.getAllByText('Change')).toHaveLength(2);
  });

  it('CA-RF47-57 sin meses con meta lo dice en inglés', async () => {
    cumulativeMock.mockResolvedValue({ total: 0, months: [] });
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByText(
        'No months with a goal yet. Once you set your goal, you can record here how much you saved.',
      ),
    ).toBeOnTheScreen();
  });

  it('CA-RF47-57 el fallo se explica en inglés y "Try again" lo vuelve a pedir', async () => {
    cumulativeMock.mockRejectedValue(unknown());
    await render(<SavingsGoalScreen />);

    expect(
      await screen.findByText(
        "We couldn't load your recorded savings. Please try again in a few minutes.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(button('Try loading recorded savings again'));

    expect(cumulativeMock).toHaveBeenCalledTimes(2);
  });
});

describe('Hoja para anotar o borrar el ahorro', () => {
  async function openSheet(name = 'Change savings for August 2026') {
    await show();
    await fireEvent.press(button(name));
    await screen.findByText(/Savings for/);
  }
  const sheetAmount = () => theSheet().getByLabelText('Amount in pesos');
  const saveButton = () => theSheet().getByRole('button', { name: 'Record savings' });

  it('CA-RF47-58 título, campo, ayuda y botones en inglés', async () => {
    await openSheet();
    const sheet = theSheet();

    expect(sheet.getByText('Savings for August 2026')).toBeOnTheScreen();
    expect(sheet.getByText('How much did you manage to save?')).toBeOnTheScreen();
    expect(
      sheet.getByText("It's what you actually managed to put aside that month. You enter it."),
    ).toBeOnTheScreen();
    expect(saveButton()).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Delete what you recorded' })).toBeOnTheScreen();
    expect(sheet.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('CA-RF47-58 guardar vacío avisa en inglés', async () => {
    await openSheet('Record savings for September 2026');

    await fireEvent.press(saveButton());

    expect(screen.getByRole('alert')).toHaveTextContent('Enter how much you saved.');
    expect(recordMock).not.toHaveBeenCalled();
  });

  it('CA-RF47-46 con doble toque anota una sola vez lo escrito', async () => {
    const response = pending<SavingsGoal>();
    recordMock.mockReturnValue(response.promise);
    await openSheet();
    await fireEvent.changeText(sheetAmount(), '25000000');
    const save = saveButton();

    await fireEvent.press(save);
    await fireEvent.press(save);
    await act(async () => response.resolvePromise(GOAL));

    expect(recordMock).toHaveBeenCalledTimes(1);
    expect(recordMock).toHaveBeenCalledWith('m-2026-08', 250000);
  });

  it.each([
    [
      'el mes ya no tiene meta',
      withCode(404, 'GOAL_NOT_FOUND'),
      "That month no longer has a goal, so savings can't be recorded.",
    ],
    ['falla', unknown(), "We couldn't record your savings. Please try again in a few minutes."],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-58 si %s al guardar, avisa en inglés', async (_case, failure, notice) => {
    recordMock.mockRejectedValue(failure);
    await openSheet();
    await fireEvent.changeText(sheetAmount(), '25000000');

    await fireEvent.press(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
  });

  async function openDialog() {
    await openSheet();
    await fireEvent.press(button('Delete what you recorded'));
    await screen.findByText('Delete what you recorded?');
  }
  const confirm = () => theSheet().getByRole('button', { name: 'Delete' });

  it('CA-RF47-45 / CA-RF47-58 el diálogo de borrar está en inglés y con doble toque borra una vez', async () => {
    const response = pending<SavingsGoal>();
    recordMock.mockReturnValue(response.promise);
    await openDialog();

    expect(
      theSheet().getByText(
        "The savings recorded for August 2026 will be deleted. That month's goal stays the same.",
      ),
    ).toBeOnTheScreen();
    expect(theSheet().getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
    const remove = confirm();
    await fireEvent.press(remove);
    await fireEvent.press(remove);
    await act(async () => response.resolvePromise(GOAL));

    expect(recordMock).toHaveBeenCalledTimes(1);
    expect(recordMock).toHaveBeenCalledWith('m-2026-08', 0);
  });

  it.each([
    [
      'falla',
      unknown(),
      "We couldn't delete what you recorded. Please try again in a few minutes.",
    ],
    ['no hay conexión', new NetworkError(), NETWORK_EN],
  ])('CA-RF47-58 si el borrado %s, avisa en inglés', async (_case, failure, notice) => {
    recordMock.mockRejectedValue(failure);
    await openDialog();

    await fireEvent.press(confirm());

    expect(await screen.findByRole('alert')).toHaveTextContent(notice, { exact: true });
  });
});
