import { screen } from '@testing-library/react-native';
import { leaveToday, renderDetail, serveDetail } from './helpers/card-detail';
import { classesOf, drawn } from './helpers/jsx-spy';
import { resetRouter } from './helpers/router-mock';
import { openDialog, openEdit, renderList, serve, setToday } from './helpers/purchases';

// Objetivos táctiles de 44 px en «Ver compras» (criteria/19-compras-con-tarjeta.md), con el mismo criterio de
// touch-targets.test.tsx: Jest no mide, se miran las clases de cada control. Los días del calendario quedan fuera.
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);
jest.mock('expo-router', () => require('./helpers/router-mock').expoRouterMock());
jest.mock('@/lib/api/cards', () => ({
  listCardPurchases: jest.fn(),
  updatePurchase: jest.fn(),
  deletePurchase: jest.fn(),
  getCard: jest.fn(),
  getProjection: jest.fn(),
  listCardPayments: jest.fn(),
}));
jest.mock('@/lib/api/categories', () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
}));

/** Al menos 44 px (11 de Tailwind) en ese eje. */
const reaches = (classes: string[], axis: 'h' | 'w') =>
  classes.some((name) => {
    const step = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-(\\d+)$`));
    const pixels = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-\\[(\\d+)px\\]$`));
    return Number(step?.[1] ?? 0) >= 11 || Number(pixels?.[1] ?? 0) >= 44;
  });

const textOf = (node: any): string =>
  typeof node === 'string'
    ? node
    : Array.isArray(node)
      ? node.map(textOf).join('')
      : node?.props
        ? textOf(node.props.children)
        : '';

/** Las propiedades del último control tocable dibujado con ese nombre (su etiqueta o, si no tiene, su texto). */
const control = (name: string | RegExp) =>
  drawn
    .filter((p) => {
      const shown: string = p.accessibilityLabel ?? textOf(p.children);
      return p.onPress && (typeof name === 'string' ? shown === name : name.test(shown));
    })
    .at(-1);

/** Los botones con texto solo necesitan la altura (el ancho lo da el texto o la columna); los de un icono, ambas. */
function expectSize(axis: 'h' | 'w', ...names: (string | RegExp)[]) {
  for (const name of names) {
    const big = reaches(classesOf(control(name)), axis);
    expect({ name: String(name), axis, big }).toEqual({ name: String(name), axis, big: true });
  }
}

beforeEach(() => {
  setToday();
  resetRouter();
  serve();
  drawn.length = 0;
});
afterEach(() => leaveToday());

describe('Objetivos táctiles de 44 px en las compras de la tarjeta', () => {
  it('CA-RF33-01 el botón «Ver compras» del detalle', async () => {
    serveDetail();
    await renderDetail();
    await screen.findByRole('button', { name: 'Ver compras' });

    expectSize('h', 'Ver compras');
  });

  it('CA-RF33-05 cada fila de la lista', async () => {
    await renderList();
    await screen.findByRole('button', { name: /Nevera/ });

    expectSize('h', /^Nevera/, /^Arreglo del carro/);
  });

  it('CA-RF33-28 los botones de la hoja', async () => {
    await openEdit();
    await screen.findByRole('button', { name: 'Categoría, Hogar' });

    expectSize(
      'h',
      'Volver',
      'Categoría, Hogar',
      'Mes anterior',
      'Mes siguiente',
      'Fecha, 15/11/2026',
      'Guardar cambios',
      'Eliminar compra',
    );
    expectSize('w', 'Volver', 'Mes anterior', 'Mes siguiente');
  });

  it('CA-RF33-28 los botones del diálogo de eliminar', async () => {
    await openEdit();
    await openDialog();

    expectSize('h', 'Cancelar', 'Eliminar');
  });
});
