import { CategoryList } from '@/components/categories/category-list';
import { MonthDetail } from '@/components/cards/month-detail';
import { LatestTransactions } from '@/components/home/latest-transactions';
import { PaymentMethodStep } from '@/components/register/payment-method-step';
import { TransactionRow } from '@/components/transactions/transaction-row';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { listCategories } from '@/lib/api/categories';
import type { ListedTransaction } from '@/lib/api/transactions';
import { render, screen } from '@testing-library/react-native';
import { classesOf, drawn } from './helpers/jsx-spy';

// Modo oscuro y botón «Eliminar» (criteria/18-qa-findings.md, CA-RNF05-191, CA-RNF06-20 y 21, issue #160). Jest no
// pinta: los colores salen de `global.css` y de las clases que la app le da a cada elemento.
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/api/categories', () => ({ listCategories: jest.fn() }));

const { readFileSync } = jest.requireActual('fs') as {
  readFileSync: (path: string, encoding: 'utf8') => string;
};
const css = readFileSync('global.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const html = readFileSync('app/+html.tsx', 'utf8');
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const BLOCKS = { light: css.slice(0, darkStart), dark: css.slice(darkStart) };

type Mode = keyof typeof BLOCKS;
type Rgb = number[];

function token(mode: Mode, name: string): Rgb {
  if (name === 'white') return [255, 255, 255];
  const found = BLOCKS[mode].match(new RegExp(`--${name}:\\s*([\\d.]+) ([\\d.]+)% ([\\d.]+)%`));
  if (!found) throw new Error(`global.css no define --${name} en modo ${mode}`);
  const [h, s, l] = [Number(found[1]), Number(found[2]) / 100, Number(found[3]) / 100];
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return (l - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  });
}

const luminance = (rgb: Rgb) =>
  rgb
    .map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);

const contrast = (a: Rgb, b: Rgb) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** El color de fondo que dan las clases en ese modo, ya mezclado con lo que hay debajo (`bg-x/60`). */
function background(classes: string[], mode: Mode, under: string): Rgb {
  const pick = (prefix: string) =>
    classes
      .map((name) => name.match(new RegExp(`^${prefix}bg-([a-z-]+?)(?:\\/(\\d+))?$`)))
      .filter(Boolean)
      .at(-1);
  const found = (mode === 'dark' && pick('dark:')) || pick('');
  if (!found) throw new Error(`Sin color de fondo en: ${classes.join(' ')}`);
  const alpha = Number(found[2] ?? 100) / 100;
  const base = token(mode, under);
  return token(mode, found[1]).map((v, i) => v * alpha + base[i] * (1 - alpha));
}

describe('Barra de desplazamiento', () => {
  it('CA-RNF05-191 la web declara `color-scheme` claro y oscuro', () => {
    const declared = (block: string) =>
      block.match(/(?<!prefers-)color-scheme:\s*([a-z ]+)/)?.[1].trim() ?? '';
    const inCss =
      declared(BLOCKS.light) === 'light dark' ||
      (declared(BLOCKS.light) === 'light' && declared(BLOCKS.dark) === 'dark');
    const inHtml = /name="color-scheme"\s+content="(light dark|dark light)"/.test(html);

    expect(inCss || inHtml).toBe(true);
  });
});

describe('Botón «Eliminar»', () => {
  it.each(
    (['light', 'dark'] as const).flatMap((mode) =>
      ['background', 'card'].map((surface) => [mode, surface] as const),
    ),
  )('CA-RNF06-20 en modo %s sobre --%s, su texto llega a 4,5:1', async (mode, surface) => {
    drawn.length = 0;
    await render(
      <Button variant="destructive">
        <Text>Eliminar</Text>
      </Button>,
    );
    const button = classesOf(drawn.filter((p) => p.role === 'button' && p.className).at(-1));
    const label = classesOf(drawn.filter((p) => p.children === 'Eliminar').at(-1));
    const tone = label.map((name) => name.match(/^text-(white|[a-z-]+foreground)$/)?.[1]);
    const text = token(mode, tone.filter(Boolean).at(-1)!);

    expect(contrast(text, background(button, mode, surface))).toBeGreaterThanOrEqual(4.5);
  });
});

/** Los círculos decorativos dibujados: redondos, de tamaño fijo y sin nada dentro. */
const circles = () =>
  drawn
    .filter((p) => !p.children)
    .map((p) => classesOf(p))
    .filter((c) => c.includes('rounded-full') && c.some((name) => /^size-\d+$/.test(name)));

const movement: ListedTransaction = {
  id: 't1',
  type: 'EXPENSE',
  amount: 45000,
  date: '2026-12-18',
  categoryId: 'c1',
  category: {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE',
    isDefault: true,
    systemKey: 'FOOD',
    icon: 'TAG' as const,
  },
  paymentMethod: 'CASH',
  description: 'Almuerzo',
  flowType: 'REGULAR',
  createdAt: '2026-12-18T15:00:00.000Z',
};

const noop = () => {};

const ROWS: [string, () => React.ReactElement, RegExp][] = [
  ['movimientos', () => <TransactionRow item={movement} />, /Almuerzo/],
  [
    'últimos movimientos',
    () => (
      <LatestTransactions
        source={{
          loading: false,
          failure: null,
          reload: noop,
          data: { items: [movement], nextCursor: null },
        }}
      />
    ),
    /Almuerzo/,
  ],
  [
    'métodos de pago',
    () => <PaymentMethodStep type="EXPENSE" onSelect={noop} onBack={noop} />,
    /Efectivo/,
  ],
  ['categorías', () => <CategoryList type="EXPENSE" onSelect={noop} />, /Alimentación/],
  [
    'cuotas del mes',
    () => (
      <MonthDetail
        projection={
          {
            month: '2026-12',
            total: 100,
            installments: 100,
            fixedCharges: 0,
            paid: 0,
            difference: 100,
            outstandingBalance: 0,
            projection: [],
            details: [
              {
                purchaseId: 'p1',
                description: 'Nevera',
                installment: 100,
                installmentNumber: 1,
                totalInstallments: 3,
              },
            ],
          } as any
        }
      />
    ),
    /Nevera/,
  ],
];

describe('Círculos de categoría en modo oscuro', () => {
  it.each(ROWS)(
    'CA-RNF06-21 en las filas de %s el círculo se ve sobre la tarjeta tanto como en claro',
    async (_where, row, content) => {
      jest.mocked(listCategories).mockResolvedValue([movement.category] as any);
      drawn.length = 0;
      await render(row());
      expect((await screen.findAllByText(content)).length).toBeGreaterThan(0);

      for (const classes of circles()) {
        const visibility = (mode: Mode) =>
          contrast(background(classes, mode, 'card'), token(mode, 'card'));
        expect(visibility('dark')).toBeGreaterThanOrEqual(1.1);
      }
    },
  );
});
