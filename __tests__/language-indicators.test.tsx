import { IndicatorsPanel } from '@/components/reports/indicators-panel';
import { NetworkError } from '@/lib/api/client';
import { getIndicators, type Indicators } from '@/lib/api/indicators';
import { act, render, screen } from '@testing-library/react-native';
import { NETWORK_EN, SPANISH_MARKS } from './helpers/english';
import { pending, textsInOrder } from './helpers/cards';
import { withCode } from './helpers/errors';
import {
  EMPTY_MONTH,
  WITHOUT_CONTRIBUTIONS,
  WITH_CONTRIBUTIONS,
} from './helpers/indicators-data';

// "Indicadores del mes" en inglés (criteria/07-indicators.md, CA-RF43-F22). El dispositivo está en inglés y el
// backend se simula en el borde del adaptador.
jest.mock('expo-localization', () => require('./helpers/english').ENGLISH);
jest.mock('@/lib/api/indicators', () => ({ getIndicators: jest.fn() }));

const getMock = jest.mocked(getIndicators);

const SPANISH_EXACT = [
  'Indicadores del mes',
  'Ingreso propio',
  'Aportes descontados',
  'Ingreso neto',
  'Lo que salió',
  'Te quedó este mes',
  'Gastado de tu ingreso',
  'Ahorrado de tu ingreso',
  'Dinero recibido',
  'Reintentar',
  'Cargando tus indicadores',
];

/** Ningún texto con letras o signos del español, ni ningún texto, botón o etiqueta que sea justo uno de la lista. */
function noSpanish() {
  expect(textsInOrder().filter((text) => SPANISH_MARKS.test(text))).toEqual([]);
  expect(textsInOrder().filter((text) => SPANISH_EXACT.includes(text.trim()))).toEqual([]);
  SPANISH_EXACT.forEach((name) => {
    expect(screen.queryAllByRole('button', { name })).toHaveLength(0);
    expect(screen.queryAllByLabelText(name)).toHaveLength(0);
  });
}

beforeEach(() => {
  getMock.mockReset();
  getMock.mockResolvedValue(WITHOUT_CONTRIBUTIONS);
});

async function showWith(data: Indicators) {
  getMock.mockResolvedValue(data);
  await render(<IndicatorsPanel month="2026-12" />);
  await act(async () => {});
}

const row = (label: string, value: string) =>
  expect(screen.getByLabelText(`${label}, ${value}`)).toBeOnTheScreen();

describe('Indicadores del mes en inglés', () => {
  it('CA-RF43-F22 el título, las filas, las notas y el formato del porcentaje, con aportes y dinero recibido', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    expect(screen.getByText("This month's indicators")).toBeOnTheScreen();
    row('Own income', '$ 3.500.000');
    row('Contributions deducted', '$ 255.660');
    row('Net income', '$ 3.244.340');
    row('Money out', '$ 2.000.000');
    row('Left this month', '$ 1.244.340');
    row('Spent of your income', '62%');
    row('Saved of your income', '38%');
    row('Money received', '$ 1.000.000');
    expect(
      screen.getByText(
        "Your social security contributions are deducted from your own income. Percentages are based on your net income. They are already counted: you don't need to record them as an expense.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Here your savings are calculated with your net income. In "Savings goal" they are calculated with your income before contributions.',
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Loans and advances. It does not count as your own income.'),
    ).toBeOnTheScreen();
    expect(
      screen.getByText("Includes what you paid on cards and toward your debts."),
    ).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 sin aportes, con gastar de más y sin base, las frases salen en inglés', async () => {
    await showWith({
      ...WITHOUT_CONTRIBUTIONS,
      expenses: 4000000,
      savings: -1000000,
      committedPercentage: 133.333,
      savedPercentage: -33.333,
    });

    row('Spent of your income', '133%');
    row('Saved of your income', '-33%');
    expect(screen.getByText('This month you spent more than you earned.')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 sin base dice que no se pueden calcular los porcentajes', async () => {
    await showWith({ ...EMPTY_MONTH, expenses: 500000, savings: -500000 });

    expect(
      screen.getByText("With no income this month, we can't calculate the percentages."),
    ).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 el estado de carga y el título', async () => {
    getMock.mockReturnValue(pending<Indicators>().promise);

    await render(<IndicatorsPanel month="2026-12" />);

    expect(screen.getByText("This month's indicators")).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading your indicators')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 el mes vacío usa el texto de las otras tarjetas en inglés', async () => {
    await showWith(EMPTY_MONTH);

    expect(screen.getByText('No transactions in this period.')).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 el aviso de fallo y "Try again" salen en inglés', async () => {
    getMock.mockRejectedValue(withCode(500, 'INTERNAL_ERROR', 'Error interno del servidor'));

    await render(<IndicatorsPanel month="2026-12" />);

    expect(
      await screen.findByText("We couldn't load your indicators. Try again in a few minutes."),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
    noSpanish();
  });

  it('CA-RF43-F22 sin conexión el aviso sale en inglés', async () => {
    getMock.mockRejectedValue(new NetworkError());

    await render(<IndicatorsPanel month="2026-12" />);

    expect(await screen.findByText(NETWORK_EN)).toBeOnTheScreen();
    noSpanish();
  });
});
