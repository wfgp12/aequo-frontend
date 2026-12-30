import { PendingBlock } from '@/components/budget/pending-block';
import { render, screen } from '@testing-library/react-native';
import { classesOf, drawn } from './helpers/jsx-spy';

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
