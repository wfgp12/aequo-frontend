import { IndicatorsPanel } from '@/components/reports/indicators-panel';
import { ApiError, NetworkError } from '@/lib/api/client';
import { getIndicators, type Indicators } from '@/lib/api/indicators';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NETWORK, pending, textsInOrder } from './helpers/cards';
import { withCode } from './helpers/errors';
import {
  CONTRIBUTIONS_NOTE,
  EMPTY_MONTH,
  EMPTY_TEXT,
  FAILED,
  LOADING,
  MONEY_HELP,
  NO_BASE,
  OVERSPENT,
  RECEIVED_NOTE,
  SAVINGS_NOTE,
  TITLE,
  WITHOUT_CONTRIBUTIONS,
  WITH_CONTRIBUTIONS,
} from './helpers/indicators-data';

// Bloque "Indicadores del mes" (criteria/07-indicators.md, CA-RF43-F01, F06 a F21 y F23). El backend se simula en el
// borde del adaptador `getIndicators`; el bloque recibe el mes por la prop `month`.
jest.mock('@/lib/api/indicators', () => ({ getIndicators: jest.fn() }));

const getMock = jest.mocked(getIndicators);

beforeEach(() => {
  getMock.mockReset();
  getMock.mockResolvedValue(WITHOUT_CONTRIBUTIONS);
});

const show = (month = '2026-12') => render(<IndicatorsPanel month={month} />);

/** Muestra el bloque con esos datos y espera a que termine de cargar. */
async function showWith(data: Indicators) {
  getMock.mockResolvedValue(data);
  await show();
  await act(async () => {});
}

/** La fila se lee como una sola frase ("etiqueta, valor") y el valor se ve en la pantalla. */
function row(label: string, value: string) {
  expect(screen.getByLabelText(`${label}, ${value}`)).toBeOnTheScreen();
  expect(screen.getAllByText(value).length).toBeGreaterThan(0);
}
const noRow = (label: string) =>
  expect(screen.queryByLabelText(new RegExp(`^${label},`))).toBeNull();
const noText = (text: string) => expect(screen.queryByText(text)).toBeNull();
const seesText = (text: string) => expect(screen.getByText(text)).toBeOnTheScreen();

const positionOf = (label: string) => textsInOrder().findIndex((text) => text === label);
const expectInOrder = (labels: string[]) => {
  const positions = labels.map(positionOf);
  positions.forEach((position) => expect(position).toBeGreaterThanOrEqual(0));
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
};

describe('Indicadores del mes: pedir el mes y mientras carga', () => {
  it('CA-RF43-F01 muestra el título y pide una sola vez el mes que recibe', async () => {
    await showWith(WITHOUT_CONTRIBUTIONS);

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith('2026-12');
  });

  it('CA-RF43-F06 mientras el backend no responde ve el título y el indicador de carga, sin filas ni avisos', async () => {
    getMock.mockReturnValue(pending<Indicators>().promise);

    await show();

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    noText(EMPTY_TEXT);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Reintentar')).toBeNull();
  });
});

describe('Indicadores del mes: errores', () => {
  it.each([
    ['sin conexión', new NetworkError(), NETWORK],
    [
      'un 400 VALIDATION_ERROR',
      withCode(400, 'VALIDATION_ERROR', 'month must be valid, foo should not exist'),
      FAILED,
    ],
    ['un 500', withCode(500, 'INTERNAL_ERROR', 'Internal server error'), FAILED],
  ])(
    'CA-RF43-F07 con %s ve el aviso en lenguaje sencillo y "Reintentar", sin filas ni texto del servidor',
    async (_name, error, text) => {
      getMock.mockRejectedValue(error);

      await show();

      expect(await screen.findByText(text)).toBeOnTheScreen();
      expect(screen.getByRole('alert')).toHaveTextContent(text);
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
      expect(screen.getByText(TITLE)).toBeOnTheScreen();
      expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
      expect(
        screen.queryByText(/must be valid|should not exist|Internal server|VALIDATION_ERROR/),
      ).toBeNull();
    },
  );

  it('CA-RF43-F07 con un 401 el bloque no muestra aviso propio (la sesión ya se cerró)', async () => {
    getMock.mockRejectedValue(new ApiError(401, 'Sesión inválida'));

    await show();
    await act(async () => {});

    expect(screen.queryByRole('alert')).toBeNull();
    noText(FAILED);
    noText(NETWORK);
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
  });

  it('CA-RF43-F08 "Reintentar" vuelve a pedir el mes, muestra la carga y, si responde, las filas', async () => {
    getMock.mockRejectedValueOnce(new NetworkError());
    const second = pending<Indicators>();
    getMock.mockReturnValueOnce(second.promise);
    await show();

    await fireEvent.press(await screen.findByText('Reintentar'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock).toHaveBeenLastCalledWith('2026-12');
    await act(async () => second.resolvePromise(WITHOUT_CONTRIBUTIONS));
    expect(await screen.findByLabelText('Ingreso propio, $ 3.000.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F08 dos toques seguidos en "Reintentar" envían una sola solicitud', async () => {
    getMock.mockRejectedValueOnce(withCode(500, 'INTERNAL_ERROR'));
    getMock.mockReturnValueOnce(pending<Indicators>().promise);
    await show();

    const retry = await screen.findByText('Reintentar');
    await fireEvent.press(retry);
    await fireEvent.press(retry);

    expect(getMock).toHaveBeenCalledTimes(2); // la inicial y un solo reintento
  });
});

describe('Indicadores del mes: mes sin datos', () => {
  it('CA-RF43-F09 un mes con todo en cero dice "No hay movimientos en este periodo.", sin filas ni "0 %"', async () => {
    await showWith(EMPTY_MONTH);

    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    seesText(EMPTY_TEXT);
    expect(screen.queryByLabelText(/^Ingreso propio,/)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByText(/NaN/)).toBeNull();
    noText(NO_BASE);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['solo ingreso propio', { ownIncome: 1000, netOwnIncome: 1000 }],
    ['solo dinero recibido', { borrowedMoney: 500000 }],
    ['solo egresos', { expenses: 20000, savings: -20000 }],
  ])('CA-RF43-F09 con %s ya no es un mes vacío: ve las filas', async (_name, changes) => {
    await showWith({ ...EMPTY_MONTH, ...changes });

    noText(EMPTY_TEXT);
    expect(screen.getByLabelText(/^Ingreso propio,/)).toBeOnTheScreen();
  });
});

describe('Indicadores del mes: qué muestra', () => {
  it('CA-RF43-F10 sin aportes ve ingreso, lo que salió, lo que quedó y los dos porcentajes, en ese orden', async () => {
    await showWith(WITHOUT_CONTRIBUTIONS);

    row('Ingreso propio', '$ 3.000.000');
    row('Lo que salió', '$ 2.550.000');
    row('Te quedó este mes', '$ 450.000');
    row('Gastado de tu ingreso', '85 %');
    row('Ahorrado de tu ingreso', '15 %');
    expectInOrder([
      'Ingreso propio',
      'Lo que salió',
      'Te quedó este mes',
      'Gastado de tu ingreso',
      'Ahorrado de tu ingreso',
    ]);
  });

  it('CA-RF43-F10 sin aportes ni dinero recibido no ve ninguna de esas filas ni sus notas', async () => {
    await showWith(WITHOUT_CONTRIBUTIONS);

    noRow('Aportes descontados');
    noRow('Ingreso neto');
    noRow('Dinero recibido');
    noText('Aportes descontados');
    noText('Ingreso neto');
    noText('Dinero recibido');
    noText(CONTRIBUTIONS_NOTE);
    noText(SAVINGS_NOTE);
    noText(RECEIVED_NOTE);
  });

  it('CA-RF43-F11 con aportes ve ingreso propio, aportes descontados e ingreso neto, y la nota que lo explica', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    row('Ingreso propio', '$ 3.500.000');
    row('Aportes descontados', '$ 255.660');
    row('Ingreso neto', '$ 3.244.340');
    seesText(CONTRIBUTIONS_NOTE);
    expectInOrder(['Ingreso propio', 'Aportes descontados', 'Ingreso neto', 'Lo que salió']);
  });

  it('CA-RF43-F11 el ingreso neto es el que manda el servidor: la app no resta los aportes', async () => {
    await showWith({ ...WITH_CONTRIBUTIONS, netOwnIncome: 3244000 });

    row('Ingreso neto', '$ 3.244.000');
    expect(screen.queryByText('$ 3.244.340')).toBeNull();
  });

  it('CA-RF43-F11 el bloque no sugiere registrar el pago de la PILA como egreso ni lleva a registrar nada', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    // La única mención de "egreso" es la nota que dice que NO hace falta registrarlos
    expect(screen.queryAllByText(/egreso/i)).toHaveLength(1);
    expect(screen.getByText(CONTRIBUTIONS_NOTE)).toBeOnTheScreen();
    expect(screen.queryByText(/Registrar egreso|Registrar ingreso/i)).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('CA-RF43-F12 el dinero recibido va al final y aparte, con su nota, sin sumarse a ningún ingreso', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    row('Dinero recibido', '$ 1.000.000');
    seesText(RECEIVED_NOTE);
    expectInOrder(['Ingreso neto', 'Lo que salió', 'Ahorrado de tu ingreso', 'Dinero recibido']);
    // Ni el ingreso propio ni el neto ni lo que quedó incluyen esos $ 1.000.000
    expect(screen.queryByLabelText('Ingreso propio, $ 4.500.000')).toBeNull();
    expect(screen.queryByLabelText('Ingreso neto, $ 4.244.340')).toBeNull();
    expect(screen.queryByText('$ 2.244.340')).toBeNull();
  });

  it('CA-RF43-F12 con dinero recibido en cero no hay fila ni nota', async () => {
    await showWith({ ...WITH_CONTRIBUTIONS, borrowedMoney: 0 });

    noRow('Dinero recibido');
    noText(RECEIVED_NOTE);
  });

  it('CA-RF43-F13 el total que salió se llama "Lo que salió" con su ayuda, nunca "Egresos"', async () => {
    await showWith(WITHOUT_CONTRIBUTIONS);

    row('Lo que salió', '$ 2.550.000');
    seesText(MONEY_HELP);
    noText('Egresos');
    expect(screen.queryByLabelText(/^Egresos,/)).toBeNull();
  });

  it('CA-RF43-F14 la cifra de ahorro es la neta y se llama "Te quedó este mes", sin "Ahorro de este mes"', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    row('Te quedó este mes', '$ 1.244.340');
    expect(screen.queryByText(/Ahorro de este mes|Ahorro del mes/i)).toBeNull();
  });

  it('CA-RF43-F14 con aportes ve la nota de que «Meta de ahorro» calcula sin aportes, sin prometer cambios', async () => {
    await showWith(WITH_CONTRIBUTIONS);
    seesText(SAVINGS_NOTE);
    // No promete que algo vaya a cambiar
    expect(screen.queryByText(/todavía|hasta que|próximamente/i)).toBeNull();
  });

  it('CA-RF43-F14 sin aportes las dos cifras coinciden y no hay nota', async () => {
    await showWith(WITHOUT_CONTRIBUTIONS);

    noText(SAVINGS_NOTE);
  });

  it('CA-RF43-F15 los porcentajes se redondean al entero al mostrarlos', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    row('Gastado de tu ingreso', '62 %');
    row('Ahorrado de tu ingreso', '38 %');
  });

  it.each([
    [33.333, 66.667, '33 %', '67 %'],
    [99.5, 0.5, '100 %', '1 %'],
    [100.4, -0.4, '100 %', '0 %'],
  ])(
    'CA-RF43-F15 con gastado %s y ahorrado %s ve %s y %s, nunca un cero negativo',
    async (committed, saved, committedText, savedText) => {
      await showWith({
        ...WITHOUT_CONTRIBUTIONS,
        committedPercentage: committed,
        savedPercentage: saved,
      });

      row('Gastado de tu ingreso', committedText);
      row('Ahorrado de tu ingreso', savedText);
      expect(screen.queryByText('-0 %')).toBeNull();
    },
  );

  it('CA-RF43-F15 los montos con decimales se redondean al peso y un cero nunca lleva signo', async () => {
    await showWith({
      ...WITHOUT_CONTRIBUTIONS,
      ownIncome: 3000000.4,
      expenses: 2000000.4,
      savings: -0.2,
    });

    row('Ingreso propio', '$ 3.000.000');
    row('Lo que salió', '$ 2.000.000');
    row('Te quedó este mes', '$ 0');
    expect(screen.queryByText('-$ 0')).toBeNull();
  });

  it('CA-RF43-F16 si gastó más de lo que ingresó ve el porcentaje sin tope, el ahorro negativo y la frase', async () => {
    await showWith({
      ...WITHOUT_CONTRIBUTIONS,
      ownIncome: 2000000,
      netOwnIncome: 2000000,
      expenses: 2500000,
      savings: -500000,
      committedPercentage: 125,
      savedPercentage: -25,
    });

    row('Gastado de tu ingreso', '125 %');
    row('Ahorrado de tu ingreso', '-25 %');
    row('Te quedó este mes', '-$ 500.000');
    seesText(OVERSPENT);
  });

  it.each([100, 99.9, 85])(
    'CA-RF43-F16 con gastado %s la frase de gastar de más no aparece',
    async (committed) => {
      await showWith({ ...WITHOUT_CONTRIBUTIONS, committedPercentage: committed });

      noText(OVERSPENT);
    },
  );

  it('CA-RF43-F17 un 0 real con ingreso se ve "0 %" y "100 %", no como sin base', async () => {
    await showWith({
      ...WITHOUT_CONTRIBUTIONS,
      expenses: 0,
      savings: 3000000,
      committedPercentage: 0,
      savedPercentage: 100,
    });

    row('Gastado de tu ingreso', '0 %');
    row('Ahorrado de tu ingreso', '100 %');
    noText(NO_BASE);
    noText(OVERSPENT);
  });

  it('CA-RF43-F18 sin ingreso propio y con egresos los porcentajes null no se ven como 0 %: dice por qué', async () => {
    await showWith({
      ...EMPTY_MONTH,
      expenses: 500000,
      savings: -500000,
    });

    seesText(NO_BASE);
    noRow('Gastado de tu ingreso');
    noRow('Ahorrado de tu ingreso');
    expect(screen.queryByText(/%/)).toBeNull();
    row('Lo que salió', '$ 500.000');
    row('Te quedó este mes', '-$ 500.000');
  });

  it('CA-RF43-F18 si los aportes se llevan todo el ingreso también dice que no hay porcentajes', async () => {
    await showWith({
      ...EMPTY_MONTH,
      ownIncome: 100000,
      deductedContributions: 100000,
    });

    row('Aportes descontados', '$ 100.000');
    row('Ingreso neto', '$ 0');
    seesText(NO_BASE);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('CA-RF43-F18 si solo uno de los dos porcentajes es null, solo ese se oculta', async () => {
    await showWith({ ...WITHOUT_CONTRIBUTIONS, committedPercentage: 50, savedPercentage: null });

    row('Gastado de tu ingreso', '50 %');
    noRow('Ahorrado de tu ingreso');
  });

  it('CA-RF43-F19 con solo dinero recibido ve el ingreso propio en cero, lo demás en cero, el aviso de sin base y el dinero aparte', async () => {
    await showWith({ ...EMPTY_MONTH, borrowedMoney: 800000 });

    row('Ingreso propio', '$ 0');
    row('Lo que salió', '$ 0');
    row('Te quedó este mes', '$ 0');
    seesText(NO_BASE);
    row('Dinero recibido', '$ 800.000');
    noText(EMPTY_TEXT);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('CA-RF43-F20 las cifras son las del servidor aunque no cuadren entre sí: la app no calcula', async () => {
    await showWith({
      ...WITHOUT_CONTRIBUTIONS,
      ownIncome: 1000,
      netOwnIncome: 1000,
      expenses: 400,
      savings: 100,
      committedPercentage: 10,
      savedPercentage: 90,
    });

    row('Te quedó este mes', '$ 100');
    row('Lo que salió', '$ 400');
    row('Gastado de tu ingreso', '10 %');
    row('Ahorrado de tu ingreso', '90 %');
    expect(screen.queryByText('$ 600')).toBeNull();
    expect(screen.queryByText('40 %')).toBeNull();
  });
});

describe('Indicadores del mes: accesibilidad', () => {
  it('CA-RF43-F21 el título se anuncia como encabezado y cada fila como una sola frase con su valor', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    const heading =
      screen.queryByRole('heading', { name: TITLE }) ??
      screen.queryByRole('header', { name: TITLE });
    expect(heading).toBeOnTheScreen();
    for (const [label, value] of [
      ['Ingreso propio', '$ 3.500.000'],
      ['Aportes descontados', '$ 255.660'],
      ['Ingreso neto', '$ 3.244.340'],
      ['Lo que salió', '$ 2.000.000'],
      ['Te quedó este mes', '$ 1.244.340'],
      ['Gastado de tu ingreso', '62 %'],
      ['Ahorrado de tu ingreso', '38 %'],
      ['Dinero recibido', '$ 1.000.000'],
    ]) {
      expect(screen.getByLabelText(`${label}, ${value}`)).toBeOnTheScreen();
    }
  });

  it('CA-RF43-F21 el indicador de carga se anuncia con su texto y el aviso de error como alerta', async () => {
    getMock.mockReturnValueOnce(pending<Indicators>().promise);
    const view = await show();
    expect(screen.getByLabelText(LOADING)).toBeOnTheScreen();
    view.unmount();

    getMock.mockRejectedValueOnce(new NetworkError());
    await show();
    expect(await screen.findByRole('alert')).toHaveTextContent(NETWORK);
  });

  it('CA-RF43-F23 el bloque no usa emojis', async () => {
    await showWith(WITH_CONTRIBUTIONS);

    expect(textsInOrder().join(' ')).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
