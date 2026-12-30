import { fireEvent, screen, within } from 'expo-router/testing-library';
import {
  BAR_TAB_NAME,
  DESKTOP,
  MOBILE,
  mockBackend,
  openApp,
  openMoreSheet,
  resetApp,
  route,
  SIDEBAR_SECTIONS,
} from './helpers/navigation';

// Íconos de las barras y de la hoja «Más» (criteria/03-navegacion.md, CA-RNF05-48 a 54, issue #97). Con la app real; los
// íconos son decorativos (ocultos a accesibilidad), así que se buscan por su testID `icon-<nombre>` incluyendo los
// ocultos. El color y el aspecto no se prueban.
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

const HIDDEN = { includeHiddenElements: true };

/** Los íconos que hay dentro de un elemento (aunque estén ocultos a la accesibilidad). */
const iconsIn = (element: Parameters<typeof within>[0]) =>
  within(element)
    .queryAllByTestId(/^icon-/, HIDDEN)
    .map((icon) => icon.props.testID as string);

const ALL_ICONS = [
  'home',
  'activity',
  'plus',
  'reports',
  'more',
  'categories',
  'savings',
  'cards',
  'loans',
  'budget',
  'recurring',
  'contributions',
];

const TABS: [string, string][] = [
  ['Inicio', 'icon-home'],
  ['Movim.', 'icon-activity'],
  ['Reportes', 'icon-reports'],
  ['Más', 'icon-more'],
];

const SIDEBAR: [string, string][] = [
  ['Inicio', 'icon-home'],
  ['Movimientos', 'icon-activity'],
  ['Reportes', 'icon-reports'],
  ['Categorías', 'icon-categories'],
  ['Meta de ahorro', 'icon-savings'],
  ['Tarjetas', 'icon-cards'],
  ['Préstamos', 'icon-loans'],
  ['Presupuesto', 'icon-budget'],
  ['Ingresos recurrentes', 'icon-recurring'],
  ['Seguridad social', 'icon-contributions'],
];

const SHEET_ROWS: [string, string][] = [
  ['Mis tarjetas', 'icon-cards'],
  ['Mis préstamos', 'icon-loans'],
  ['Presupuesto', 'icon-budget'],
  ['Meta de ahorro', 'icon-savings'],
  ['Mis categorías', 'icon-categories'],
  ['Ingresos recurrentes', 'icon-recurring'],
  ['Seguridad social', 'icon-contributions'],
];

describe('Íconos de las barras', () => {
  beforeEach(() => {
    resetApp();
    jest.clearAllMocks();
    mockBackend(fetchMock);
  });

  it.each(TABS)(
    'CA-RNF05-48 en móvil la pestaña «%s» lleva el ícono %s, uno solo, y su etiqueta sigue visible',
    async (name, icon) => {
      await openApp('/', { width: MOBILE });

      const tab = await screen.findByRole('tab', { name });

      expect(iconsIn(tab)).toEqual([icon]);
      expect(within(tab).getByText(name)).toBeOnTheScreen();
    },
  );

  it('CA-RNF05-49 en móvil el botón central lleva el ícono «+» y ya no hay un «+» de texto en la barra', async () => {
    await openApp('/', { width: MOBILE });

    const plus = await screen.findByRole('button', { name: 'Registrar movimiento' });

    expect(iconsIn(plus)).toEqual(['icon-plus']);
    expect(within(plus).queryByText('+')).toBeNull();
    expect(screen.queryByText('+')).toBeNull();
  });

  it('CA-RNF05-50 en móvil los nombres, el orden y la selección de la barra no cambian, y cada pestaña conserva su ícono', async () => {
    await openApp('/', { width: MOBILE });
    await screen.findByRole('tab', { name: 'Inicio' });

    expect(
      screen.getAllByRole('tab', { name: BAR_TAB_NAME }).map((tab) => tab.props.accessibilityLabel),
    ).toEqual(['Inicio', 'Movim.', 'Reportes', 'Más']);
    expect(screen.getByRole('tab', { name: 'Inicio', selected: true })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Movim.', selected: true })).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Movim.' }));

    expect(route.path()).toBe('/transactions');
    const activity = await screen.findByRole('tab', { name: 'Movim.', selected: true });
    expect(iconsIn(activity)).toEqual(['icon-activity']);
    const home = screen.getByRole('tab', { name: 'Inicio', selected: false });
    expect(iconsIn(home)).toEqual(['icon-home']);
  });

  it.each(SIDEBAR)(
    'CA-RNF05-51 en escritorio el enlace «%s» lleva el ícono %s, uno solo',
    async (name, icon) => {
      await openApp('/', { width: DESKTOP });

      const link = await screen.findByRole('link', { name });

      expect(iconsIn(link)).toEqual([icon]);
      expect(within(link).getByText(name)).toBeOnTheScreen();
    },
  );

  it('CA-RNF05-51 en escritorio las diez secciones siguen en el mismo orden', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Inicio' });

    const links = screen.getAllByRole('link', {
      name: new RegExp(`^(${SIDEBAR_SECTIONS.join('|')})$`),
    });

    expect(links.map((link) => link.props.accessibilityLabel)).toEqual([...SIDEBAR_SECTIONS]);
    expect(links.map((link) => iconsIn(link)[0])).toEqual(SIDEBAR.map(([, icon]) => icon));
  });

  it('CA-RNF05-52 en escritorio «Ingreso», «Egreso», el usuario y «Cerrar sesión» no llevan ícono y no hay íconos de la barra inferior', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Inicio' });

    [
      screen.getByRole('button', { name: /Ingreso/ }),
      screen.getByRole('button', { name: /Egreso/ }),
      screen.getByRole('link', { name: /Ver perfil/ }),
      screen.getByRole('button', { name: 'Cerrar sesión' }),
    ].forEach((element) => expect(iconsIn(element)).toEqual([]));
    expect(screen.queryByTestId('icon-plus', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('icon-more', HIDDEN)).toBeNull();
    // Cada ícono de sección sale una sola vez (el contenido puede tener los suyos, como las flechas del mes)
    const sections = SIDEBAR.map(([, icon]) => icon);
    expect(
      screen
        .queryAllByTestId(/^icon-/, HIDDEN)
        .map((icon) => icon.props.testID as string)
        .filter((id) => sections.includes(id)),
    ).toEqual(sections);
  });

  it.each(SHEET_ROWS)(
    'CA-RNF05-53 en la hoja «Más» la fila «%s» lleva el ícono %s, uno solo, con su título y su subtítulo',
    async (title, icon) => {
      await openApp('/', { width: MOBILE });
      await openMoreSheet();

      const row = screen.getByRole('link', { name: new RegExp(`^${title}`) });

      expect(iconsIn(row)).toEqual([icon]);
      expect(within(row).getByText(title)).toBeOnTheScreen();
    },
  );

  it('CA-RNF05-53 en la hoja «Más» «Cerrar sesión» y «Cerrar» no llevan ícono, el perfil solo su flecha y la fila lleva a su pantalla', async () => {
    await openApp('/', { width: MOBILE });
    await openMoreSheet();

    expect(iconsIn(screen.getByRole('link', { name: /Ver perfil/ }))).toHaveLength(1);
    [
      screen.getByRole('button', { name: 'Cerrar sesión' }),
      screen.getByRole('button', { name: 'Cerrar' }),
    ].forEach((element) => expect(iconsIn(element)).toEqual([]));

    await fireEvent.press(screen.getByRole('link', { name: /^Mis tarjetas/ }));

    expect(route.path()).toBe('/cards');
  });

  it('CA-RNF05-54 en móvil con la hoja «Más» abierta los íconos están ocultos a la accesibilidad y los nombres no cambian', async () => {
    await openApp('/', { width: MOBILE });
    await openMoreSheet();

    ALL_ICONS.forEach((name) => {
      const icon = `icon-${name}`;
      // Ninguno es visible para la accesibilidad (con los ocultos sí están, más abajo)
      expect(screen.queryByTestId(icon)).toBeNull();
    });
    // 4 pestañas con ícono, el «+» central y las 7 filas de la hoja
    const own = ALL_ICONS.map((name) => `icon-${name}`);
    expect(
      screen
        .getAllByTestId(/^icon-/, HIDDEN)
        .filter((icon) => own.includes(icon.props.testID as string)),
    ).toHaveLength(12);
    expect(screen.getByRole('tab', { name: 'Inicio' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Más' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Registrar movimiento' })).toBeOnTheScreen();
    SHEET_ROWS.forEach(([title]) =>
      expect(screen.getByRole('link', { name: new RegExp(`^${title}`) })).toBeOnTheScreen(),
    );
  });

  it('CA-RNF05-54 en escritorio los íconos están ocultos a la accesibilidad y los enlaces conservan su nombre', async () => {
    await openApp('/', { width: DESKTOP });
    await screen.findByRole('link', { name: 'Inicio' });

    SIDEBAR.forEach(([name, icon]) => {
      expect(screen.queryByTestId(icon)).toBeNull();
      expect(screen.getByRole('link', { name })).toBeOnTheScreen();
    });
    const sections = SIDEBAR.map(([, icon]) => icon);
    expect(
      screen
        .getAllByTestId(/^icon-/, HIDDEN)
        .filter((icon) => sections.includes(icon.props.testID as string)),
    ).toHaveLength(SIDEBAR.length);
  });
});
