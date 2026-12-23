import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { DESKTOP, MOBILE, resetApp } from './helpers/navigation';
import {
  amountBetween,
  counts,
  gate,
  homeBackend,
  Http,
  indicatorsBody,
  indicatorsRange,
  LOADING,
  NETWORK_FAILURE,
  OFFLINE,
  openHome,
  periodBody,
  paths,
  RETRY,
  SERVER_FAILURE,
  serverError,
  textsBetween,
  unauthorized,
  useSeptember,
} from './helpers/home';

// El Inicio en modo Rango con los indicadores del backend por rango (criteria/07-indicators-rango.md,
// CA-RF43-F33 a F38, paquete #123): «Ingresos» y «Egresos» salen de UNA consulta `GET /indicators?from&to`; «Balance del
// periodo», de `GET /reports/period`. Con la app real; solo se simula `fetch`, ruta por ruta. Hoy es el 17 de
// septiembre de 2026.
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

const isRange = (path: string) => path.includes('from=');
const goToRange = async () => {
  await screen.findByText('$ 1.250.000');
  await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
};
const VALIDATION = new Http(400, {
  statusCode: 400,
  message: ['from y to no pueden abarcar más de 120 meses'],
  error: 'Bad Request',
  code: 'VALIDATION_ERROR',
});

beforeEach(() => {
  useSeptember();
  resetApp();
  jest.clearAllMocks();
  homeBackend(fetchMock);
});

describe('Inicio en Rango: de dónde salen Ingresos y Egresos', () => {
  it('CA-RF43-F33 Ingresos y Egresos son el ingreso propio y lo que salió del rango, de una sola consulta con las fechas del periodo', async () => {
    homeBackend(fetchMock, {
      indicators: (path) =>
        isRange(path)
          ? indicatorsRange('2026-07-01', '2026-09-17', {
              ownIncome: 9876543,
              expenses: 6543210,
              borrowedMoney: 0,
            })
          : indicatorsBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();

    expect(await screen.findByText('$ 9.876.543')).toBeOnTheScreen();
    expect(amountBetween('Ingresos', '$ 9.876.543', 'Egresos')).toBe(true);
    expect(screen.getByText('$ 6.543.210')).toBeOnTheScreen();
    // Una sola consulta de indicadores para el rango, con las fechas exactas del periodo
    expect(paths(fetchMock, 'indicators').filter((p) => p.includes('from='))).toEqual([
      '/indicators?from=2026-07-01&to=2026-09-17',
    ]);
    // El balance sigue saliendo del reporte del periodo
    expect(amountBetween('Balance del periodo', '$ 3.180.000', 'Ingresos')).toBe(true);
    expect(paths(fetchMock, 'period').at(-1)).toBe('/reports/period?from=2026-07-01&to=2026-09-17');
  });

  it('CA-RF43-F33 los indicadores del rango no traen mes: no se mezclan month y from/to', async () => {
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('$ 10.500.000');

    for (const path of paths(fetchMock, 'indicators')) {
      expect(path.includes('month=') && path.includes('from=')).toBe(false);
    }
  });

  it('CA-RF43-F34 con dinero recibido en el rango se ve aparte debajo de Ingresos y sin sumarse', async () => {
    homeBackend(fetchMock, {
      indicators: (path) =>
        isRange(path)
          ? indicatorsRange('2026-07-01', '2026-09-17', { borrowedMoney: 1000000 })
          : indicatorsBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();

    expect(await screen.findByText('+ $ 1.000.000 de dinero recibido')).toBeOnTheScreen();
    expect(amountBetween('Ingresos', '$ 10.500.000', 'Egresos')).toBe(true);
    expect(textsBetween('Ingresos', 'Egresos')).toContain('+ $ 1.000.000 de dinero recibido');
    expect(screen.queryByText('$ 11.500.000')).toBeNull();
  });

  it('CA-RF43-F34 sin dinero recibido no hay línea', async () => {
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('$ 10.500.000');

    expect(screen.queryByText(/dinero recibido/)).toBeNull();
  });

  it.each([
    ['6 meses', '/indicators?from=2026-04-01&to=2026-09-17', '$ 21.000.000', '$ 14.600.000'],
    ['12 meses', '/indicators?from=2025-10-01&to=2026-09-17', '$ 42.000.000', '$ 29.200.000'],
  ])(
    'CA-RF43-F35 al elegir %s se piden los indicadores de ese periodo y se ven sus cifras',
    async (option, path, income, expenses) => {
      await openHome(MOBILE);
      await goToRange();
      await screen.findByText('$ 10.500.000');

      await fireEvent.press(screen.getByRole('radio', { name: option }));

      expect(await screen.findByText(income)).toBeOnTheScreen();
      expect(screen.getByText(expenses)).toBeOnTheScreen();
      expect(paths(fetchMock, 'indicators').at(-1)).toBe(path);
      expect(screen.queryByText('$ 10.500.000')).toBeNull();
    },
  );

  it('CA-RF43-F35 mientras llega el periodo nuevo no se ven las cifras del anterior y una respuesta atrasada no pisa a la última', async () => {
    const slow = gate(indicatorsRange('2026-04-01', '2026-09-17', { ownIncome: 11111111 }));
    homeBackend(fetchMock, {
      indicators: (path) =>
        path.includes('from=2026-04-01')
          ? slow.promise
          : isRange(path)
            ? indicatorsRange(
                path.includes('2025-10-01') ? '2025-10-01' : '2026-07-01',
                '2026-09-17',
                path.includes('2025-10-01') ? { ownIncome: 42000000 } : {},
              )
            : indicatorsBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('$ 10.500.000');

    await fireEvent.press(screen.getByRole('radio', { name: '6 meses' }));
    expect(screen.getByLabelText(LOADING.income)).toBeOnTheScreen();
    expect(screen.queryByText('$ 10.500.000')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: '12 meses' }));
    expect(await screen.findByText('$ 42.000.000')).toBeOnTheScreen();
    await act(async () => slow.release());

    expect(screen.getByText('$ 42.000.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 11.111.111')).toBeNull();
  });

  it('CA-RF43-F35 volver a «Mes» pide los indicadores del mes y no deja las cifras del rango', async () => {
    await openHome(MOBILE);
    await goToRange();
    await screen.findByText('$ 10.500.000');

    await fireEvent.press(screen.getByRole('tab', { name: 'Mes' }));

    expect(await screen.findByText('Balance del mes')).toBeOnTheScreen();
    expect(await screen.findByText('$ 3.400.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 10.500.000')).toBeNull();
    expect(paths(fetchMock, 'indicators').at(-1)).toBe('/indicators?month=2026-09');
  });

  it('CA-RF43-F33 en escritorio el Rango también usa los indicadores del rango', async () => {
    await openHome(DESKTOP);
    await goToRange();

    expect(await screen.findByText('$ 10.500.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 7.300.000')).toBeOnTheScreen();
    expect(paths(fetchMock, 'indicators').at(-1)).toBe('/indicators?from=2026-07-01&to=2026-09-17');
  });

  it('CA-RF43-F33 un rango sin movimientos muestra «$ 0» en Ingresos y Egresos, no un aviso', async () => {
    homeBackend(fetchMock, {
      indicators: (path) =>
        isRange(path)
          ? indicatorsRange('2026-07-01', '2026-09-17', {
              ownIncome: 0,
              expenses: 0,
              savings: 0,
              committedPercentage: null,
              savedPercentage: null,
            })
          : indicatorsBody('2026-09'),
    });
    await openHome(MOBILE);
    await goToRange();

    await waitFor(() => expect(amountBetween('Ingresos', '$ 0', 'Egresos')).toBe(true));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Inicio en Rango: cada tarjeta carga y falla por su cuenta', () => {
  it.each([
    ['responde un error', serverError(), SERVER_FAILURE],
    ['no tiene conexión', OFFLINE, { income: NETWORK_FAILURE, expenses: NETWORK_FAILURE }],
    ['rechaza un rango de más de 120 meses', VALIDATION, SERVER_FAILURE],
  ])(
    'CA-RF43-F36 si los indicadores del rango %s, Ingresos y Egresos muestran su aviso con «Reintentar» y el Balance se ve',
    async (_case, failure, messages) => {
      let failing = true;
      homeBackend(fetchMock, {
        indicators: (path) =>
          !isRange(path)
            ? indicatorsBody('2026-09')
            : failing
              ? (failure as Http)
              : indicatorsRange('2026-07-01', '2026-09-17'),
      });
      await openHome(MOBILE);
      await goToRange();

      const retryIncome = await screen.findByRole('button', { name: RETRY.income });
      expect(screen.getByRole('button', { name: RETRY.expenses })).toBeOnTheScreen();
      expect(screen.getAllByRole('alert')).toHaveLength(2);
      // Cada aviso está en su propia tarjeta (aunque el mensaje sea el mismo) y el Balance no lo muestra
      expect(textsBetween('Ingresos', 'Egresos')).toContain(messages.income);
      expect(textsBetween('Egresos', 'Últimos movimientos')).toContain(messages.expenses);
      expect(screen.getAllByText(messages.income)).toHaveLength(
        messages.income === messages.expenses ? 2 : 1,
      );
      expect(screen.getAllByText(messages.expenses)).toHaveLength(
        messages.income === messages.expenses ? 2 : 1,
      );
      expect(textsBetween('Balance del periodo', 'Ingresos')).not.toContain(messages.income);
      // Nunca se muestra lo que dice el servidor
      expect(
        screen.queryByText(/120 meses|Fallo interno|VALIDATION_ERROR|INTERNAL_ERROR/),
      ).toBeNull();
      // El balance (otra consulta) y lo demás no se afectan
      expect(await screen.findByText('$ 3.180.000')).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: RETRY.balance })).toBeNull();
      expect(await screen.findByText('Mercado')).toBeOnTheScreen();

      failing = false;
      const before = counts(fetchMock);
      await fireEvent.press(retryIncome);

      expect(await screen.findByText('$ 10.500.000')).toBeOnTheScreen();
      expect(screen.getByText('$ 7.300.000')).toBeOnTheScreen();
      // Una sola consulta nueva de indicadores y ninguna de las demás
      expect(paths(fetchMock, 'indicators')).toHaveLength(before.indicators + 1);
      expect(paths(fetchMock, 'period')).toHaveLength(before.period);
    },
  );

  it('CA-RF43-F36 mientras llegan los indicadores del rango, Ingresos y Egresos muestran su indicador y el Balance ya se ve', async () => {
    const wait = gate(indicatorsRange('2026-07-01', '2026-09-17'));
    homeBackend(fetchMock, {
      indicators: (path) => (isRange(path) ? wait.promise : indicatorsBody('2026-09')),
    });
    await openHome(MOBILE);
    await goToRange();

    expect(await screen.findByText('$ 3.180.000')).toBeOnTheScreen();
    expect(screen.getByLabelText(LOADING.income)).toBeOnTheScreen();
    expect(screen.getByLabelText(LOADING.expenses)).toBeOnTheScreen();
    expect(screen.queryByLabelText(LOADING.balance)).toBeNull();
    await act(async () => wait.release());
    expect(await screen.findByText('$ 10.500.000')).toBeOnTheScreen();
  });

  it('CA-RF43-F36 si falla el balance, Ingresos y Egresos se ven y su «Reintentar» pide solo el reporte', async () => {
    homeBackend(fetchMock, {
      period: (path) => (isRange(path) ? serverError() : periodBody('2026-09')),
    });
    await openHome(MOBILE);

    await fireEvent.press(await screen.findByRole('tab', { name: 'Rango' }));

    expect(await screen.findByRole('button', { name: RETRY.balance })).toBeOnTheScreen();
    expect(await screen.findByText('$ 10.500.000')).toBeOnTheScreen();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('CA-RF43-F36 ante un 401 en los indicadores del rango la sesión se cierra y se ve el login, sin avisos propios', async () => {
    homeBackend(fetchMock, {
      indicators: (path) => (isRange(path) ? unauthorized() : indicatorsBody('2026-09')),
    });
    await openHome(MOBILE);
    await goToRange();

    expect(await screen.findByText('Continuar con Google')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
