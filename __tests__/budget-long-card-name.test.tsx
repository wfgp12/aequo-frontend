import { CategorySection } from '@/components/budget/category-section';
import { ObligationsSection } from '@/components/budget/obligations-section';
import { PendingBlock } from '@/components/budget/pending-block';
import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { classesOf, drawn, typeOf } from './helpers/jsx-spy';

// Nombre largo de tarjeta en Presupuesto (criteria/18-qa-findings.md, CA-RNF05-190, issue #160). Jest no parte líneas:
// se mira que el monto no se pueda encoger y que sea el nombre el que ocupe lo que sobra.
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);

const NAME = 'Visa Signature Bancolombia Puntos Oro';

const classesOfText = (text: string) => classesOf(drawn.filter((p) => p.children === text).at(-1));

describe('Presupuesto: «Te falta pagar»', () => {
  it('CA-RNF05-190 con un nombre de tarjeta largo, el nombre cede y el monto no se parte', async () => {
    await render(
      <PendingBlock
        pending={{
          total: 49585,
          obligations: 0,
          cards: 49585,
          byCard: [{ cardId: 'c1', name: NAME, estimated: 346, paid: 0, pending: 346 }],
        }}
      />,
    );
    expect(screen.getByText(NAME)).toBeOnTheScreen();
    const amount = screen.getByText(/346$/).props.children as string;

    expect(classesOfText(amount)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^(shrink-0|flex-shrink-0|flex-none)$/)]),
    );
    expect(classesOfText(NAME)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^(flex-1|shrink|flex-shrink)$/)]),
    );
  });
});

// Un nombre sin espacios (CA-RNF05-193). En la web un texto suelto en una fila no encoge por debajo de su palabra más
// larga: la caja del nombre tiene que poder hacerlo (una vista, `min-w-0`, o partir por cualquier letra).
const WORD = 'W'.repeat(50);

/** Los elementos que hay dentro de unos hijos, en cualquier profundidad de lo que se escribió. */
const inside = (node: any): any[] =>
  Array.isArray(node)
    ? node.flatMap(inside)
    : node?.props
      ? [node, ...inside(node.props.children)]
      : [node];

/** La caja que, dentro de la fila, lleva el nombre. */
function nameBox() {
  const row = drawn
    .filter((p) => classesOf(p).includes('flex-row') && inside(p.children).includes(WORD))
    .at(-1);
  expect(row).toBeDefined();
  return [row!.children].flat(9).find((child: any) => inside(child).includes(WORD)) as any;
}

function expectNameCanBreak() {
  const box = nameBox();
  const classes = classesOf(box.props);
  const canShrink =
    typeOf.get(box) === View ||
    classes.some((name) => /^(min-w-0|w-0|break-all|\[overflow-wrap:anywhere\])$/.test(name));

  expect({ classes, canShrink }).toEqual({ classes, canShrink: true });
  expect(classes).toEqual(
    expect.arrayContaining([expect.stringMatching(/^(flex-1|shrink|flex-shrink)$/)]),
  );
}

const noop = () => {};

describe('Presupuesto: un nombre largo sin espacios', () => {
  beforeEach(() => {
    drawn.length = 0;
  });

  it('CA-RNF05-193 en «Te falta pagar», el nombre de la tarjeta se parte y el monto no', async () => {
    await render(
      <PendingBlock
        pending={{
          total: 49585,
          obligations: 0,
          cards: 49585,
          byCard: [{ cardId: 'c1', name: WORD, estimated: 346, paid: 0, pending: 346 }],
        }}
      />,
    );

    expectNameCanBreak();
    expect(classesOfText(screen.getByText(/346$/).props.children as string)).toContain('shrink-0');
  });

  it('CA-RNF05-193 en «Por categoría», el nombre de la categoría se parte y el monto no', async () => {
    await render(
      <CategorySection
        categories={[
          {
            categoryId: 'c1',
            name: WORD,
            systemKey: null,
            budgeted: null,
            difference: null,
            actual: 75123,
            projected: 75123,
            percentage: null,
          },
        ]}
        totals={{ budgeted: 0, actual: 75123, projected: 75123 }}
        onEditLimits={noop}
      />,
    );

    expectNameCanBreak();
    // El de la fila es el primero que se ve; debajo están los totales
    const amount = screen.getAllByText(/75\.123/)[0].props.children as string;
    expect(classesOf(drawn.find((p) => p.children === amount))).toContain('shrink-0');
  });

  it('CA-RNF05-193 en «Gastos fijos», la descripción se parte dentro de su caja', async () => {
    await render(
      <ObligationsSection
        obligations={[
          { id: 'o1', description: WORD, value: 12500000, paid: false, estimated: true } as any,
        ]}
        loading={false}
        failure={null}
        onRetry={noop}
        onSelect={noop}
        onAdd={noop}
      />,
    );

    expectNameCanBreak();
  });
});
