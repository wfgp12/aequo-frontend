import Contributions from '@/app/contributions';
import { NetworkError } from '@/lib/api/client';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { NETWORK_EN, SPANISH_MARKS, useSeptemberClock } from './helpers/english';
import { SETTINGS, SUMMARY_OFF, SUMMARY_SHORT } from './helpers/contributions-data';
import { api, arl, base, health, resetApi, write } from './helpers/contributions';
import { texts } from './helpers/recurring';
import { expectAmount } from './helpers/amount';
import { expectInWindow } from './helpers/feedback';

// "Seguridad social" en inglés (criteria/07-income-contributions.md, CA-RF45-F26).
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/contributions', () => ({
  getContributionSettings: jest.fn(),
  putContributionSettings: jest.fn(),
  getContributionsSummary: jest.fn(),
}));

const SPANISH_EXACT = [
  'Volver',
  'Reintentar',
  'Seguridad social',
  'Guardar configuración',
  'Descontar automáticamente',
  'Base de cotización mensual',
  'Mes anterior',
  'Mes siguiente',
  'Ingreso propio',
  'Ingreso neto',
  'Total descontado',
  'Salud',
  'Pensión',
];

/** Ningún texto con letras o signos del español, ni ningún texto, botón o etiqueta que sea justo uno de la lista. */
function noSpanish() {
  expect(texts().filter((text) => SPANISH_MARKS.test(text))).toEqual([]);
  expect(texts().filter((text) => SPANISH_EXACT.includes(text.trim()))).toEqual([]);
  SPANISH_EXACT.forEach((name) => {
    expect(screen.queryAllByRole('button', { name })).toHaveLength(0);
    expect(screen.queryAllByLabelText(name)).toHaveLength(0);
  });
}
const SAVE = 'Save settings';

beforeEach(() => {
  useSeptemberClock();
  resetApi();
});
afterEach(() => jest.useRealTimers());

const show = async () => {
  await render(<Contributions />);
  await screen.findByRole('button', { name: SAVE });
};

describe('Seguridad social en inglés', () => {
  it('CA-RF45-F26 el estado de carga y el título', async () => {
    api.settings.mockReturnValue(new Promise(() => {}));
    await render(<Contributions />);

    expect(screen.getByText('Social security')).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your settings')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF45-F26 el formulario con sus campos, notas y botón, y el porcentaje con punto decimal', async () => {
    await show();

    expect(screen.getByRole('switch', { name: 'Deduct automatically' })).toBeOnTheScreen();
    expect(screen.getByLabelText('% Health')).toBeOnTheScreen();
    expect(screen.getByLabelText('% Pension')).toBeOnTheScreen();
    expect(screen.getByLabelText('% Occupational risk (ARL)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly contribution base')).toBeOnTheScreen();
    expect(screen.getByText(/How it applies/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(arl()).toHaveDisplayValue('0.522');
    expectAmount(base(), '$ 3.000.000,00');
    noSpanish();
  });

  it('CA-RF45-F26 en inglés el campo acepta coma o punto y muestra punto', async () => {
    await show();

    await write(arl, '0,522');

    expect(arl()).toHaveDisplayValue('0.522');
  });

  it('CA-RF45-F26 el selector de mes se anuncia en inglés', async () => {
    await show();

    expect(screen.getByLabelText('Previous month')).toBeOnTheScreen();
    expect(screen.getByLabelText('Next month')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF45-F26 el resumen con sus filas', async () => {
    await show();

    for (const label of ['Own income', 'Net income', 'Total deducted']) {
      expect(await screen.findByText(label)).toBeOnTheScreen();
    }
    expect(screen.getByText('September 2026')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF45-F26 los avisos del resumen: descuentos desactivados e ingresos que no alcanzan', async () => {
    api.summary.mockResolvedValue(SUMMARY_OFF);
    await show();
    await screen.findByText('Own income');
    noSpanish();

    api.summary.mockResolvedValue(SUMMARY_SHORT);
    await fireEvent.press(screen.getByLabelText('Next month'));
    await waitFor(() => expect(api.summary).toHaveBeenCalledTimes(2));
    await screen.findAllByText('Own income');
    noSpanish();
  });

  it('CA-RF45-F26 el fallo del resumen', async () => {
    api.summary.mockRejectedValueOnce(new NetworkError());
    await show();

    expect(await screen.findByText(NETWORK_EN)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF45-F26 el aviso de validación', async () => {
    await show();
    await write(health, '150');

    await fireEvent.press(screen.getByRole('button', { name: SAVE }));

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
    noSpanish();
  });

  it('CA-RF45-F26 el aviso de guardado, retroactivo y sin cambios', async () => {
    api.put.mockResolvedValue({ ...SETTINGS, healthPercentage: 4.5 });
    await show();
    await write(health, '4.5');

    await fireEvent.press(screen.getByRole('button', { name: SAVE }));

    expect(
      await screen.findByText(
        'Settings saved. They also apply to months that have already passed.',
      ),
    ).toBeOnTheScreen();
    noSpanish();

    await fireEvent.press(screen.getByRole('button', { name: SAVE }));
    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF45-F26 el error al guardar y el de cargar la configuración', async () => {
    api.put.mockRejectedValueOnce(new NetworkError());
    await show();
    await write(health, '5');

    await fireEvent.press(screen.getByRole('button', { name: SAVE }));

    await expectInWindow(NETWORK_EN);
    noSpanish();
  });

  it('CA-RF45-F26 si falla la configuración ve el aviso en inglés', async () => {
    api.settings.mockRejectedValueOnce(new NetworkError());
    await render(<Contributions />);

    expect(await screen.findByText(NETWORK_EN)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    noSpanish();
  });
});

describe('Social security: empty percentage', () => {
  it('CA-RF45-F32 el aviso de porcentaje vacío sale en inglés y no se guarda', async () => {
    await render(<Contributions />);
    await screen.findByRole('button', { name: 'Save settings' });
    await write(health, '');

    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));

    expect(
      await screen.findByText('Enter a percentage in every field. If one does not apply, enter 0.'),
    ).toBeOnTheScreen();
    expect(api.put).not.toHaveBeenCalled();
  });
});
