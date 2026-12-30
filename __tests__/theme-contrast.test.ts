import { chartColors } from '@/lib/utils/theme';

// Contraste del texto (criteria/03-contraste.md, CA-RNF06-01 a 06, issue #98): se leen los valores reales de
// `global.css` y de `chartColors`, sin dibujar pantallas, y se calcula la razón de contraste de WCAG.
const MINIMUM = 4.5;

type Rgb = [number, number, number];

/** «h s% l%» (los tokens de global.css) a RGB de 0 a 255, sin redondear. */
function hslToRgb(token: string): Rgb {
  const [h, s, l] = token.trim().split(/\s+/).map(parseFloat);
  const sat = s / 100;
  const light = l / 100;
  const chroma = (1 - Math.abs(2 * light - 1)) * sat;
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return (light - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [channel(0), channel(8), channel(4)];
}

/** «#RRGGBB» a RGB de 0 a 255. */
const hexToRgb = (hex: string): Rgb => {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as Rgb;
};

/** Luminancia relativa de WCAG. */
function luminance([r, g, b]: Rgb) {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** Razón de contraste de WCAG entre dos colores (de 1 a 21). */
function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// --- Los tokens de global.css, por modo ---

// Sin tipos de Node en este proyecto: se declara solo lo que se usa. Jest corre desde la raíz del proyecto.
const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, encoding: 'utf8') => string;
};
const css = readFileSync('global.css', 'utf8');

/** El texto entre la llave que abre en `from` y su llave de cierre. */
function blockAt(from: number) {
  const open = css.indexOf('{', from);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error('global.css: bloque sin cerrar');
}

const tokensOf = (block: string) =>
  Object.fromEntries(
    [...block.matchAll(/--([a-z-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );

const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const TOKENS = {
  light: tokensOf(blockAt(css.indexOf(':root'))),
  dark: tokensOf(blockAt(css.indexOf(':root', darkStart))),
};

const token = (mode: 'light' | 'dark', name: string) => {
  const value = TOKENS[mode][name];
  if (!value) throw new Error(`global.css no define --${name} en modo ${mode}`);
  return hslToRgb(value);
};

const ratio = (mode: 'light' | 'dark', text: string, surface: string) =>
  contrast(token(mode, text), token(mode, surface));

describe('Contraste del texto (AA, 4,5:1)', () => {
  it.each([['--background'], ['--card'], ['--muted']])(
    'CA-RNF06-01 en modo claro, --muted-foreground sobre %s llega a 4,5:1',
    (surface) => {
      expect(ratio('light', 'muted-foreground', surface.slice(2))).toBeGreaterThanOrEqual(MINIMUM);
    },
  );

  it.each([['--background'], ['--card'], ['--muted']])(
    'CA-RNF06-02 en modo oscuro, --muted-foreground sobre %s llega a 4,5:1',
    (surface) => {
      expect(ratio('dark', 'muted-foreground', surface.slice(2))).toBeGreaterThanOrEqual(MINIMUM);
    },
  );

  it.each(['light', 'dark'] as const)(
    'CA-RNF06-03 en modo %s, --foreground sobre --background llega a 4,5:1',
    (mode) => {
      expect(ratio(mode, 'foreground', 'background')).toBeGreaterThanOrEqual(MINIMUM);
    },
  );

  it.each(['light', 'dark'] as const)(
    'CA-RNF06-04 en modo %s, --primary-foreground sobre --primary llega a 4,5:1',
    (mode) => {
      expect(ratio(mode, 'primary-foreground', 'primary')).toBeGreaterThanOrEqual(MINIMUM);
    },
  );

  it.each(['light', 'dark'] as const)(
    'CA-RNF06-05 en modo %s, el texto de las gráficas sobre su fondo llega a 4,5:1',
    (mode) => {
      const colors = chartColors(mode);

      expect(
        contrast(hexToRgb(colors.secondaryText), hexToRgb(colors.background)),
      ).toBeGreaterThanOrEqual(MINIMUM);
    },
  );
});

// criteria/18-qa-findings.md, CA-RNF06-19 (#160): errores y «Eliminar» en rojo
describe('Contraste del rojo (AA, 4,5:1)', () => {
  it.each(
    (['light', 'dark'] as const).flatMap((mode) =>
      ['background', 'card', 'muted'].map((surface) => [mode, surface] as const),
    ),
  )('CA-RNF06-19 en modo %s, --destructive sobre --%s llega a 4,5:1', (mode, surface) => {
    expect(ratio(mode, 'destructive', surface)).toBeGreaterThanOrEqual(MINIMUM);
  });
});

describe('Calculadora de contraste de estas pruebas', () => {
  it('CA-RNF06-06 blanco contra negro da 21:1 y un color contra sí mismo 1:1', () => {
    expect(contrast([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(contrast([117, 123, 129], [117, 123, 129])).toBe(1);
  });

  it('CA-RNF06-06 un gris conocido da la razón conocida (#757B81 sobre blanco: 4,3:1, bajo el mínimo)', () => {
    expect(contrast(hexToRgb('#757B81'), hexToRgb('#FFFFFF'))).toBeCloseTo(4.28, 1);
    expect(contrast(hexToRgb('#757B81'), hexToRgb('#FFFFFF'))).toBeLessThan(MINIMUM);
  });

  it.each([
    ['0 0% 100%', [255, 255, 255]],
    ['0 0% 0%', [0, 0, 0]],
    ['0 100% 50%', [255, 0, 0]],
    ['120 100% 50%', [0, 255, 0]],
    ['240 100% 50%', [0, 0, 255]],
    ['0 0% 50%', [127.5, 127.5, 127.5]],
  ] as const)('CA-RNF06-06 el token «%s» es el RGB %j', (hsl, rgb) => {
    hslToRgb(hsl).forEach((value, i) => expect(value).toBeCloseTo(rgb[i], 5));
  });

  it('CA-RNF06-06 se leen los dos bloques de global.css: el claro y el oscuro son distintos', () => {
    expect(TOKENS.light.background).toBe('0 0% 100%');
    expect(TOKENS.dark.background).not.toBe(TOKENS.light.background);
    expect(TOKENS.dark['muted-foreground']).not.toBe(TOKENS.light['muted-foreground']);
  });
});
