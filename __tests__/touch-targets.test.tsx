import { CategorySheet } from '@/components/categories/category-sheet';
import { PanelContext, SheetFrame } from '@/components/cards/form-sheet';
import { Calendar } from '@/components/common/calendar';
import { ReplayedView } from '@/components/common/replayed-view';
import { FlowHeader } from '@/components/register/flow-header';
import { DateFilters } from '@/components/transactions/date-filters';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { classesOf, drawn } from './helpers/jsx-spy';

// Objetivos táctiles de 44 px (criteria/18-qa-findings.md, CA-RNF06-18, issue #160). Jest no mide: se miran las clases
// que la app le da a cada control (`hitSlop` no cuenta: en la web no hace nada).
jest.mock('react-native-css-interop/jsx-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-runtime')),
);
jest.mock('react-native-css-interop/jsx-dev-runtime', () =>
  require('./helpers/jsx-spy').spy(jest.requireActual('react-native-css-interop/jsx-dev-runtime')),
);
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}));

/** Al menos 44 px (11 de Tailwind) en ese eje. */
const reaches = (classes: string[], axis: 'h' | 'w') =>
  classes.some((name) => {
    const step = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-(\\d+)$`));
    const pixels = name.match(new RegExp(`^(?:min-${axis}|${axis}|size)-\\[(\\d+)px\\]$`));
    return Number(step?.[1] ?? 0) >= 11 || Number(pixels?.[1] ?? 0) >= 44;
  });

const byLabel = (label: string) =>
  drawn.filter((p) => p.accessibilityLabel === label && p.onPress).at(-1);

function expectTarget(label: string) {
  const classes = classesOf(byLabel(label));
  expect({ label, height: reaches(classes, 'h'), width: reaches(classes, 'w') }).toEqual({
    label,
    height: true,
    width: true,
  });
}

const noop = () => {};

beforeEach(() => {
  drawn.length = 0;
});

describe('Objetivos táctiles de 44 px', () => {
  it('CA-RNF06-18 las flechas del calendario', async () => {
    await render(<Calendar value="2026-12-29" onSelect={noop} />);

    expectTarget('Mes anterior');
    expectTarget('Mes siguiente');
  });

  it('CA-RNF06-18 la ✕ de la hoja de categoría', async () => {
    await render(
      <CategorySheet
        variant="panel"
        title="Nueva categoría"
        type="EXPENSE"
        name=""
        onChangeName={noop}
        notice={null}
        saving={false}
        onSave={noop}
        onClose={noop}
      />,
    );

    expectTarget('Cerrar');
  });

  it('CA-RNF06-18 la ✕ de la hoja para editar un movimiento', async () => {
    await render(
      <EditTransactionSheet
        variant="panel"
        onClose={noop}
        onChanged={noop}
        item={{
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
        }}
      />,
    );

    expectTarget('Cerrar');
  });

  it('CA-RNF06-18 la ✕ del panel de formulario', async () => {
    await render(
      <PanelContext.Provider value>
        <SheetFrame title="Tarjeta" onClose={noop}>
          {null}
        </SheetFrame>
      </PanelContext.Provider>,
    );

    expectTarget('Cerrar');
  });

  it('CA-RNF06-18 la ✕ del encabezado del registro', async () => {
    await render(<FlowHeader title="Nuevo egreso" step={1} onClose={noop} />);

    expectTarget('Cerrar');
  });

  it('CA-RNF06-18 la ✕ del aviso de «ya estaba guardado»', async () => {
    await render(<ReplayedView cross onClose={noop} />);

    expectTarget('Cerrar');
  });

  it('CA-RNF06-18 «Quitar esta fecha» mide al menos 44 px de alto', async () => {
    await render(<DateFilters from="" to="2026-12-29" onChange={noop} />);
    await fireEvent.press(screen.getByRole('button', { name: /^Hasta:/ }));
    expect(screen.getByRole('button', { name: 'Quitar esta fecha' })).toBeOnTheScreen();

    const clear = drawn
      .filter((p) => p.onPress && p.children?.props?.children === 'Quitar esta fecha')
      .at(-1);

    expect(reaches(classesOf(clear), 'h')).toBe(true);
  });
});
