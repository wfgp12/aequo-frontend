import RecurringIncomes from '@/app/recurring-incomes';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, render, screen, within } from '@testing-library/react-native';
import { NETWORK, pending } from './helpers/cards';
import { CLASSES, income, INCOMES, RENT, SALARY } from './helpers/recurring-data';
import { ADD_LABEL, LOAD_FAILED } from './helpers/recurring-texts';
import {
  api,
  indicators,
  inOrder,
  isOn,
  listSwitch,
  press,
  resetApi,
  texts,
  useDecember18,
  writes,
} from './helpers/recurring';
import { returnOnFocus, router } from './helpers/router-mock';

// Pantalla "Ingresos recurrentes": la lista y sus estados (criteria/07-income-contributions.md, CA-RF44-F10 a F19).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/recurring-incomes', () => ({
  listRecurringIncomes: jest.fn(),
  createRecurringIncome: jest.fn(),
  updateRecurringIncome: jest.fn(),
  deleteRecurringIncome: jest.fn(),
  generateRecurringIncomes: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn(), createCategory: jest.fn() }));

const cardOf = (name: RegExp) => screen.getByRole('button', { name });
const loaded = async () => {
  await render(<RecurringIncomes />);
  await screen.findByRole('button', { name: ADD_LABEL });
};

beforeEach(() => {
  useDecember18();
  resetApi();
});
afterEach(() => jest.useRealTimers());

describe('Ingresos recurrentes: entrar', () => {
  it('CA-RF44-F10 ve el título, "Volver" y qué son', async () => {
    await loaded();

    expect(screen.getByText('Ingresos recurrentes')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(screen.getByText(/Qué son/)).toBeOnTheScreen();
    expect(
      screen.getByText(/Se agregan automáticamente cada mes hasta que los desactives\./),
    ).toBeOnTheScreen();
  });

  it('CA-RF44-F10 "Volver" regresa a la pantalla anterior', async () => {
    await loaded();

    await press('Volver');

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF44-F11 al abrir pide la lista una sola vez y no crea, cambia, elimina ni genera nada', async () => {
    await loaded();
    await act(async () => {});

    expect(api.list).toHaveBeenCalledTimes(1);
    writes().forEach((write) => expect(write).not.toHaveBeenCalled());
    expect(api.generate).not.toHaveBeenCalled();
  });
});

describe('Ingresos recurrentes: estados', () => {
  it('CA-RF44-F12 mientras carga ve el título y el indicador, sin filas, vacío ni "+ Agregar"', async () => {
    api.list.mockReturnValue(new Promise(() => {}));
    await render(<RecurringIncomes />);

    expect(screen.getByText('Ingresos recurrentes')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tus ingresos recurrentes')).toBeOnTheScreen();
    expect(screen.queryByText(/\$/)).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(ADD_LABEL)).toBeNull();
    expect(screen.queryByText(/Todavía no tienes ingresos recurrentes/)).toBeNull();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 400', new ApiError(400, 'x'), LOAD_FAILED],
    ['un 500', new ApiError(500, 'Internal server error'), LOAD_FAILED],
  ])(
    'CA-RF44-F13 ante %s ve el aviso con "Reintentar", sin filas ni "+ Agregar"',
    async (_c, failure, message) => {
      api.list.mockRejectedValueOnce(failure);
      await render(<RecurringIncomes />);

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByText(failure.message)).toBeNull();
      expect(screen.queryByText(ADD_LABEL)).toBeNull();
      expect(screen.queryByRole('switch')).toBeNull();

      await press('Reintentar');

      expect(await screen.findByRole('button', { name: ADD_LABEL })).toBeOnTheScreen();
      expect(api.list).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF44-F13 con un 401 no muestra un aviso propio', async () => {
    api.list.mockRejectedValue(new ApiError(401, 'Sesión inválida'));
    await render(<RecurringIncomes />);

    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Sesión inválida')).toBeNull();
  });

  it('CA-RF44-F14 sin ingresos recurrentes explica cómo empezar y ofrece agregar uno', async () => {
    api.list.mockResolvedValue([]);
    await render(<RecurringIncomes />);

    expect(
      await screen.findByText(
        'Todavía no tienes ingresos recurrentes. Agrega tu salario u otro ingreso que llegue cada mes.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ADD_LABEL })).toBeOnTheScreen();
  });
});

describe('Ingresos recurrentes: la lista', () => {
  it('CA-RF44-F15 una tarjeta por ingreso, en el orden del backend, con su interruptor', async () => {
    await loaded();

    const list = [
      'Salario',
      'Transferencia · día 30 de cada mes',
      '$ 3.500.000',
      'Arriendo de local',
      'Efectivo · día 5 de cada mes',
      '$ 800.000',
      'Clases particulares',
      'Tarjeta débito · día 18 de cada mes',
      '$ 250.000',
      ADD_LABEL,
    ];
    expect(inOrder(list)).toEqual(list);
    expect(screen.getAllByRole('switch')).toHaveLength(3);
    expect(isOn(listSwitch('Salario'))).toBe(true);
    expect(isOn(listSwitch('Arriendo de local'))).toBe(true);
    expect(isOn(listSwitch('Clases particulares'))).toBe(false);
  });

  it('CA-RF44-F16 los montos se redondean al peso al mostrarlos y la app no suma nada', async () => {
    api.list.mockResolvedValue([
      income({ amount: 3500000.6 }),
      { ...RENT, amount: 800000.4 },
      { ...CLASSES, amount: 250000 },
    ]);
    await loaded();

    expect(texts().filter((text) => text.startsWith('$'))).toEqual([
      '$ 3.500.001',
      '$ 800.000',
      '$ 250.000',
    ]);
  });

  it('CA-RF44-F17 un ingreso desactivado lo dice con palabras y los activos no', async () => {
    await loaded();

    expect(screen.getAllByText('Desactivado')).toHaveLength(1);
    const card = cardOf(/^Clases particulares, /);
    expect(within(card).getByText('Desactivado')).toBeOnTheScreen();
    expect(within(cardOf(/^Salario, /)).queryByText('Desactivado')).toBeNull();
  });

  it('CA-RF44-F18 cada tarjeta se anuncia como un botón con una frase completa', async () => {
    await loaded();

    expect(
      screen.getByRole('button', {
        name: 'Salario, Transferencia · día 30 de cada mes, $ 3.500.000',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Clases particulares, Tarjeta débito · día 18 de cada mes, $ 250.000, Desactivado',
      }),
    ).toBeOnTheScreen();
  });

  it('CA-RF44-F18 el interruptor se anuncia aparte, con el nombre del ingreso, y no está dentro de la tarjeta', async () => {
    await loaded();

    expect(listSwitch('Salario')).toBeOnTheScreen();
    expect(within(cardOf(/^Salario, /)).queryByRole('switch')).toBeNull();
  });
});

describe('Ingresos recurrentes: al volver a la lista', () => {
  it('CA-RF44-F19 vuelve a pedir la lista y, mientras llega, las filas siguen visibles sin indicador de carga', async () => {
    await loaded();
    const late = pending<RecurringIncome[]>();
    api.list.mockReturnValueOnce(late.promise);

    await returnOnFocus();

    expect(api.list).toHaveBeenCalledTimes(2);
    expect(cardOf(/^Salario, /)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Cargando tus ingresos recurrentes')).toBeNull();
    expect(indicators()).toBe(0);
    await act(async () => late.resolvePromise([RENT]));
    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
    expect(cardOf(/^Arriendo de local, /)).toBeOnTheScreen();
  });

  it('CA-RF44-F19 si la nueva consulta falla ve el aviso de carga con "Reintentar" y no las filas anteriores', async () => {
    await loaded();
    api.list.mockRejectedValueOnce(new ApiError(500, 'x'));

    await returnOnFocus();

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
  });

  it('CA-RF44-F19 una respuesta de una petición anterior que llega tarde no pisa a la más reciente', async () => {
    const first = pending<RecurringIncome[]>();
    const second = pending<RecurringIncome[]>();
    api.list.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await render(<RecurringIncomes />);
    await returnOnFocus();
    expect(api.list).toHaveBeenCalledTimes(2);

    await act(async () => second.resolvePromise([RENT]));
    await act(async () => first.resolvePromise([SALARY]));

    expect(cardOf(/^Arriendo de local, /)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Salario, / })).toBeNull();
  });
});
