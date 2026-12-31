import { HowView } from '@/components/budget/payment-views';
import { PanelContext, SelectField, SheetFrame } from '@/components/cards/form-sheet';
import { ListRow } from '@/components/cards/list-screen';
import { CategorySheet } from '@/components/categories/category-sheet';
import { BackArrow } from '@/components/common/back-arrow';
import { Calendar } from '@/components/common/calendar';
import { MonthSelector } from '@/components/common/month-selector';
import { MonthStepper } from '@/components/common/month-stepper';
import { ReplayedView } from '@/components/common/replayed-view';
import { MoreSheet } from '@/components/navigation/more-sheet';
import { ProfileMobile } from '@/components/profile/profile-mobile';
import { FlowHeader } from '@/components/register/flow-header';
import { PeriodComparisonPanel } from '@/components/reports/period-comparison-panel';
import { DateFilters } from '@/components/transactions/date-filters';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { getComparisonReport } from '@/lib/api/reports';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

// Símbolos de texto usados como íconos (criteria/18-qa-findings.md, CA-RNF05-192, issue #160). Los íconos son
// decorativos (ocultos a la accesibilidad): se buscan por su testID `icon-<nombre>` incluyendo los ocultos.
// Estando en el Perfil, su fila de «Más» se dibuja como enlace sin necesitar el router real
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  usePathname: () => '/profile',
  Link: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/hooks/use-show-back', () => ({ useShowBack: () => true }));
jest.mock('@/lib/session/session', () => ({
  useSession: () => ({
    session: { user: { id: 'u1', name: 'Ana Prueba', email: 'ana@correo.com', photoUrl: null } },
    signOut: jest.fn(),
  }),
}));
jest.mock('@/lib/api/reports', () => ({ getComparisonReport: jest.fn() }));

const HIDDEN = { includeHiddenElements: true };
const GLYPHS = /[‹›✕˄˅▴▾✓📅]/u;
const noop = () => {};

const noGlyphs = () => expect(screen.queryAllByText(GLYPHS, HIDDEN)).toHaveLength(0);

/** El control con ese nombre lleva un ícono del juego del proyecto y ningún símbolo de texto. */
function expectIcon(name: string | RegExp, role: 'button' | 'link' = 'button') {
  const control = screen.getByRole(role, { name });
  expect(within(control).queryAllByTestId(/^icon-/, HIDDEN).length).toBeGreaterThan(0);
  noGlyphs();
}

const movement = {
  id: 't1',
  type: 'EXPENSE' as const,
  amount: 45000,
  date: '2026-12-18',
  categoryId: 'c1',
  category: {
    id: 'c1',
    name: 'Alimentación',
    type: 'EXPENSE' as const,
    isDefault: true,
    systemKey: 'FOOD' as const,
    icon: 'TAG' as const,
  },
  paymentMethod: 'CASH' as const,
  description: 'Almuerzo',
  flowType: 'REGULAR' as const,
  createdAt: '2026-12-18T15:00:00.000Z',
};

const CASES: [string, () => React.ReactElement, (string | RegExp)[]][] = [
  ['la flecha «Volver»', () => <BackArrow />, ['Volver']],
  [
    'las flechas del calendario',
    () => <Calendar value="2026-12-29" onSelect={noop} />,
    ['Mes anterior', 'Mes siguiente'],
  ],
  [
    'las flechas del mes (Presupuesto y Seguridad social)',
    () => <MonthSelector month="2026-12" onChange={noop} />,
    ['Mes anterior', 'Mes siguiente'],
  ],
  [
    'las flechas del mes (Inicio y Reportes)',
    () => <MonthStepper month="2026-12" onChange={noop} />,
    ['Mes anterior', 'Mes siguiente'],
  ],
  [
    'la ✕ del registro',
    () => <FlowHeader title="Nuevo egreso" step={1} onClose={noop} />,
    ['Cerrar'],
  ],
  ['la ✕ de «ya estaba guardado»', () => <ReplayedView cross onClose={noop} />, ['Cerrar']],
  [
    'la ✕ de la categoría',
    () => (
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
      />
    ),
    ['Cerrar'],
  ],
  [
    'la ✕ del panel de formulario',
    () => (
      <PanelContext.Provider value>
        <SheetFrame title="Tarjeta" onClose={noop}>
          {null}
        </SheetFrame>
      </PanelContext.Provider>
    ),
    ['Cerrar'],
  ],
  [
    'la flecha de la hoja de formulario',
    () => (
      <SheetFrame title="Tarjeta" onClose={noop}>
        {null}
      </SheetFrame>
    ),
    ['Volver'],
  ],
  [
    'la flecha del Perfil',
    () => (
      <ProfileMobile
        {...({ user: null, loading: true, error: null, dialog: null, testSession: false } as any)}
      />
    ),
    ['Volver'],
  ],
  [
    'el campo que se elige en otra vista',
    () => <SelectField label="Categoría" value="Hogar" onPress={noop} />,
    ['Categoría, Hogar'],
  ],
  [
    'la fila de lista con flecha',
    () => <ListRow title="Visa" withArrow onPress={noop} />,
    ['Visa'],
  ],
  ['la fila elegida', () => <ListRow title="Visa" selected onPress={noop} />, ['Visa']],
  ['«¿Cómo lo pagaste?»', () => <HowView onPick={noop} />, [/el pago|anoté|tarjeta/]],
];

describe('Íconos en lugar de símbolos de texto', () => {
  it.each(CASES)('CA-RNF05-192 %s lleva un ícono del proyecto', async (_what, element, names) => {
    await render(element());

    for (const name of names) {
      // En «¿Cómo lo pagaste?» son varias opciones y todas llevan la flecha
      const controls = screen.getAllByRole('button', { name });
      for (const control of controls) {
        expect(within(control).queryAllByTestId(/^icon-/, HIDDEN).length).toBeGreaterThan(0);
      }
    }
    noGlyphs();
  });

  it('CA-RNF05-192 la fila del perfil en «Más» lleva un ícono', async () => {
    await render(<MoreSheet onClose={noop} />);

    expectIcon(/Ver perfil/, 'link');
  });

  it('CA-RNF05-192 los filtros de fecha llevan un ícono y no el emoji', async () => {
    await render(<DateFilters from="" to="2026-12-29" onChange={noop} />);

    expectIcon(/^Desde:/);
    expectIcon(/^Hasta:/);
  });

  it('CA-RNF05-192 los campos desplegables de la edición llevan un ícono, abiertos y cerrados', async () => {
    await render(
      <EditTransactionSheet variant="panel" item={movement} onClose={noop} onChanged={noop} />,
    );
    expectIcon(/^Fecha,/);

    await fireEvent.press(screen.getByRole('button', { name: /^Fecha,/ }));

    expectIcon(/^Fecha,/);
  });

  it('CA-RNF05-192 los meses de «Comparar meses» por categoría llevan un ícono, abiertos y cerrados', async () => {
    jest.mocked(getComparisonReport).mockResolvedValue({
      type: 'category',
      periods: [{ period: '2026-12', total: 100, categories: [] }],
    } as any);
    await render(<PeriodComparisonPanel month="2026-12" />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Por categoría' }));
    const month = await screen.findByRole('button', { name: /Diciembre 2026/ });
    expectIcon(/Diciembre 2026/);

    await fireEvent.press(month);

    expectIcon(/Diciembre 2026/);
  });
});
