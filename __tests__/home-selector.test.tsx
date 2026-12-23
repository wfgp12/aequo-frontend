import { signInWithGoogle } from '@/lib/session/google-sign-in';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { MOBILE, openApp, openMoreSheet, resetApp, route, user } from './helpers/navigation';
import {
  counts,
  gate,
  homeBackend,
  indicatorsBody,
  LOADING,
  openHome,
  paths,
  periodBody,
  savingsBody,
  SESSION_MS,
  useSeptember,
} from './helpers/home';

// El selector de mes del Inicio (criteria/03-inicio.md, CA-RF20-33 a 39 y 62): cambiar de mes, el tope del mes
// actual, y el mes que comparten el Inicio y Reportes (D8). Móvil (360 px), con la app real.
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

const previous = () => screen.getByRole('button', { name: 'Mes anterior' });
const next = () => screen.getByRole('button', { name: 'Mes siguiente' });

describe('Inicio: selector de mes', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-33 «Mes anterior» cambia el mes, vuelve a pedir lo del mes y no deja datos del anterior', async () => {
    const august = {
      period: gate(periodBody('2026-08')),
      indicators: gate(indicatorsBody('2026-08')),
      savings: gate(savingsBody('2026-08')),
    };
    homeBackend(fetchMock, {
      period: (path) => (path.includes('2026-08') ? august.period.promise : periodBody('2026-09')),
      indicators: (path) =>
        path.includes('2026-08') ? august.indicators.promise : indicatorsBody('2026-09'),
      savings: (path) =>
        path.includes('2026-08') ? august.savings.promise : savingsBody('2026-09'),
    });
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');

    await fireEvent.press(previous());

    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    // Mientras llegan los datos de agosto, cada tarjeta muestra su indicador y no los datos de septiembre
    [LOADING.balance, LOADING.income, LOADING.expenses, LOADING.savings].forEach((label) =>
      expect(screen.getByLabelText(label)).toBeOnTheScreen(),
    );
    expect(screen.queryByText('$ 1.250.000')).toBeNull();
    expect(screen.queryByText('$ 3.400.000')).toBeNull();
    expect(screen.queryByText('$ 1.245.000')).toBeNull();

    await act(async () => {
      august.period.release();
      august.indicators.release();
      august.savings.release();
    });

    // Agosto: balance, ingresos, egresos, ahorro y la línea de julio
    expect(await screen.findByText('$ 1.080.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 2.080.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.580.000')).toBeOnTheScreen();
    expect(screen.getByText('$ 440.000')).toBeOnTheScreen();
    expect(screen.getByText('Julio: $ 907.000')).toBeOnTheScreen();
    expect(paths(fetchMock, 'period')).toEqual([
      '/reports/period?month=2026-09',
      '/reports/period?month=2026-08',
    ]);
    expect(paths(fetchMock, 'indicators')).toEqual([
      '/indicators?month=2026-09',
      '/indicators?month=2026-08',
    ]);
    expect(paths(fetchMock, 'savings')).toEqual([
      '/savings/progress?month=2026-09',
      '/savings/progress?month=2026-08',
    ]);
    expect(paths(fetchMock, 'comparison')).toEqual([
      '/reports/comparison?type=balance&from=2026-08&to=2026-08',
      '/reports/comparison?type=balance&from=2026-07&to=2026-07',
    ]);
  });

  it('CA-RF20-34 «Mes siguiente» avanza hasta el mes actual y ahí se detiene', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');
    await fireEvent.press(previous());
    await screen.findByText('Agosto 2026');
    await fireEvent.press(previous());
    await screen.findByText('Julio 2026');

    await fireEvent.press(next());
    expect(await screen.findByText('Agosto 2026')).toBeOnTheScreen();
    await fireEvent.press(next());
    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    await screen.findByText('$ 1.250.000');

    expect(next()).toBeDisabled();
    const before = counts(fetchMock);
    await fireEvent.press(next());
    expect(screen.getByText('Septiembre 2026')).toBeOnTheScreen();
    expect(counts(fetchMock)).toEqual(before);
  });

  it('CA-RF20-34 hacia atrás no hay límite', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');

    for (let i = 0; i < 14; i++) await fireEvent.press(previous());

    expect(await screen.findByText('Julio 2025')).toBeOnTheScreen();
    expect(previous()).not.toBeDisabled();
  });

  it('CA-RF20-35 con toques seguidos se ve el último mes elegido y la respuesta tardía no lo pisa', async () => {
    const august = gate(periodBody('2026-08'));
    const july = gate(periodBody('2026-07'));
    homeBackend(fetchMock, {
      period: (path) =>
        path.includes('2026-08')
          ? august.promise
          : path.includes('2026-07')
            ? july.promise
            : periodBody('2026-09'),
    });
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');

    await fireEvent.press(previous());
    await fireEvent.press(previous());
    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();

    await act(async () => july.release());
    expect(await screen.findByText('$ 1.070.000')).toBeOnTheScreen();
    // La respuesta de agosto llega tarde, cuando ya se ve julio
    await act(async () => august.release());

    expect(screen.getByText('Julio 2026')).toBeOnTheScreen();
    expect(screen.getByText('$ 1.070.000')).toBeOnTheScreen();
    expect(screen.queryByText('$ 1.080.000')).toBeNull();
  });

  it('CA-RF20-36 de enero se pasa a diciembre del año anterior', async () => {
    jest.setSystemTime(new Date(2026, 0, 15, 12));
    await openHome(MOBILE);

    expect(await screen.findByText('Enero 2026')).toBeOnTheScreen();
    await waitFor(() =>
      expect(paths(fetchMock, 'comparison')).toEqual([
        '/reports/comparison?type=balance&from=2025-12&to=2025-12',
      ]),
    );
    expect(await screen.findByText('Diciembre: $ 912.000')).toBeOnTheScreen();

    await fireEvent.press(previous());

    expect(await screen.findByText('Diciembre 2025')).toBeOnTheScreen();
    await waitFor(() =>
      expect(paths(fetchMock, 'period').at(-1)).toBe('/reports/period?month=2025-12'),
    );
    expect(paths(fetchMock, 'indicators').at(-1)).toBe('/indicators?month=2025-12');
    expect(paths(fetchMock, 'comparison').at(-1)).toBe(
      '/reports/comparison?type=balance&from=2025-11&to=2025-11',
    );
  });
});

describe('Inicio: el mes que comparten el Inicio y Reportes (D8)', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-37 el mes elegido en el Inicio es el que muestra Reportes', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');
    await fireEvent.press(previous());
    await screen.findByText('$ 1.080.000');

    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));

    expect(route.path()).toBe('/reports');
    await waitFor(() =>
      expect(paths(fetchMock, 'categories')).toEqual(['/reports/categories?month=2026-08']),
    );
    expect(screen.getAllByText('Agosto 2026').length).toBeGreaterThanOrEqual(1);
  });

  it('CA-RF20-38 el mes elegido en Reportes es el que muestra el Inicio', async () => {
    await openApp('/reports', { width: MOBILE, validForMs: SESSION_MS });
    await screen.findByText('Septiembre 2026');
    await fireEvent.press(previous());
    await screen.findByText('Agosto 2026');
    await fireEvent.press(previous());
    await screen.findByText('Julio 2026');

    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));

    expect(route.path()).toBe('/');
    // Solo el Inicio pide el progreso del ahorro: lo pidió para julio, no para septiembre
    await waitFor(() =>
      expect(paths(fetchMock, 'savings')).toEqual(['/savings/progress?month=2026-07']),
    );
    expect(screen.getAllByText('Julio 2026').length).toBeGreaterThanOrEqual(1);
    expect(await screen.findByText('Balance del mes')).toBeOnTheScreen();
  });

  it('CA-RF20-39 al cerrar sesión y volver a entrar, el Inicio y Reportes vuelven al mes actual', async () => {
    homeBackend(fetchMock, {}, user);
    jest.mocked(signInWithGoogle).mockResolvedValue('id-token-firebase');
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');
    await fireEvent.press(previous());
    await screen.findByText('Agosto 2026');

    await openMoreSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await fireEvent.press(await screen.findByText('Continuar con Google'));

    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.queryByText('Agosto 2026')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));
    await waitFor(() =>
      expect(paths(fetchMock, 'categories')).toEqual(['/reports/categories?month=2026-09']),
    );
  });

  it('CA-RF20-62 el Inicio siempre abre en «Mes» y el rango del Inicio no se comparte con Reportes', async () => {
    await openHome(MOBILE);
    await screen.findByText('Mercado');
    await fireEvent.press(screen.getByRole('tab', { name: 'Rango' }));
    await fireEvent.press(await screen.findByRole('radio', { name: '6 meses' }));
    await waitFor(() =>
      expect(paths(fetchMock, 'period').at(-1)).toBe(
        '/reports/period?from=2026-04-01&to=2026-09-17',
      ),
    );

    await fireEvent.press(screen.getByRole('tab', { name: 'Reportes' }));

    // Reportes abre en «Mes» con el mes actual, no en un rango
    await waitFor(() =>
      expect(paths(fetchMock, 'categories')).toEqual(['/reports/categories?month=2026-09']),
    );
    await fireEvent.press(screen.getByRole('tab', { name: 'Inicio' }));

    expect(await screen.findByText('Balance del mes')).toBeOnTheScreen();
    expect(screen.queryByText('Balance del periodo')).toBeNull();
    expect(route.path()).toBe('/');
  });
});
