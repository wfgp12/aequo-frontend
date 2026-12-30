// Tiene que ir primero: pone el DOM antes de que se cargue react-dom
import './helpers/dom';
import { ChartBars } from '@/components/charts/chart-bars';
import { act } from 'react';

// El valor sobre cada barra se lee entero (criteria/18-qa-findings.md, CA-RF17-41, issue #160). Con la gráfica y la
// librería reales en react-native-web: jsdom no mide, así que se calcula con los anchos que declara cada caja cuánto
// sitio le queda al texto y se compara con lo que ocupa el monto escrito.
jest.mock('react-native', () => ({
  ...require('react-native-web'),
  TurboModuleRegistry: { get: () => null },
  NativeComponentRegistry: { get: () => 'div' },
  codegenNativeComponent: () => 'div',
  codegenNativeCommands: () => ({}),
}));
// Sin NativeWind: su versión nativa no convive con react-native-web
jest.mock('nativewind/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('nativewind/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('nativewind', () => ({
  useColorScheme: () => ({ colorScheme: 'light' }),
  cssInterop: () => undefined,
}));
jest.mock('@/components/ui/text', () => ({ Text: require('react-native-web').Text }));
// Las piezas de dibujo (SVG y degradado) no hacen falta para medir las cajas
jest.mock('react-native-svg', () => {
  const Nothing = () => null;
  return new Proxy(
    { __esModule: true, default: Nothing },
    { get: (target: any, key) => (key in target ? target[key] : Nothing) },
  );
});
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children }: { children?: React.ReactNode }) => children ?? null,
}));

type Root = { render: (node: React.ReactNode) => void; unmount: () => void };
const { createRoot } = require('react-dom/client') as { createRoot: (node: Element) => Root };
let root: Root | undefined;

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  jest.useRealTimers();
});

/** Dibuja la gráfica de Reportes en una tarjeta que le deja `inner` px. */
async function draw(window_: number, inner: number, income: number, expenses: number) {
  for (const [key, value] of [
    ['clientWidth', window_],
    ['clientHeight', 800],
  ] as const) {
    Object.defineProperty(document.documentElement, key, { configurable: true, value });
  }
  window.dispatchEvent(new window.Event('resize'));
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root!.render(
      <ChartBars
        description="Ingresos y egresos"
        marginExtra={window_ - 48 - inner}
        data={[
          { label: 'Ingresos', value: income },
          { label: 'Egresos', value: expenses },
        ]}
      />,
    ),
  );
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
}

/** Lo que ocupa un monto a ese tamaño de letra: cifras y «$» 0,55 em; los puntos, 0,27 em. */
const textWidth = (text: string, size: number) =>
  [...text].reduce((sum, char) => sum + (char === '.' ? 0.27 : 0.55) * size, 0);

const px = (value: string) => (value.endsWith('px') ? parseFloat(value) : undefined);

/** El sitio que tiene un texto: su ancho, sin pasar el de la caja si su máximo es «100%». */
function room(element: Element): number {
  const style = window.getComputedStyle(element);
  const parent = element.parentElement ? room(element.parentElement) : Infinity;
  const nowrap = style.whiteSpace === 'nowrap' || style.whiteSpace === 'pre';
  // En una línea, sin recorte ni máximo, el texto se ve aunque se salga de su caja
  const free = nowrap && style.overflow !== 'hidden' && !style.maxWidth ? Infinity : parent;
  let width = px(style.width) ?? free;
  if (style.maxWidth === '100%') width = Math.min(width, parent);
  width = Math.min(width, px(style.maxWidth) ?? Infinity);
  return Math.max(width, px(style.minWidth) ?? 0);
}

/** El elemento que lleva ese monto sobre una barra (no la marca del eje, que puede repetirlo). */
function valueAbove(text: string) {
  const found = [...document.querySelectorAll('[dir="auto"], div, span')].filter(
    (element) => element.childElementCount === 0 && element.textContent === text,
  );
  expect(found.length).toBeGreaterThan(0);
  return found;
}

describe('Gráfica de barras: el valor sobre la barra', () => {
  it.each([
    ['$12.856.801', 'móvil', 375, 301, 12856801],
    ['$1.000.000.356.800', 'móvil', 375, 301, 1000000356800],
    ['$1.000.000.356.800', 'escritorio', 1280, 442, 1000000356800],
  ])(
    'CA-RF17-41 el valor %s se lee completo en %s',
    async (shown, _where, width, inner, income) => {
      // Los egresos, casi de la misma altura: los dos valores deben caber
      await draw(width, inner, income, 207360);

      for (const element of valueAbove(shown)) {
        // La clase del texto (12 px) no llega aquí: solo cuenta un tamaño puesto como estilo
        const size = px((element as HTMLElement).style.fontSize) ?? 12;
        expect(room(element)).toBeGreaterThanOrEqual(textWidth(shown, size));
      }
    },
  );
});
