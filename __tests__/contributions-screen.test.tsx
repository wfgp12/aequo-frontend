import Contributions from '@/app/contributions';
import type { ContributionSettings } from '@/lib/api/contributions';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK } from './helpers/cards';
import { NEVER_SAVED, SAVED_ZEROS, SETTINGS } from './helpers/contributions-data';
import { flip, isOn, texts } from './helpers/recurring';
import {
  activeSwitch,
  api,
  arl,
  base,
  health,
  pension,
  resetApi,
  SAVE,
  saveButton,
  showForm,
  write,
} from './helpers/contributions';
import { router } from './helpers/router-mock';
import { expectCap } from './helpers/amount';

// Pantalla "Seguridad social": entrar, estados y los campos (criteria/07-income-contributions.md, CA-RF45-F03 a
// F12).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/contributions', () => ({
  getContributionSettings: jest.fn(),
  putContributionSettings: jest.fn(),
  getContributionsSummary: jest.fn(),
}));

const LOAD_FAILED = 'No pudimos cargar tu configuración. Inténtalo de nuevo en unos minutos.';

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 18, 12),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'performance'],
  });
  resetApi();
});
afterEach(() => jest.useRealTimers());

const show = () => showForm(<Contributions />);
const withSettings = (settings: ContributionSettings) => api.settings.mockResolvedValue(settings);

describe('Seguridad social: entrar', () => {
  it('CA-RF45-F03 ve el título, "Volver" y qué es', async () => {
    await show();

    expect(screen.getByText('Seguridad social')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    expect(
      screen.getByText('Configura tus descuentos de ley para ver tu ingreso neto.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/ingreso disponible real/)).toBeNull();
  });

  it('CA-RF45-F03 "Volver" regresa a la pantalla anterior', async () => {
    await show();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('CA-RF45-F04 al abrir pide la configuración una sola vez (y el resumen del mes) y no guarda nada', async () => {
    await show();
    await act(async () => {});

    expect(api.settings).toHaveBeenCalledTimes(1);
    expect(api.summary).toHaveBeenCalledWith('2026-12');
    expect(api.put).not.toHaveBeenCalled();
  });
});

describe('Seguridad social: estados', () => {
  it('CA-RF45-F05 mientras carga ve el título y el indicador, sin campos ni "Guardar configuración"', async () => {
    api.settings.mockReturnValue(new Promise(() => {}));
    await render(<Contributions />);

    expect(screen.getByText('Seguridad social')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cargando tu configuración')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: SAVE })).toBeNull();
    expect(screen.queryByLabelText('% Salud')).toBeNull();
    expect(screen.queryByLabelText('Base de cotización mensual')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 400', new ApiError(400, 'month inválido'), LOAD_FAILED],
    ['un 500', new ApiError(500, 'Internal server error'), LOAD_FAILED],
  ])(
    'CA-RF45-F06 ante %s ve el aviso con "Reintentar", sin campos ni "Guardar configuración"',
    async (_c, failure, message) => {
      api.settings.mockRejectedValueOnce(failure);
      await render(<Contributions />);

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByText(failure.message)).toBeNull();
      expect(screen.queryByRole('button', { name: SAVE })).toBeNull();
      expect(screen.queryByLabelText('% Salud')).toBeNull();

      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

      expect(await screen.findByRole('button', { name: SAVE })).toBeOnTheScreen();
      expect(api.settings).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF45-F06 con un 401 no muestra un aviso propio', async () => {
    api.settings.mockRejectedValue(new ApiError(401, 'Sesión inválida'));
    await render(<Contributions />);

    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Sesión inválida')).toBeNull();
  });

  it('CA-RF45-F07 si nunca se configuró, el interruptor sale apagado y los campos vacíos, con su ayuda', async () => {
    withSettings(NEVER_SAVED);
    await show();

    expect(isOn(activeSwitch())).toBe(false);
    for (const field of [health(), pension(), arl(), base()]) {
      expect(field).toHaveDisplayValue('');
    }
    expect(screen.getAllByPlaceholderText('0')).toHaveLength(2);
    expect(screen.getByPlaceholderText('Ej: 0,522')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('$ 0,00')).toBeOnTheScreen();
    expect(saveButton()).toBeOnTheScreen();
  });

  it('CA-RF45-F08 con la configuración guardada, los campos traen sus valores y el interruptor su estado', async () => {
    await show();

    expect(isOn(activeSwitch())).toBe(true);
    expect(health()).toHaveDisplayValue('4');
    expect(pension()).toHaveDisplayValue('4');
    expect(arl()).toHaveDisplayValue('0,522');
    expect(base()).toHaveDisplayValue('$ 3.000.000,00');
  });

  it('CA-RF45-F08 los porcentajes se ven como llegan y el monto con sus centavos', async () => {
    withSettings({ ...SETTINGS, healthPercentage: 4.125, contributionBase: 3000000.6 });
    await show();

    expect(health()).toHaveDisplayValue('4,125');
    expect(base()).toHaveDisplayValue('$ 3.000.000,60');
  });

  it('CA-RF45-F08 una configuración ya guardada en ceros los muestra como valor, no como ayuda', async () => {
    withSettings(SAVED_ZEROS);
    await show();

    expect(isOn(activeSwitch())).toBe(false);
    expect(health()).toHaveDisplayValue('0');
    expect(pension()).toHaveDisplayValue('0');
    expect(arl()).toHaveDisplayValue('0');
    expect(base()).toHaveDisplayValue('$ 0,00');
  });
});

describe('Seguridad social: las notas', () => {
  it('CA-RF45-F09 "Cómo se aplica" dice que los descuentos salen del ingreso propio y que ahorro y recomendaciones aún no los usan', async () => {
    await show();

    expect(screen.getByText(/Cómo se aplica/)).toBeOnTheScreen();
    expect(
      screen.getByText(
        /Estos porcentajes se descuentan de tu ingreso propio de cada mes\. Por ahora, tu ahorro y tus recomendaciones se siguen calculando con tu ingreso sin descuentos\./,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/cuánto tienes disponible/)).toBeNull();
  });

  it('CA-RF45-F09 junto a "Guardar configuración" avisa que se aplica también a los meses que ya pasaron', async () => {
    await show();

    expect(
      screen.getByText('Al guardar, esto se aplica también a los meses que ya pasaron.'),
    ).toBeOnTheScreen();
  });

  it('CA-RF45-F09 la advertencia de ahorro y recomendaciones se dice en un solo lugar', async () => {
    await show();

    expect(texts().filter((text) => /ahorro/i.test(text))).toHaveLength(1);
  });
});

describe('Seguridad social: los campos', () => {
  it('CA-RF45-F10 el interruptor se anuncia con su nombre y estado y cambia al tocarlo', async () => {
    await show();
    expect(isOn(activeSwitch())).toBe(true);

    await flip(activeSwitch);

    expect(isOn(activeSwitch())).toBe(false);
    await flip(activeSwitch);
    expect(isOn(activeSwitch())).toBe(true);
  });

  it.each([
    ['activado', true],
    ['apagado', false],
  ])('CA-RF45-F10 los campos se pueden escribir con el interruptor %s', async (_state, on) => {
    withSettings({ ...SETTINGS, active: on });
    await show();

    await write(health, '5');
    await write(base, '4000000');

    expect(health()).toHaveDisplayValue('5');
    expect(base()).toHaveDisplayValue('$ 4.000.000,00');
  });

  it.each([
    ['0,522', '0,522'],
    ['0.522', '0,522'],
    ['abc0,522', '0,522'],
    ['0,5229', '0,522'],
  ])('CA-RF45-F11 escribir "%s" en "% ARL" deja "%s"', async (typed, shown) => {
    await show();

    await write(arl, typed);

    expect(arl()).toHaveDisplayValue(shown);
  });

  it.each([[','], ['5,']])(
    'CA-RF45-F11 con "%s" el campo muestra lo escrito (un valor incompleto)',
    async (typed) => {
      await show();

      await write(health, typed);

      expect(health()).toHaveDisplayValue(typed);
    },
  );

  it.each([[','], ['5,'], ['5.']])(
    'CA-RF45-F11 con "%s" al guardar ve que escriba un porcentaje válido y no se llama al backend',
    async (typed) => {
      await show();
      await write(health, typed);

      await fireEvent.press(saveButton());

      expect(
        await screen.findByText('Escribe un porcentaje válido, por ejemplo 0,522.'),
      ).toBeOnTheScreen();
      expect(api.put).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['5,5', 5.5],
    ['5.5', 5.5],
  ])('CA-RF45-F11 con "%s" no hay aviso y se envía %s', async (typed, sent) => {
    await show();
    await write(health, typed);

    await fireEvent.press(saveButton());

    await act(async () => {});
    expect(screen.queryByText(/Escribe un porcentaje válido/)).toBeNull();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][0].healthPercentage).toBe(sent);
  });

  it('CA-RF45-F11 cada campo de porcentaje se anuncia con su nombre', async () => {
    await show();

    for (const name of ['% Salud', '% Pensión', '% ARL']) {
      expect(screen.getByLabelText(name)).toBeOnTheScreen();
    }
  });

  it.each([['3000000'], ['3.000.000,00'], ['abc300000000']])(
    'CA-RF45-F12 escribir "%s" en la base deja "$ 3.000.000,00"',
    async (typed) => {
      await show();

      await write(base, typed);

      expect(base()).toHaveDisplayValue('$ 3.000.000,00');
    },
  );

  it('CA-RF45-F12 la base tiene tope de 999.999.999.999', async () => {
    await show();

    await expectCap(base);
  });
});
