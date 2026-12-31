// Tiene que ir primero: deja ver las clases que solo se ponen en la web
import './helpers/web-classes';
import { Sidebar } from '@/components/navigation/sidebar';
import { render } from '@testing-library/react-native';
import { classesOf, drawn } from './helpers/jsx-spy';
import { SIDEBAR_SECTIONS } from './helpers/navigation';

// Colores y estados de la barra lateral de escritorio (criteria/21-sidebar-colors.md, #169). Jest no pinta: los colores
// salen de las clases que la app le da a cada elemento, resueltas con `tailwind.config.js` y `global.css`. Así no
// importa cómo se llamen las variables del tema.
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);
let mockScheme: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/reports',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/session/firebase', () => ({ auth: {} }));
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({
    session: { user: { name: 'Ana Prueba', email: 'ana@correo.com' } },
    signOut: jest.fn(),
  }),
}));

type Mode = 'light' | 'dark';
type State = 'rest' | 'hover' | 'active' | 'focus';
type Rgb = number[];
type Props = Record<string, any>;

const GRAPHITE = '#262B32';
const BLACK = '#090C11';
const YELLOW = '#FFD300';
const WHITE = '#FFFFFF';

const CURRENT = 'Reportes';
const OTHER_SECTIONS = SIDEBAR_SECTIONS.filter((name) => name !== CURRENT);

// --- El tema: los colores de tailwind.config.js y sus variables de global.css ---

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, encoding: 'utf8') => string;
};
const css = readFileSync('global.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const variables = (block: string) =>
  Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, n, v]) => [n, v]));
const LIGHT = variables(css.slice(0, darkStart));
const VARIABLES = { light: LIGHT, dark: { ...LIGHT, ...variables(css.slice(darkStart)) } };

const theme = require('../tailwind.config.js').theme;

function flatten(colors: Record<string, any> = {}, prefix = ''): Record<string, string> {
  return Object.entries(colors).reduce((all, [key, value]) => {
    const name = key === 'DEFAULT' ? prefix : prefix ? `${prefix}-${key}` : key;
    return { ...all, ...(typeof value === 'string' ? { [name]: value } : flatten(value, name)) };
  }, {});
}

const COLORS: Record<string, string> = {
  white: WHITE,
  black: '#000000',
  ...flatten(theme.colors),
  ...flatten(theme.extend?.colors),
};

const fromHex = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: Rgb) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

function themeColor(name: string, mode: Mode): Rgb {
  const value = COLORS[name];
  if (value.startsWith('#')) return fromHex(value);
  const variable = value.match(/var\(--([\w-]+)\)/)![1];
  const [h, s, l] = VARIABLES[mode][variable].trim().split(/\s+/).map(parseFloat);
  const chroma = (1 - Math.abs(2 * (l / 100) - 1)) * (s / 100);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return (l / 100 - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  });
}

/** «#262B32» con la tolerancia del redondeo de HSL. */
const expectColor = (rgb: Rgb | undefined, hex: string, what: string) => {
  const near = rgb && fromHex(hex).every((v, i) => Math.abs(v - rgb[i]) <= 1.5);
  expect(`${what}: ${near ? hex : rgb ? toHex(rgb) : 'sin color'}`).toBe(`${what}: ${hex}`);
};

const luminance = (rgb: Rgb) =>
  rgb
    .map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

const contrast = (a: Rgb, b: Rgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

// --- Las clases que valen en cada modo y estado ---

const STATE_PREFIXES: Record<State, string[]> = {
  rest: [],
  hover: ['hover', 'group-hover'],
  active: ['active', 'group-active'],
  focus: ['focus', 'focus-visible', 'group-focus', 'group-focus-visible'],
};

/** Las utilidades que aplican, de menor a mayor prioridad (la última gana, como en CSS). */
function utilities(props: Props, mode: Mode, state: State): string[] {
  return classesOf(props)
    .flatMap((name, order) => {
      const prefixes = name.split(':');
      const utility = prefixes.pop()!;
      const dark = prefixes.includes('dark');
      const stateful = prefixes.some((p) => STATE_PREFIXES[state].includes(p));
      const applies = prefixes.every(
        (p) =>
          p === 'web' || (p === 'dark' && mode === 'dark') || STATE_PREFIXES[state].includes(p),
      );
      return applies ? [{ utility, rank: (stateful ? 2 : 0) + (dark ? 1 : 0), order }] : [];
    })
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((entry) => entry.utility);
}

/** El color de `bg-`, `text-`, `border-`... ya mezclado con lo que hay debajo; `undefined` si no pinta nada. */
function color(
  props: Props,
  kind: string,
  mode: Mode,
  state: State,
  under: Rgb = [0, 0, 0],
): Rgb | undefined {
  const found = utilities(props, mode, state)
    .map((utility) => utility.match(new RegExp(`^${kind}-(\\[.+\\]|[a-z-]+)(?:/(\\d+))?$`)))
    .filter((m) => m && (m[1] in COLORS || m[1] === 'transparent' || /^\[(#|rgb|hsl)/.test(m[1])))
    .at(-1);
  if (!found || found[1] === 'transparent') return undefined;
  if (found[1].startsWith('[')) throw new Error(`Color suelto, fuera del tema: ${found[0]}`);
  const alpha = Number(found[2] ?? 100) / 100;
  return themeColor(found[1], mode).map((v, i) => v * alpha + under[i] * (1 - alpha));
}

// --- Los elementos de la barra ---

/** ¿Hay dentro de estas propiedades un elemento cuyo contenido es ese texto? */
const contains = (props: Props | undefined, text: string): boolean =>
  [props?.children]
    .flat(Infinity)
    .some((child: any) => child === text || (child?.props && contains(child.props, text)));

const found = (props: Props | undefined, what: string): Props => {
  if (!props) throw new Error(`No se dibujó: ${what}`);
  return props;
};

const textOf = (text: string) =>
  found(drawn.filter((p) => p.children === text && p.className).at(-1), `el texto «${text}»`);

const section = (name: string) =>
  found(
    drawn.filter((p) => p.accessibilityLabel === name && p.className).at(-1),
    `la sección «${name}»`,
  );

const button = (text: string) =>
  found(
    drawn.filter((p) => p.role === 'button' && p.className && contains(p, text)).at(-1),
    `el botón «${text}»`,
  );

const profileRow = () =>
  found(
    drawn.find((p) => p.children !== 'Ver perfil' && p.className && contains(p, 'Ver perfil')),
    'la fila «Ver perfil»',
  );

/** El fondo de la barra: el del contenedor que lleva el logo. */
function barColor(mode: Mode): Rgb {
  const bar = drawn
    .filter((p) => p.children !== 'Aequo' && contains(p, 'Aequo') && color(p, 'bg', mode, 'rest'))
    .at(-1);
  return color(found(bar, 'la barra con fondo'), 'bg', mode, 'rest')!;
}

type Control = { name: string; box: () => Props; texts: string[] };

const sectionControl = (name: string): Control => ({
  name,
  box: () => section(name),
  texts: [name],
});
const INCOME: Control = {
  name: '+ Ingreso',
  box: () => button('+ Ingreso'),
  texts: ['+ Ingreso'],
};
const EXPENSE: Control = {
  name: '− Egreso',
  box: () => button('− Egreso'),
  texts: ['− Egreso'],
};
const PROFILE: Control = {
  name: 'Ver perfil',
  box: profileRow,
  texts: ['Ana Prueba', 'Ver perfil'],
};
const SIGN_OUT: Control = {
  name: 'Cerrar sesión',
  box: () => button('Cerrar sesión'),
  texts: ['Cerrar sesión'],
};

/** Los controles que se apoyan sobre el grafito (sin relleno propio). */
const PLAIN = [...OTHER_SECTIONS.map(sectionControl), PROFILE, SIGN_OUT];

/** El fondo que se ve en el control: el suyo o, si no pinta, el de la barra. */
const fill = (control: Control, mode: Mode, state: State) =>
  color(control.box(), 'bg', mode, state, barColor(mode)) ?? barColor(mode);

/** El color de cada texto del control, con su nombre para que el fallo diga cuál es. */
const inks = (control: Control, mode: Mode, state: State) =>
  control.texts.map((text) => ({
    text,
    ink: color(textOf(text), 'text', mode, state, fill(control, mode, state))!,
  }));

function expectReadable(control: Control, mode: Mode, state: State) {
  for (const { text, ink } of inks(control, mode, state)) {
    const ratio = contrast(ink, fill(control, mode, state));
    expect({ text, readable: ratio >= 4.5 }).toEqual({ text, readable: true });
  }
}

/** Gris (sin tinte marcado) y más claro que `than`. */
function expectLighterGray(rgb: Rgb, than: Rgb, what: string) {
  expect({
    what,
    color: toHex(rgb),
    gray: Math.max(...rgb) - Math.min(...rgb) <= 30,
    lighter: luminance(rgb) > luminance(than),
  }).toEqual({ what, color: toHex(rgb), gray: true, lighter: true });
}

/** Los colores con los que se pintó el ícono. */
function iconColors(icon: string): string[] {
  const props = found(
    drawn.filter((p) => p.testID === `icon-${icon}` && p.stroke).at(-1),
    `el ícono ${icon}`,
  );
  return [props.stroke, props.color].map((c) => String(c).toUpperCase());
}

const ICONS: Record<(typeof SIDEBAR_SECTIONS)[number], string> = {
  Inicio: 'home',
  Movimientos: 'activity',
  Reportes: 'reports',
  Categorías: 'categories',
  'Meta de ahorro': 'savings',
  Tarjetas: 'cards',
  Préstamos: 'loans',
  Presupuesto: 'budget',
  'Ingresos recurrentes': 'recurring',
  'Seguridad social': 'contributions',
};

/** El borde que se ve en ese estado: borde, anillo o contorno, con grosor y color. */
function outlineColors(props: Props, mode: Mode, state: State): string[] {
  const applied = utilities(props, mode, state);
  return ['border', 'ring', 'outline'].flatMap((kind) => {
    const width = new RegExp(`^${kind}(-[1-9]\\d*|-\\[\\d+px\\])?$`);
    const rgb = color(props, kind, mode, state);
    return rgb && applied.some((u) => width.test(u)) ? [toHex(rgb)] : [];
  });
}

const hasOutline = (color: string, props: Props, mode: Mode, state: State) =>
  outlineColors(props, mode, state).some((hex) =>
    fromHex(color).every((v, i) => Math.abs(v - fromHex(hex)[i]) <= 1.5),
  );

describe.each(['light', 'dark'] as const)('Barra lateral en tema %s', (mode) => {
  beforeEach(async () => {
    mockScheme = mode;
    drawn.length = 0;
    await render(<Sidebar />);
  });

  it('CA-RNF05-195 el fondo es grafito (#262B32) y los textos e íconos son blancos', () => {
    expectColor(barColor(mode), GRAPHITE, 'barra');

    for (const control of [...OTHER_SECTIONS.map(sectionControl), PROFILE, SIGN_OUT]) {
      expectColor(fill(control, mode, 'rest'), GRAPHITE, `fondo de ${control.name}`);
      for (const { text, ink } of inks(control, mode, 'rest')) expectColor(ink, WHITE, text);
    }
    expectColor(color(textOf('Aequo'), 'text', mode, 'rest'), WHITE, 'logo');
    for (const name of OTHER_SECTIONS) {
      expect([name, ...iconColors(ICONS[name])]).toEqual([name, WHITE, WHITE]);
    }

    const source = readFileSync('components/navigation/sidebar.tsx', 'utf8');
    expect(source.match(/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(/gi)).toBeNull();
  });

  it('CA-RNF05-196 entre las secciones solo la actual va en amarillo, con texto e ícono #090C11', () => {
    const current = sectionControl(CURRENT);

    expectColor(fill(current, mode, 'rest'), YELLOW, 'fondo de la actual');
    expectColor(inks(current, mode, 'rest')[0].ink, BLACK, 'texto de la actual');
    expect(iconColors(ICONS[CURRENT])).toEqual([BLACK, BLACK]);
    for (const name of OTHER_SECTIONS) {
      expectColor(fill(sectionControl(name), mode, 'rest'), GRAPHITE, `fondo de ${name}`);
    }
  });

  it('CA-RNF05-197 «+ Ingreso» es blanco relleno y «− Egreso» amarillo relleno', () => {
    expectColor(fill(INCOME, mode, 'rest'), WHITE, 'fondo de + Ingreso');
    expectColor(inks(INCOME, mode, 'rest')[0].ink, BLACK, 'texto de + Ingreso');

    expectColor(fill(EXPENSE, mode, 'rest'), YELLOW, 'fondo de − Egreso');
    expectColor(inks(EXPENSE, mode, 'rest')[0].ink, BLACK, 'texto de − Egreso');
  });

  it('CA-RNF05-198 con el cursor encima el fondo es un gris algo más claro que la barra', () => {
    expectColor(barColor(mode), GRAPHITE, 'barra');

    for (const control of PLAIN) {
      expectLighterGray(fill(control, mode, 'hover'), barColor(mode), control.name);
      expectReadable(control, mode, 'hover');
    }
  });

  it('CA-RNF05-199 al pulsar el fondo es un poco más claro que con el cursor encima', () => {
    expectColor(barColor(mode), GRAPHITE, 'barra');

    for (const control of PLAIN) {
      expectLighterGray(fill(control, mode, 'active'), fill(control, mode, 'hover'), control.name);
      expectReadable(control, mode, 'active');
    }
  });

  it('CA-RNF05-200 con el foco de teclado aparece un borde amarillo', () => {
    expectColor(barColor(mode), GRAPHITE, 'barra');

    for (const control of [...PLAIN, INCOME]) {
      const name = control.name;
      expect({
        name,
        atRest: hasOutline(YELLOW, control.box(), mode, 'rest'),
        focused: hasOutline(YELLOW, control.box(), mode, 'focus'),
      }).toEqual({ name, atRest: false, focused: true });
      expectReadable(control, mode, 'focus');
    }
  });

  it.each(['hover', 'active'] as const)(
    'CA-RNF05-201 la pantalla actual sigue amarilla en estado %s',
    (state) => {
      const current = sectionControl(CURRENT);

      expectColor(fill(current, mode, state), YELLOW, 'fondo de la actual');
      expectColor(inks(current, mode, state)[0].ink, BLACK, 'texto de la actual');
    },
  );

  it.each(['hover', 'active'] as const)(
    'CA-RNF05-202 «+ Ingreso» en estado %s cambia de tono, sigue claro y se lee',
    (state) => {
      expectColor(barColor(mode), GRAPHITE, 'barra');

      expect(toHex(fill(INCOME, mode, state))).not.toBe(toHex(fill(INCOME, mode, 'rest')));
      expect(contrast(fill(INCOME, mode, state), barColor(mode))).toBeGreaterThanOrEqual(4.5);
      expectReadable(INCOME, mode, state);
    },
  );

  it.each([sectionControl(CURRENT), EXPENSE])(
    'CA-RNF05-203 $name, amarillo, lleva borde de foco blanco y no amarillo',
    (control) => {
      expect({
        whiteAtRest: hasOutline(WHITE, control.box(), mode, 'rest'),
        yellowAtRest: hasOutline(YELLOW, control.box(), mode, 'rest'),
        whiteFocused: hasOutline(WHITE, control.box(), mode, 'focus'),
        yellowFocused: hasOutline(YELLOW, control.box(), mode, 'focus'),
      }).toEqual({
        whiteAtRest: false,
        yellowAtRest: false,
        whiteFocused: true,
        yellowFocused: false,
      });
      expectColor(fill(control, mode, 'focus'), YELLOW, `fondo de ${control.name}`);
      expectColor(inks(control, mode, 'focus')[0].ink, BLACK, `texto de ${control.name}`);
    },
  );

  it.each(['hover', 'active'] as const)(
    'CA-RNF05-204 «− Egreso» en estado %s es el mismo amarillo atenuado y se lee',
    (state) => {
      expectColor(barColor(mode), GRAPHITE, 'barra');
      const bar = barColor(mode);
      const dimmed = fill(EXPENSE, mode, state);
      // Cuánto amarillo queda sobre lo que hay debajo (1 = sin atenuar)
      const alpha = (dimmed[0] - bar[0]) / (fromHex(YELLOW)[0] - bar[0]);
      const mix = fromHex(YELLOW).map((v, i) => v * alpha + bar[i] * (1 - alpha));

      expect(alpha).toBeGreaterThanOrEqual(0.6);
      expect(alpha).toBeLessThan(0.99);
      expectColor(dimmed, toHex(mix), 'amarillo atenuado');
      expectReadable(EXPENSE, mode, state);
    },
  );
});
