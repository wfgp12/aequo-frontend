import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { DESKTOP, MOBILE, resetApp } from './helpers/navigation';
import {
  amountBetween,
  counts,
  gate,
  homeBackend,
  Http,
  LOADING,
  NETWORK_FAILURE,
  OFFLINE,
  openHome,
  paths,
  periodBody,
  RANGE_3,
  RANGE_6,
  RETRY,
  SERVER_FAILURE,
  serverError,
  useSeptember,
} from './helpers/home';

// El Inicio en modo Rango (criteria/03-inicio.md, CA-RF20-40 a 44 y 54): 3, 6 y 12 meses que terminan hoy, con
// Balance, Ingresos y Egresos del periodo. Con la app real; solo se simula `fetch`, ruta por ruta.
jest.mock('@/global.css', () => ({}));
jest.mock('react-native-gifted-charts', () => ({
  BarChart: () => null,
  LineChart: () => null,
  PieChart: () => null,
}));
jest.mock('@/lib/session/firebase', () => ({
  auth: { signOut: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('@/lib/session/google-sign-in', () => ({ signInWithGoogle: jest.fn() }));
jest.mock('@/lib/session/session-storage', () => require('./helpers/navigation').storageMock());

const fetchMock = jest.fn();

const goToRange = async () => {
  await screen.findByText('$ 1.250.000');
  await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
};

describe('Inicio: modo Rango', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-40 la pestaña «Rango» muestra 3 / 6 / 12 meses, el texto del periodo y pide solo el reporte del periodo', async () => {
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('Julio – Septiembre 2026');
    await screen.findByText('$ 3.180.000');
    // Con el mes ya cargado, esto es lo que se había pedido antes de tocar «Rango»
    const afterRange = counts(fetchMock);

    expect(screen.getByRole('tab', { name: 'Rango', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: false })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses', checked: true })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '6 meses', checked: false })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '12 meses', checked: false })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Mes anterior' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mes siguiente' })).toBeNull();
    expect(screen.queryByText('Septiembre 2026')).toBeNull();
    expect(paths(fetchMock, 'period')).toEqual([
      '/reports/period?month=2026-09',
      '/reports/period?from=2026-07-01&to=2026-09-17',
    ]);
    // Indicadores, ahorro, comparación y lista no se vuelven a pedir
    expect(afterRange).toEqual({
      period: 2,
      indicators: 1,
      savings: 1,
      comparison: 1,
      transactions: 1,
    });
  });

  it('CA-RF20-41 en Rango se ven Balance, Ingresos y Egresos del periodo, y nada más del mes', async () => {
    homeBackend(fetchMock, {
      period: (path) =>
        path.includes('from=2026-07-01')
          ? { ...RANGE_3, borrowedMoney: 500000, cardPayments: 100000 }
          : periodBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();

    expect(await screen.findByText('Balance del periodo')).toBeOnTheScreen();
    expect(amountBetween('Balance del periodo', '$ 3.180.000', 'Ingresos')).toBe(true);
    expect(amountBetween('Ingresos', '$ 10.200.000', 'Egresos')).toBe(true);
    // El egreso es el de ordinarios del reporte: no suma pagos de tarjeta (limitación conocida, D10)
    expect(screen.getByText('$ 7.020.000')).toBeOnTheScreen();
    // Siguen los botones, el enlace a Reportes y los últimos movimientos
    expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Egreso' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver reportes detallados →' })).toBeOnTheScreen();
    expect(screen.getByText('Últimos movimientos')).toBeOnTheScreen();
    expect(await screen.findByText('Mercado')).toBeOnTheScreen();
    [
      'Balance del mes',
      'Deuda pendiente',
      'Ahorro del mes',
      'Ahorro del periodo',
      'Promedio mensual',
    ].forEach((text) => expect(screen.queryByText(text)).toBeNull());
    expect(screen.queryByText(/^Agosto:/)).toBeNull();
    expect(screen.queryByText(/dinero recibido/)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('CA-RF20-42 «6 meses» y «12 meses» cambian el periodo y su texto', async () => {
    const six = gate(RANGE_6);
    homeBackend(fetchMock, {
      period: (path) =>
        path.includes('from=2026-04-01')
          ? six.promise
          : path.includes('from=2025-10-01')
            ? { ...RANGE_3, income: 40800000, expenses: 28080000, balance: 12720000 }
            : path.includes('from=2026-07-01')
              ? RANGE_3
              : periodBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('$ 3.180.000');

    await fireEvent.press(screen.getByRole('radio', { name: '6 meses' }));

    expect(screen.getByText('Abril – Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '6 meses', checked: true })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses', checked: false })).toBeOnTheScreen();
    expect(screen.getByLabelText(LOADING.balance)).toBeOnTheScreen();
    expect(screen.queryByText('$ 3.180.000')).toBeNull();
    await act(async () => six.release());
    expect(await screen.findByText('$ 6.360.000')).toBeOnTheScreen();
    expect(paths(fetchMock, 'period').at(-1)).toBe('/reports/period?from=2026-04-01&to=2026-09-17');

    await fireEvent.press(screen.getByRole('radio', { name: '12 meses' }));

    expect(await screen.findByText('Octubre 2025 – Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '12 meses', checked: true })).toBeOnTheScreen();
    expect(await screen.findByText('$ 12.720.000')).toBeOnTheScreen();
    expect(paths(fetchMock, 'period').at(-1)).toBe('/reports/period?from=2025-10-01&to=2026-09-17');
  });

  it('CA-RF20-43 volver a «Mes» conserva el mes elegido y lo vuelve a pedir', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');
    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    await screen.findByText('$ 1.080.000');
    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await fireEvent.press(await screen.findByRole('radio', { name: '6 meses' }));
    await screen.findByText('$ 6.360.000');

    await fireEvent.press(screen.getByRole('tab', { name: 'Mes' }));

    expect(await screen.findByText('Agosto 2026')).toBeOnTheScreen();
    expect(await screen.findByText('$ 1.080.000')).toBeOnTheScreen();
    expect(screen.queryByText('Balance del periodo')).toBeNull();
    // Agosto se pidió al elegirlo y otra vez al volver a «Mes»
    expect(paths(fetchMock, 'period').filter((p) => p.endsWith('month=2026-08'))).toHaveLength(2);
    expect(paths(fetchMock, 'indicators').filter((p) => p.endsWith('month=2026-08'))).toHaveLength(
      2,
    );
  });

  it('CA-RF20-44 las pestañas y las opciones se anuncian con su rol y su estado', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');

    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango', selected: false })).toBeOnTheScreen();
    // Las opciones de 3 / 6 / 12 meses solo existen en Rango
    expect(screen.queryAllByRole('radio')).toHaveLength(0);

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));

    expect(await screen.findByRole('tab', { name: 'Rango', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: false })).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });

  it('CA-RF20-40 en escritorio también hay «Mes» | «Rango» y el Rango pide el mismo periodo', async () => {
    await openHome(DESKTOP);
    await screen.findByText('$ 1.250.000');
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));

    expect(await screen.findByText('Julio – Septiembre 2026')).toBeOnTheScreen();
    expect(await screen.findByText('$ 3.180.000')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '3 meses', checked: true })).toBeOnTheScreen();
    expect(paths(fetchMock, 'period').at(-1)).toBe('/reports/period?from=2026-07-01&to=2026-09-17');
    // En escritorio el Inicio no repite los botones de registro (D7)
    expect(screen.getAllByRole('button', { name: /Ingreso/ })).toHaveLength(1);
  });
});

describe('Inicio: fallos en modo Rango', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
  });

  /** El reporte del periodo (con `from`) falla hasta que se llama a la función que devuelve. */
  const rangeFails = (failure: Http | symbol) => {
    let failing = true;
    homeBackend(fetchMock, {
      period: (path) => {
        if (!path.includes('from=')) return periodBody('2026-09');
        return failing ? (failure as Http) : RANGE_3;
      },
    });
    return () => {
      failing = false;
    };
  };

  it.each([
    ['responde un error', serverError(), SERVER_FAILURE],
    [
      'no tiene conexión',
      OFFLINE,
      { balance: NETWORK_FAILURE, income: NETWORK_FAILURE, expenses: NETWORK_FAILURE },
    ],
  ])(
    'CA-RF20-54 si el reporte del periodo %s, las tres tarjetas muestran su aviso y una sola consulta nueva las recupera',
    async (_case, failure, messages) => {
      const recover = rangeFails(failure);
      await openHome(MOBILE);
      await goToRange();

      const retryBalance = await screen.findByRole('button', { name: RETRY.balance });
      expect(screen.getByRole('button', { name: RETRY.income })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: RETRY.expenses })).toBeOnTheScreen();
      // Tres avisos, uno por tarjeta (sin conexión es el mismo texto en las tres)
      expect(screen.getAllByRole('alert')).toHaveLength(3);
      const all = [messages.balance, messages.income, messages.expenses];
      for (const message of new Set(all))
        expect(screen.getAllByText(message)).toHaveLength(all.filter((m) => m === message).length);
      expect(screen.queryByText(/Fallo interno|ownIncome|INTERNAL_ERROR/)).toBeNull();
      // Lo demás no se afecta
      expect(await screen.findByText('Mercado')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: '3 meses' })).toBeOnTheScreen();

      recover();
      const before = paths(fetchMock, 'period').length;
      await fireEvent.press(retryBalance);

      expect(await screen.findByText('$ 3.180.000')).toBeOnTheScreen();
      expect(screen.getByText('$ 10.200.000')).toBeOnTheScreen();
      expect(screen.getByText('$ 7.020.000')).toBeOnTheScreen();
      expect(paths(fetchMock, 'period')).toHaveLength(before + 1);
    },
  );

  it('CA-RF20-54 mientras llega el reporte del periodo, las tres tarjetas muestran su indicador', async () => {
    const wait = gate(RANGE_3);
    homeBackend(fetchMock, {
      period: (path) => (path.includes('from=') ? wait.promise : periodBody('2026-09')),
    });
    await openHome(MOBILE);
    await goToRange();

    [LOADING.balance, LOADING.income, LOADING.expenses].forEach((label) =>
      expect(screen.getByLabelText(label)).toBeOnTheScreen(),
    );
    await waitFor(() => expect(paths(fetchMock, 'period')).toHaveLength(2));
    await act(async () => wait.release());
    expect(await screen.findByText('$ 3.180.000')).toBeOnTheScreen();
  });
});
