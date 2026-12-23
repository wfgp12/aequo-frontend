import { fireEvent, screen, waitFor } from 'expo-router/testing-library';
import {
  barTabs,
  DESKTOP,
  MOBILE,
  pressTwice,
  resetApp,
  resizeTo,
  route,
  textsInOrder,
} from './helpers/navigation';
import { allPaths, homeBackend, openHome, paths, textsBetween, useSeptember } from './helpers/home';

// El Inicio en móvil y en escritorio (criteria/03-inicio.md, CA-RF20-12, 20, 21, 29 a 32, 55 a 57): los accesos de
// «Deuda pendiente», los botones de registro (solo en móvil), «Ver reportes detallados →», el contenido de escritorio y
// lo que ya no está en el Inicio. Con la app real; solo se simula `fetch`, ruta por ruta.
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

const WIDTHS = [
  ['móvil', MOBILE],
  ['escritorio', DESKTOP],
] as const;

describe('Inicio: móvil y escritorio', () => {
  beforeEach(() => {
    useSeptember();
    resetApp();
    jest.clearAllMocks();
    homeBackend(fetchMock);
  });

  it('CA-RF20-12 en escritorio se ve el saludo, el mes actual y se pide cada dato del mes una sola vez', async () => {
    await openHome(DESKTOP);

    expect(await screen.findByText('Hola, Ana Prueba')).toBeOnTheScreen();
    expect(await screen.findByText('Septiembre 2026')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeOnTheScreen();
    await screen.findByText('$ 1.250.000');
    await waitFor(() => expect(paths(fetchMock, 'transactions')).toHaveLength(1));
    expect(paths(fetchMock, 'period')).toEqual(['/reports/period?month=2026-09']);
    expect(paths(fetchMock, 'indicators')).toEqual(['/indicators?month=2026-09']);
    expect(paths(fetchMock, 'savings')).toEqual(['/savings/progress?month=2026-09']);
    expect(paths(fetchMock, 'comparison')).toEqual([
      '/reports/comparison?type=balance&from=2026-08&to=2026-08',
    ]);
    expect(allPaths(fetchMock).filter((path) => /^\/(cards|debts)/.test(path))).toEqual([]);
  });

  // CAMBIA con el paquete #134 (criteria/11-deuda-inicio-reportes.md, D1): antes «Deuda pendiente» no traía montos ni
  // consultas; ahora trae el total, «Tarjetas» y «Préstamos» de `GET /debt-summary` (una sola consulta). Los accesos
  // «Ver tarjetas» y «Ver préstamos» siguen. El detalle de las cifras está en home-debt.test.tsx.
  it('CA-RF20-20 «Deuda pendiente» trae los accesos «Tarjetas» y «Préstamos» y las cifras de una sola consulta', async () => {
    await openHome(MOBILE);

    expect(await screen.findByText('Deuda pendiente')).toBeOnTheScreen();
    await screen.findByText('Mercado');
    const inside = textsBetween('Deuda pendiente', 'Ahorro del mes');
    expect(inside).toEqual(expect.arrayContaining(['Tarjetas', 'Préstamos']));
    // El texto visible sale dos veces: la fila de la cifra y el acceso
    expect(screen.getAllByText('Tarjetas')).toHaveLength(2);
    expect(screen.getAllByText('Préstamos')).toHaveLength(2);
    expect(await screen.findByText('$ 7.850.000')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver tarjetas' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Ver préstamos' })).toBeOnTheScreen();
    // La deuda sale de una sola consulta: el Inicio no pide tarjetas ni préstamos para sumarlos (RNF-11)
    expect(paths(fetchMock, 'debt')).toEqual(['/debt-summary']);
    expect(allPaths(fetchMock).filter((path) => /^\/(cards|debts)/.test(path))).toEqual([]);
  });

  describe.each(WIDTHS)('en %s', (_name, width) => {
    it.each([
      ['Ver tarjetas', '/cards'],
      ['Ver préstamos', '/loans'],
    ])('CA-RF20-20 el acceso «%s» abre %s', async (name, path) => {
      await openHome(width);

      await fireEvent.press(await screen.findByRole('link', { name }));

      expect(route.path()).toBe(path);
    });

    it('CA-RF20-21 «Ver detalle ›» no se muestra', async () => {
      await openHome(width);
      await screen.findByText('Deuda pendiente');
      await screen.findByText('Mercado');

      expect(screen.queryByText(/Ver detalle|See details/)).toBeNull();
      expect(screen.queryByRole('link', { name: /detalle/i })).toBeNull();
    });

    it('CA-RF20-32 «Ver reportes detallados →» lleva a Reportes', async () => {
      await openHome(width);

      await fireEvent.press(await screen.findByRole('link', { name: 'Ver reportes detallados →' }));

      expect(route.path()).toBe('/reports');
      if (width === MOBILE)
        expect(screen.getByRole('tab', { name: 'Reportes', selected: true })).toBeOnTheScreen();
      else expect(screen.getByRole('link', { name: 'Reportes', selected: true })).toBeOnTheScreen();
    });
  });

  it.each([
    ['Ingreso', '+ Ingreso', 'INCOME'],
    ['Egreso', '− Egreso', 'EXPENSE'],
  ])(
    'CA-RF20-29 en móvil, el botón «%s» (%s) abre el registro con el tipo %s',
    async (name, visible, type) => {
      await openHome(MOBILE);
      await screen.findByText('Balance del mes');

      expect(screen.getByText(visible)).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name }));

      expect(route.path()).toBe('/new-transaction');
      expect(route.params().type).toBe(type);
      // Sin hoja intermedia
      expect(screen.queryByText('Registrar ingreso')).toBeNull();
      expect(screen.queryByText('Registrar egreso')).toBeNull();
    },
  );

  it.each([['Ingreso'], ['Egreso']])(
    'CA-RF20-30 dos toques seguidos en «%s» abren un solo registro',
    async (name) => {
      await openHome(MOBILE);
      const button = await screen.findByRole('button', { name });

      await pressTwice(button);

      expect(route.path()).toBe('/new-transaction');
      expect(screen.getAllByRole('button', { name: 'Cerrar' })).toHaveLength(1);
      await fireEvent.press(screen.getByRole('button', { name: 'Cerrar' }));
      expect(route.path()).toBe('/');
    },
  );

  it('CA-RF20-31 en escritorio el Inicio no repite «+ Ingreso» ni «− Egreso»: solo están los de la barra lateral', async () => {
    await openHome(DESKTOP);
    await screen.findByText('Balance del mes');
    await screen.findByText('Mercado');

    expect(screen.getAllByRole('button', { name: /Ingreso/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Egreso/ })).toHaveLength(1);
    expect(screen.getAllByText(/^\+ ?Ingreso$/)).toHaveLength(1);
    expect(screen.getAllByText(/^[−-] ?Egreso$/)).toHaveLength(1);
  });

  it('CA-RF20-55 en escritorio se ven las mismas tarjetas, con la barra lateral y sin la barra inferior', async () => {
    await openHome(DESKTOP);
    await screen.findByText('Mercado');

    const texts = textsInOrder();
    const order = [
      'Hola, Ana Prueba',
      'Septiembre 2026',
      'Balance del mes',
      'Ingresos',
      'Egresos',
      'Ahorro del mes',
      'Deuda pendiente',
      'Ver reportes detallados →',
      'Últimos movimientos',
    ].map((text) => texts.indexOf(text));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Las pestañas «Mes» | «Rango» van junto al selector (D16)
    expect(screen.getByRole('tab', { name: 'Mes', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Rango', selected: false })).toBeOnTheScreen();
    // Una sola navegación: la lateral, con «Inicio» marcado
    expect(screen.getByRole('link', { name: 'Inicio', selected: true })).toBeOnTheScreen();
    expect(barTabs()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Registrar movimiento' })).toBeNull();
  });

  it('CA-RF20-56 al cambiar el ancho de la ventana el Inicio conserva el mes elegido y los datos', async () => {
    await openHome(MOBILE);
    await screen.findByText('$ 1.250.000');
    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    await screen.findByText('$ 1.080.000');
    expect(barTabs()).toHaveLength(4);

    await resizeTo(DESKTOP);

    expect(await screen.findByRole('link', { name: 'Inicio', selected: true })).toBeOnTheScreen();
    expect(barTabs()).toHaveLength(0);
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(await screen.findByText('$ 1.080.000')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /Ingreso/ })).toHaveLength(1);

    await resizeTo(MOBILE);

    expect(await screen.findByRole('tab', { name: 'Inicio', selected: true })).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'Inicio' })).toBeNull();
    expect(screen.getByText('Agosto 2026')).toBeOnTheScreen();
    expect(await screen.findByText('$ 1.080.000')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ingreso' })).toBeOnTheScreen();
  });

  it('CA-RF20-57 en móvil el Inicio ya no trae la lista provisional ni el título «Aequo»', async () => {
    await openHome(MOBILE);
    await screen.findByText('Balance del mes');
    await screen.findByText('Mercado');

    [
      'Registrar ingreso',
      'Registrar egreso',
      'Movimientos',
      'Meta de ahorro',
      'Mis tarjetas',
      'Mis préstamos',
      'Presupuesto',
      'Ingresos recurrentes',
      'Seguridad social',
      'Mis categorías',
      'Mi perfil',
      'Aequo',
    ].forEach((text) => expect(screen.queryByText(text)).toBeNull());
    // Los únicos enlaces del contenido
    ['Ver tarjetas', 'Ver préstamos', 'Ver reportes detallados →', 'Ver todos'].forEach((name) =>
      expect(screen.getAllByRole('link', { name })).toHaveLength(1),
    );
    expect(screen.getAllByRole('link')).toHaveLength(4);
  });

  it('CA-RF20-57 en escritorio el Inicio ya no trae la lista provisional y «Aequo» sale una sola vez', async () => {
    await openHome(DESKTOP);
    await screen.findByText('Balance del mes');
    await screen.findByText('Mercado');

    ['Registrar ingreso', 'Registrar egreso', 'Mis tarjetas', 'Mis préstamos', 'Mi perfil'].forEach(
      (text) => expect(screen.queryByText(text)).toBeNull(),
    );
    expect(screen.getAllByText('Aequo')).toHaveLength(1);
    // Fuera de la barra lateral, los únicos enlaces son los del contenido del Inicio
    const sidebar =
      /^(?!(Inicio|Movimientos|Reportes|Categorías|Meta de ahorro|Tarjetas|Préstamos|Presupuesto|Ingresos recurrentes|Seguridad social)$)(?!.*Ver perfil)/;
    ['Ver tarjetas', 'Ver préstamos', 'Ver reportes detallados →', 'Ver todos'].forEach((name) =>
      expect(screen.getAllByRole('link', { name })).toHaveLength(1),
    );
    expect(screen.getAllByRole('link', { name: sidebar })).toHaveLength(4);
  });
});
