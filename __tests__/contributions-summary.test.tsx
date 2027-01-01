import Contributions from '@/app/contributions';
import type { ContributionsSummary } from '@/lib/api/contributions';
import { ApiError, NetworkError } from '@/lib/api/client';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { NETWORK, pending } from './helpers/cards';
import { SUMMARY, SUMMARY_OFF, SUMMARY_SHORT } from './helpers/contributions-data';
import { api, resetApi, SAVE, saveButton, showForm } from './helpers/contributions';

// Resumen del mes en "Seguridad social" (criteria/07-income-contributions.md, CA-RF45-F21 a F25).
jest.mock('expo-router', () => require('./helpers/budget-router').budgetRouterMock());
jest.mock('@/lib/api/contributions', () => ({
  getContributionSettings: jest.fn(),
  putContributionSettings: jest.fn(),
  getContributionsSummary: jest.fn(),
}));

const SUMMARY_FAILED = 'No pudimos cargar tu resumen. Inténtalo de nuevo en unos minutos.';
const SHORT =
  'Este mes tus ingresos no alcanzan para todos los aportes: solo se descuenta lo que ingresó.';

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 18, 12),
    doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'clearImmediate', 'performance'],
  });
  resetApi();
});
afterEach(() => jest.useRealTimers());

const show = () => showForm(<Contributions />);
const summaryAt = (month: string, changes: Partial<ContributionsSummary> = {}) => ({
  ...SUMMARY,
  period: month,
  ...changes,
});

const LABELS = ['Ingreso propio', 'Salud', 'Pensión', 'ARL', 'Total descontado', 'Ingreso neto'];

/**
 * Cada etiqueta está junto a su cifra: la fila más chica que tiene la etiqueta y la cifra no tiene ninguna otra
 * etiqueta (así dos filas no se pueden intercambiar, aunque repitan cifras).
 */
function expectRow(label: string, figure: string) {
  let row = screen.getByText(label).parent;
  while (row && within(row).queryAllByText(figure).length === 0) row = row.parent;
  expect(row).not.toBeNull();
  const inRow = within(row!);
  LABELS.filter((other) => other !== label).forEach((other) =>
    expect(inRow.queryByText(other)).toBeNull(),
  );
}

describe('Resumen del mes: el selector', () => {
  it('CA-RF45-F21 abre en diciembre 2026 y pide ese mes', async () => {
    await show();
    await act(async () => {});

    expect(screen.getByText('diciembre 2026')).toBeOnTheScreen();
    expect(api.summary).toHaveBeenCalledWith('2026-12');
  });

  it.each([
    ['Mes anterior', 'noviembre 2026', '2026-11'],
    ['Mes siguiente', 'enero 2027', '2027-01'],
  ])('CA-RF45-F21 al tocar "%s" ve "%s" y se pide %s', async (button, label, month) => {
    await show();

    await fireEvent.press(screen.getByLabelText(button));

    expect(await screen.findByText(label)).toBeOnTheScreen();
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith(month));
  });

  it('CA-RF45-F21 mientras carga otro mes no se ven las cifras del mes anterior', async () => {
    await show();
    await screen.findByText('$ 3.244.340');
    const later = pending<ContributionsSummary>();
    api.summary.mockReturnValueOnce(later.promise);

    await fireEvent.press(screen.getByLabelText('Mes anterior'));

    expect(screen.getByLabelText('Cargando tu resumen')).toBeOnTheScreen();
    expect(screen.queryByText('$ 3.244.340')).toBeNull();
    await act(async () => later.resolvePromise(summaryAt('2026-11', { netOwnIncome: 1234 })));
    expect(await screen.findByText('$ 1.234')).toBeOnTheScreen();
  });

  it('CA-RF45-F21 una respuesta tardía de un mes anterior no pisa a la más reciente', async () => {
    await show();
    await act(async () => {});
    const slow = pending<ContributionsSummary>();
    api.summary
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(summaryAt('2026-10', { netOwnIncome: 2222 }));

    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    await fireEvent.press(screen.getByLabelText('Mes anterior'));
    await screen.findByText('$ 2.222');
    await act(async () => slow.resolvePromise(summaryAt('2026-11', { netOwnIncome: 1111 })));

    expect(screen.getByText('octubre 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 2.222')).toBeOnTheScreen();
    expect(screen.queryByText('$ 1.111')).toBeNull();
  });

  it('CA-RF45-F21 el selector no tiene tope hacia el futuro: un mes lejano llega con ceros', async () => {
    api.summary.mockResolvedValue({
      ...SUMMARY_OFF,
      ownIncome: 0,
      netOwnIncome: 0,
    });
    await show();

    for (let step = 0; step < 14; step += 1) {
      await fireEvent.press(screen.getByLabelText('Mes siguiente'));
    }

    expect(await screen.findByText('febrero 2028')).toBeOnTheScreen();
    expect(screen.getByLabelText('Mes siguiente')).toBeEnabled();
    await waitFor(() => expect(api.summary).toHaveBeenCalledWith('2028-02'));
  });
});

describe('Resumen del mes: las cifras', () => {
  it('CA-RF45-F22 cada fila muestra su cifra, y "Total descontado" es lo descontado, no la suma de los aportes', async () => {
    // total (la suma de los tres aportes) y deducted son distintos, y ninguna cifra se repite
    api.summary.mockResolvedValue({
      ...SUMMARY,
      ownIncome: 3500000,
      health: 140000,
      pension: 120000,
      arl: 15660,
      total: 275660,
      deducted: 250000,
      netOwnIncome: 3250000,
    });
    await show();
    await screen.findByText('$ 3.250.000');

    expectRow('Ingreso propio', '$ 3.500.000');
    expectRow('Salud', '$ 140.000');
    expectRow('Pensión', '$ 120.000');
    expectRow('ARL', '$ 15.660');
    expectRow('Total descontado', '$ 250.000');
    expectRow('Ingreso neto', '$ 3.250.000');
    // La suma de los aportes no es una fila aparte
    expect(screen.queryByText('$ 275.660')).toBeNull();
  });

  it('CA-RF45-F22 con cifras repetidas (salud y pensión iguales) cada cifra sigue en su fila', async () => {
    await show();
    await screen.findByText('$ 3.244.340');

    expectRow('Ingreso propio', '$ 3.500.000');
    expectRow('Salud', '$ 120.000');
    expectRow('Pensión', '$ 120.000');
    expectRow('ARL', '$ 15.660');
    expectRow('Total descontado', '$ 255.660');
    expectRow('Ingreso neto', '$ 3.244.340');
  });

  it('CA-RF45-F22 no suma ni resta: muestra el neto que llega y redondea al peso al mostrar', async () => {
    api.summary.mockResolvedValue({ ...SUMMARY, netOwnIncome: 999, arl: 15660.4 });
    await show();

    expect(await screen.findByText('$ 999')).toBeOnTheScreen();
    expect(screen.getByText('$ 15.660')).toBeOnTheScreen();
  });

  it('CA-RF45-F22 con los descuentos activos no aparece el aviso de desactivados ni el de ingresos cortos', async () => {
    await show();
    await screen.findByText('$ 3.244.340');

    expect(screen.queryByText('Los descuentos están desactivados.')).toBeNull();
    expect(screen.queryByText(SHORT)).toBeNull();
  });
});

describe('Resumen del mes: casos especiales', () => {
  it('CA-RF45-F23 con los descuentos desactivados lo dice y deja las cifras tal como llegan', async () => {
    api.summary.mockResolvedValue(SUMMARY_OFF);
    await show();

    expect(await screen.findByText('Los descuentos están desactivados.')).toBeOnTheScreen();
    expectRow('Ingreso propio', '$ 3.500.000');
    expectRow('Ingreso neto', '$ 3.500.000');
    expectRow('Total descontado', '$ 0');
  });

  it('CA-RF45-F24 si los ingresos no alcanzan avisa y deja "Total descontado" y "Ingreso neto" como llegan', async () => {
    api.summary.mockResolvedValue(SUMMARY_SHORT);
    await show();

    expect(await screen.findByText(SHORT)).toBeOnTheScreen();
    expectRow('Ingreso propio', '$ 100.000');
    expectRow('Salud', '$ 120.000');
    expectRow('Pensión', '$ 120.000');
    expectRow('ARL', '$ 15.660');
    expectRow('Total descontado', '$ 100.000');
    expectRow('Ingreso neto', '$ 0');
  });

  it.each([
    ['iguales', 255660, 255660, false],
    ['deducido mayor', 255660, 255661, false],
    ['deducido menor por un peso', 255660, 255659, true],
    ['deducido menor por centavos', 255660.5, 255660.4, true],
  ])(
    'CA-RF45-F24 con total y descontado %s la frase aparece solo si descontado < total',
    async (_case, total, deducted, appears) => {
      api.summary.mockResolvedValue({ ...SUMMARY, total, deducted });
      await show();
      await act(async () => {});
      await screen.findByText('Ingreso neto');

      if (appears) expect(await screen.findByText(SHORT)).toBeOnTheScreen();
      else expect(screen.queryByText(SHORT)).toBeNull();
    },
  );
});

describe('Resumen del mes: cargando y fallos', () => {
  it('CA-RF45-F25 mientras el resumen no responde ve el formulario completo y "Cargando tu resumen"', async () => {
    api.summary.mockReturnValue(new Promise(() => {}));
    await show();

    expect(screen.getByLabelText('Cargando tu resumen')).toBeOnTheScreen();
    expect(saveButton()).toBeOnTheScreen();
    expect(screen.getByLabelText('% Salud')).toBeOnTheScreen();
  });

  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    ['un 500', new ApiError(500, 'Internal server error'), SUMMARY_FAILED],
    ['un 400', new ApiError(400, 'month must match'), SUMMARY_FAILED],
  ])(
    'CA-RF45-F25 ante %s ve el aviso con "Reintentar" y "Reintentar" pide solo el resumen',
    async (_case, failure, message) => {
      api.summary.mockRejectedValueOnce(failure);
      await show();

      expect(await screen.findByText(message)).toBeOnTheScreen();
      expect(screen.queryByText(failure.message)).toBeNull();
      expect(saveButton()).toBeOnTheScreen();
      const settingsCalls = api.settings.mock.calls.length;

      await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

      expect(await screen.findByText('$ 3.244.340')).toBeOnTheScreen();
      expect(api.settings).toHaveBeenCalledTimes(settingsCalls);
      expect(api.summary).toHaveBeenCalledTimes(2);
    },
  );

  it('CA-RF45-F25 si falla la configuración y el resumen responde, ve el aviso y no el formulario', async () => {
    api.settings.mockRejectedValueOnce(new NetworkError());
    await render(<Contributions />);

    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK);
    expect(screen.queryByRole('button', { name: SAVE })).toBeNull();
    expect(screen.queryByLabelText('% Salud')).toBeNull();
  });
});
