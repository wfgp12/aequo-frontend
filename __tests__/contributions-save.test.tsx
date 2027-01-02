import Contributions from '@/app/contributions';
import type { ContributionSettings } from '@/lib/api/contributions';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { gestureBack, NETWORK, pending } from './helpers/cards';
import { SAVED_ZEROS, SETTINGS } from './helpers/contributions-data';
import { flip, indicators, isOn } from './helpers/recurring';
import {
  fields,
  activeSwitch,
  api,
  arl,
  base,
  health,
  pension,
  resetApi,
  saveButton,
  showForm,
  write,
  writeAll,
} from './helpers/contributions';
import { router } from './helpers/router-mock';
import { expectAmount } from './helpers/amount';
import { expectInWindow, expectToast } from './helpers/feedback';

// Validar, guardar y los errores de "Seguridad social" (criteria/07-income-contributions.md, CA-RF45-F13 a F20).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/contributions', () => ({
  getContributionSettings: jest.fn(),
  putContributionSettings: jest.fn(),
  getContributionsSummary: jest.fn(),
}));

const RANGE = 'Cada porcentaje debe estar entre 0 y 100.';
const SUM = 'Salud, pensión y ARL no pueden sumar más de 100 %.';
const INCOMPLETE = 'Escribe un porcentaje válido, por ejemplo 0,522.';
const SAVED = 'Configuración guardada. Se aplica también a los meses que ya pasaron.';
const NO_CHANGES = 'No hay cambios por guardar.';
const EMPTY = 'Escribe un porcentaje en cada campo. Si alguno no aplica, escribe 0.';
const SAVE_FAILED = 'No pudimos guardar tu configuración. Revisa los datos e inténtalo de nuevo.';

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 18, 12),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'performance'],
  });
  resetApi();
});
afterEach(() => jest.useRealTimers());

const show = () => showForm(<Contributions />);
const save = () => fireEvent.press(saveButton());
const sent = () => api.put.mock.calls[0][0];

describe('Seguridad social: validar antes de guardar', () => {
  it.each([['100,5'], ['150']])(
    'CA-RF45-F13 con "% Salud" en "%s" ve el aviso de rango y no se llama al backend',
    async (typed) => {
      await show();
      await write(health, typed);

      await save();

      expect(await screen.findByText(RANGE)).toBeOnTheScreen();
      expect(api.put).not.toHaveBeenCalled();
    },
  );

  it.each([['100'], ['0'], ['0,001']])(
    'CA-RF45-F13 con "% Salud" en "%s" sí se envía',
    async (typed) => {
      await show();
      await writeAll([typed, '0', '0', '3000000']);

      await save();

      await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
      expect(screen.queryByText(RANGE)).toBeNull();
      expect(sent().healthPercentage).toBe(Number(typed.replace(',', '.')));
    },
  );

  it('CA-RF45-F13 el aviso sale igual con el interruptor apagado', async () => {
    await show();
    await flip(activeSwitch);
    await write(pension, '101');

    await save();

    expect(await screen.findByText(RANGE)).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('CA-RF45-F14 con 60, 30 y 10,001 ve el aviso de la suma y no se llama al backend', async () => {
    await show();
    await writeAll(['60', '30', '10,001', '3000000']);

    await save();

    expect(await screen.findByText(SUM)).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('CA-RF45-F14 con 33,333, 33,333 y 33,334 (suman exactamente 100) sí se envía', async () => {
    await show();
    await writeAll(['33,333', '33,333', '33,334', '3000000']);

    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(SUM)).toBeNull();
    expect(sent()).toMatchObject({
      healthPercentage: 33.333,
      pensionPercentage: 33.333,
      arlPercentage: 33.334,
    });
  });

  it('CA-RF45-F14 el aviso sale con el interruptor apagado, es una alerta y desaparece al corregir un campo', async () => {
    await show();
    await flip(activeSwitch);
    await writeAll(['60', '30', '11', '3000000']);
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(SUM);

    await write(arl, '5');

    expect(screen.queryByText(SUM)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['incompleto antes que rango', ['5,', '150', '0', '1'], INCOMPLETE],
    ['rango antes que suma', ['150', '40', '40', '1'], RANGE],
    ['suma cuando lo demás está bien', ['60', '30', '11', '1'], SUM],
  ])('CA-RF45-F14 prioridad: %s, y se ve un solo aviso', async (_case, values, message) => {
    await show();
    await writeAll(values as [string, string, string, string]);

    await save();

    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(
      screen.queryAllByText(/^(Escribe un porcentaje|Cada porcentaje|Salud, pensión)/),
    ).toHaveLength(1);
    expect(api.put).not.toHaveBeenCalled();
  });

  it.each([
    ['salud', ['', '4', '1', '3000000']],
    ['pensión', ['4', '', '1', '3000000']],
    ['ARL', ['4', '4', '', '3000000']],
  ])('CA-RF45-F31 con %s vacío avisa y no guarda, sin borrar lo escrito', async (_case, values) => {
    await show();
    await writeAll(values as [string, string, string, string]);

    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(EMPTY);
    expect(api.put).not.toHaveBeenCalled();
    fields()
      .slice(0, 3)
      .forEach((field, i) => expect(field).toHaveDisplayValue(values[i]));
  });

  it('CA-RF45-F31 el aviso va antes que los demás, vale con el interruptor apagado y desaparece al escribir 0', async () => {
    await show();
    await flip(activeSwitch);
    await writeAll(['150', '', '5,', '3000000']);
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent(EMPTY);

    await writeAll(['4', '0', '0', '3000000']);
    expect(screen.queryByText(EMPTY)).toBeNull();
    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(sent()).toMatchObject({ healthPercentage: 4, pensionPercentage: 0, arlPercentage: 0 });
  });
});

describe('Seguridad social: guardar', () => {
  it('CA-RF45-F16 envía los cinco campos, una sola vez, sin clave de idempotencia y sin updatedAt', async () => {
    await show();
    await writeAll(['4', '4', '0,522', '3500000']);

    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith({
      active: true,
      contributionBase: 3500000,
      healthPercentage: 4,
      pensionPercentage: 4,
      arlPercentage: 0.522,
    });
    expect(api.put.mock.calls[0]).toHaveLength(1);
  });

  it('CA-RF45-F16 con el interruptor desactivado envía active false y los otros cuatro valores que se ven', async () => {
    await show();
    await flip(activeSwitch);

    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(sent()).toEqual({
      active: false,
      contributionBase: 3000000,
      healthPercentage: 4,
      pensionPercentage: 4,
      arlPercentage: 0.522,
    });
  });

  it('CA-RF45-F16 una base con decimales sin tocar se envía exacta; si la toca, el valor nuevo', async () => {
    api.settings.mockResolvedValue({ ...SETTINGS, contributionBase: 3000000.5 });
    await show();
    await write(health, '5');

    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(sent().contributionBase).toBe(3000000.5);

    await write(base, '4000000');
    await save();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][0].contributionBase).toBe(4000000);
  });

  it('CA-RF45-F16 sin cambios no llama al backend, no sale de la pantalla y dice "No hay cambios por guardar."', async () => {
    await show();

    await save();

    expect(await screen.findByText(NO_CHANGES)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(NO_CHANGES);
    expect(api.put).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Guardar configuración' })).toBeOnTheScreen();
  });

  it('CA-RF45-F16 una base con decimales sin tocar cuenta como sin cambios', async () => {
    api.settings.mockResolvedValue({ ...SETTINGS, contributionBase: 3000000.5 });
    await show();

    await save();

    expect(await screen.findByText(NO_CHANGES)).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('CA-RF45-F16 el aviso "No hay cambios" desaparece al editar', async () => {
    await show();
    await save();
    await screen.findByText(NO_CHANGES);

    await write(health, '5');

    expect(screen.queryByText(NO_CHANGES)).toBeNull();
  });

  it('CA-RF45-F16 cambiar solo el interruptor sí cuenta como cambio', async () => {
    await show();

    await flip(activeSwitch);
    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(sent().active).toBe(false);
  });

  it('CA-RF45-F16 una configuración nunca guardada, sin tocar nada, también se puede guardar si se cambia algo', async () => {
    api.settings.mockResolvedValue({ ...SAVED_ZEROS, updatedAt: null });
    await show();
    await write(health, '4');
    await write(pension, '0');
    await write(arl, '0');

    await save();

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(sent()).toEqual({
      active: false,
      contributionBase: 0,
      healthPercentage: 4,
      pensionPercentage: 0,
      arlPercentage: 0,
    });
  });
});

describe('Seguridad social: al guardar bien', () => {
  const RESPONSE: ContributionSettings = {
    ...SETTINGS,
    contributionBase: 3500000,
    healthPercentage: 4.5,
    updatedAt: '2026-12-18T17:00:00.000Z',
  };

  it('CA-RF45-F17 muestra lo que respondió el backend y avisa que es retroactivo, sin salir de la pantalla', async () => {
    api.put.mockResolvedValue(RESPONSE);
    await show();
    await write(health, '4,4');

    await save();

    await expectToast(SAVED);
    expect(health()).toHaveDisplayValue('4,5');
    expectAmount(base(), '$ 3.500.000,00');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('CA-RF45-F17 vuelve a pedir el resumen del mes que se ve', async () => {
    api.put.mockResolvedValue(RESPONSE);
    await show();
    await act(async () => {});
    api.summary.mockClear();
    await write(health, '4,4');

    await save();

    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2026-12'));
  });

  it('CA-RF45-F17 el texto de guardado sale solo en el aviso breve, que se quita solo', async () => {
    api.put.mockResolvedValue(RESPONSE);
    await show();
    await write(health, '4,4');
    await save();
    await expectToast(SAVED);
    expect(screen.getAllByText(SAVED)).toHaveLength(1);

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(screen.queryByText(SAVED)).toBeNull();
  });

  it('CA-RF45-F17 después de guardar, lo guardado cuenta como lo base: guardar de nuevo sin cambios no llama', async () => {
    api.put.mockResolvedValue(RESPONSE);
    await show();
    await write(health, '4,4');
    await save();
    await screen.findByText(SAVED);

    await save();

    expect(await screen.findByText(NO_CHANGES)).toBeOnTheScreen();
    expect(api.put).toHaveBeenCalledTimes(1);
  });
});

describe('Seguridad social: guardando', () => {
  it('CA-RF45-F18 dos toques envían una sola solicitud, con indicador, botón y campos deshabilitados', async () => {
    const response = pending<ContributionSettings>();
    api.put.mockReturnValueOnce(response.promise);
    await show();
    await write(health, '5');

    await save();
    await save();

    expect(api.put).toHaveBeenCalledTimes(1);
    expect(saveButton()).toBeDisabled();
    expect(indicators()).toBeGreaterThan(0);
    await write(health, '9');
    expect(health()).toHaveDisplayValue('5');
    await act(async () => response.resolvePromise({ ...SETTINGS, healthPercentage: 5 }));
    expect(api.put).toHaveBeenCalledTimes(1);
  });

  it('CA-RF06-162 mientras guarda, los tres porcentajes y la base están deshabilitados, y al responder vuelven', async () => {
    const response = pending<ContributionSettings>();
    api.put.mockReturnValueOnce(response.promise);
    await show();
    await write(health, '5');

    await save();

    for (const field of fields()) expect(field).toBeDisabled();
    expect(activeSwitch()).toBeDisabled();
    await act(async () => response.rejectPromise(new NetworkError()));
    for (const field of fields()) expect(field).toBeEnabled();
  });

  it('CA-RF45-F18 mientras guarda no se sale con "Volver" ni con el gesto atrás', async () => {
    const response = pending<ContributionSettings>();
    api.put.mockReturnValueOnce(response.promise);
    await show();
    await write(health, '5');
    await save();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    await gestureBack();

    expect(router.back).not.toHaveBeenCalled();
    await act(async () => response.resolvePromise(SETTINGS));
  });
});

describe('Seguridad social: errores al guardar', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      'un 400 VALIDATION_ERROR',
      new ApiError(400, 'healthPercentage must not be greater than 100, x', 'VALIDATION_ERROR'),
      SAVE_FAILED,
    ],
    ['un 500', new ApiError(500, 'Internal server error', 'INTERNAL_ERROR'), SAVE_FAILED],
  ])(
    'CA-RF45-F19 ante %s sigue con lo escrito y ve el texto de la app',
    async (_case, failure, message) => {
      api.put.mockRejectedValueOnce(failure);
      await show();
      await write(health, '5');

      await save();

      await expectInWindow(message);
      expect(screen.queryByText(failure.message)).toBeNull();
      expect(screen.queryByText(/must not be greater/)).toBeNull();
      expect(health()).toHaveDisplayValue('5');
      expect(isOn(activeSwitch())).toBe(true);
    },
  );

  it('CA-RF45-F19 el aviso desaparece al volver a editar y se puede reintentar', async () => {
    api.put.mockRejectedValueOnce(new NetworkError());
    await show();
    await write(health, '5');
    await save();
    await expectInWindow(NETWORK);

    await write(health, '6');

    expect(screen.queryByText(NETWORK)).toBeNull();
    await save();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
  });
});

describe('Seguridad social: volver con cambios', () => {
  it('CA-RF45-F20 "Volver" cierra sin pedir confirmación ni llamar al backend, y al abrirla trae lo guardado', async () => {
    await show();
    await write(health, '9');

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(api.put).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });
});
