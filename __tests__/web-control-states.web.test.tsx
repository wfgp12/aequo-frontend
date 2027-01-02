// Tiene que ir primero (DOM y simulacros de la web)
import { all, click, DESKTOP, MOBILE, openWeb, settle, setupWebApp } from './helpers/web-app';
import { CategoryList } from '@/components/categories/category-list';
import { PillSelector } from '@/components/common/pill-selector';
import { FeedbackProvider } from '@/components/common/feedback';
import { PaymentMethodStep } from '@/components/register/payment-method-step';
import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { GoalForm } from '@/components/savings/goal-form';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { Switch } from '@/components/ui/switch';
import { act, useState } from 'react';

// El estado que el navegador le da al lector de pantalla (criteria/18-qa-findings.md, CA-RNF06-12 a 17, issue #160).
// react-native-web no traduce `accessibilityState`: se miran los atributos ARIA del DOM.
jest.mock('@/lib/api/categories', () => ({
  listCategories: async () => [
    { id: 'c1', name: 'Hogar', type: 'EXPENSE', isDefault: true },
    { id: 'c2', name: 'Salud', type: 'EXPENSE', isDefault: true },
  ],
}));
jest.mock('@/lib/api/reports', () => ({
  ...jest.requireActual('@/lib/api/reports'),
  getComparisonReport: async (type: string) => ({
    type,
    periods: [{ period: '2026-12', total: 100, balance: 100, categories: [] }],
  }),
}));

setupWebApp();

type Root = { render: (node: React.ReactNode) => void; unmount: () => void };
const { createRoot } = require('react-dom/client') as { createRoot: (node: Element) => Root };
let root: Root | undefined;

/** Dibuja un componente suelto con react-native-web. */
async function draw(element: React.ReactElement) {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root!.render(<FeedbackProvider>{element}</FeedbackProvider>));
  await settle();
}

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
});

/** Los controles con ese rol, como [nombre, valor del atributo]. */
const states = (selector: string, attribute: string) =>
  all(selector).map((element) => [
    element.getAttribute('aria-label') ?? element.textContent,
    element.getAttribute(attribute),
  ]);

const BUTTONS = '[role="button"], button';

/** El botón cuyo nombre empieza así. */
function button(start: string) {
  const found = all(BUTTONS).find((element) =>
    (element.getAttribute('aria-label') ?? element.textContent ?? '').startsWith(start),
  );
  expect(found).toBeDefined();
  return found!;
}

const pressedOf = (names: string[]) =>
  names.map((name) => [name, button(name).getAttribute('aria-pressed')]);

const noop = () => {};

describe('Interruptores (RNF-06)', () => {
  function Demo() {
    const [value, setValue] = useState(false);
    return <Switch accessibilityLabel="Activo" value={value} onValueChange={setValue} />;
  }

  it('CA-RNF06-12 dice `aria-checked` según su estado y cambia al tocarlo', async () => {
    await draw(<Demo />);
    expect(states('[role="switch"]', 'aria-checked')).toEqual([['Activo', 'false']]);

    await click(all('[role="switch"]')[0]);

    expect(states('[role="switch"]', 'aria-checked')).toEqual([['Activo', 'true']]);
  });
});

describe('Pestañas y opciones (RNF-06)', () => {
  const tabs = () => states('[role="tab"]', 'aria-selected');

  it('CA-RNF06-13 en Reportes en móvil, la barra, «Mes | Rango» y «Comparar meses» dicen cuál está elegida', async () => {
    await openWeb('/reports', { width: MOBILE });

    expect(tabs()).toEqual(
      expect.arrayContaining([
        ['Reportes', 'true'],
        ['Inicio', 'false'],
        ['Movim.', 'false'],
        ['Más', 'false'],
        ['Mes', 'true'],
        ['Rango', 'false'],
        ['Balance', 'true'],
        ['Por categoría', 'false'],
      ]),
    );
  });

  it('CA-RNF06-13 al elegir otra pestaña cambia cuál está seleccionada', async () => {
    await draw(<PeriodComparisonPanel month="2026-12" />);

    await click(all('[role="tab"][aria-label="Por categoría"]')[0]);

    expect(tabs()).toEqual([
      ['Balance', 'false'],
      ['Ingresos y egresos', 'false'],
      ['Por categoría', 'true'],
    ]);
  });

  it('CA-RNF06-14 en el Inicio en «Rango», las opciones de meses dicen cuál está marcada', async () => {
    await openWeb('/', { width: MOBILE });
    await click(all('[role="tab"][aria-label="Rango"]')[0]);

    const checked = states('[role="radio"]', 'aria-checked').map(([, value]) => value);

    expect(checked).toHaveLength(3);
    expect(checked.filter((value) => value === 'true')).toHaveLength(1);
    expect(checked.filter((value) => value === 'false')).toHaveLength(2);
  });
});

describe('Botones que se quedan elegidos (RNF-06)', () => {
  it('CA-RNF06-15 las opciones redondeadas', async () => {
    await draw(
      <PillSelector
        options={[
          { value: 'a', label: 'Efectivo' },
          { value: 'b', label: 'Débito' },
        ]}
        value="b"
        onSelect={noop}
      />,
    );

    expect(pressedOf(['Efectivo', 'Débito'])).toEqual([
      ['Efectivo', 'false'],
      ['Débito', 'true'],
    ]);
  });

  it('CA-RNF06-15 el tipo de la meta de ahorro', async () => {
    await draw(
      <GoalForm
        initialGoal={null}
        month="2026-12"
        longMonth="diciembre de 2026"
        onGoalChanged={noop}
      />,
    );

    const pressed = all(BUTTONS)
      .map((element) => element.getAttribute('aria-pressed'))
      .filter((value) => value !== null);

    expect(pressed.sort()).toEqual(['false', 'true']);
  });

  it('CA-RNF06-15 el tipo al editar un movimiento, y CA-RNF06-16 sus desplegables', async () => {
    await draw(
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
            name: 'Hogar',
            type: 'EXPENSE',
            isDefault: true,
            systemKey: null,
            icon: 'TAG' as const,
          },
          paymentMethod: 'CASH',
          description: '',
          flowType: 'REGULAR',
          createdAt: '2026-12-18T15:00:00.000Z',
        }}
      />,
    );
    expect(pressedOf(['Ingreso', 'Egreso'])).toEqual([
      ['Ingreso', 'false'],
      ['Egreso', 'true'],
    ]);
    expect(button('Fecha,').getAttribute('aria-expanded')).toBe('false');

    await click(button('Fecha,'));

    expect(button('Fecha,').getAttribute('aria-expanded')).toBe('true');
  });

  it('CA-RNF06-15 el método de pago ya elegido', async () => {
    await draw(<PaymentMethodStep type="EXPENSE" selected="CASH" onSelect={noop} onBack={noop} />);

    expect(button('Efectivo').getAttribute('aria-pressed')).toBe('true');
    expect(all('[aria-pressed="true"]')).toHaveLength(1);
    expect(all('[aria-pressed="false"]').length).toBeGreaterThan(0);
  });

  it('CA-RNF06-15 la categoría ya elegida', async () => {
    await draw(<CategoryList type="EXPENSE" selectedItem="c2" onSelect={noop} />);

    expect(pressedOf(['Hogar', 'Salud'])).toEqual([
      ['Hogar', 'false'],
      ['Salud', 'true'],
    ]);
  });

  it('CA-RNF06-15 el día elegido del calendario, y CA-RNF06-16 los filtros de fecha', async () => {
    await openWeb('/transactions', { width: MOBILE });
    expect(button('Desde').getAttribute('aria-expanded')).toBe('false');
    expect(button('Hasta').getAttribute('aria-expanded')).toBe('false');

    await click(button('Hasta'));

    expect(button('Hasta').getAttribute('aria-expanded')).toBe('true');
    expect(all('[aria-pressed="true"]')).toHaveLength(1);
    expect(all('[aria-pressed="false"]').length).toBeGreaterThan(27);
  });

  it('CA-RNF06-16 un mes de «Comparar meses» por categoría', async () => {
    await draw(<PeriodComparisonPanel month="2026-12" />);
    await click(all('[role="tab"][aria-label="Por categoría"]')[0]);
    const month = () => all(BUTTONS).filter((element) => element.hasAttribute('aria-expanded'));
    expect(month().map((m) => m.getAttribute('aria-expanded'))).toEqual(['false']);

    await click(month()[0]);

    expect(month().map((m) => m.getAttribute('aria-expanded'))).toEqual(['true']);
  });
});

describe('Barra lateral (RNF-06)', () => {
  it('CA-RNF06-17 en escritorio solo el enlace de la sección abierta tiene `aria-current`', async () => {
    await openWeb('/reports', { width: DESKTOP });

    const current = all('[aria-current="page"]').map((element) =>
      element.getAttribute('aria-label'),
    );

    expect(current).toEqual(['Reportes']);
  });
});
