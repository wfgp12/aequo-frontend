import { t } from '@/lib/domain/texts';
import { CategorySection } from '@/components/budget/category-section';
import { ObligationSheet } from '@/components/budget/obligation-sheet';
import { ObligationsSection } from '@/components/budget/obligations-section';
import { PendingBlock } from '@/components/budget/pending-block';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import { MonthSelector } from '@/components/common/month-selector';
import type { FixedObligation } from '@/lib/api/budgets';
import { isDesktop } from '@/lib/domain/navigation';
import { useBudget } from '@/lib/hooks/use-budget';
import { currentMonth } from '@/lib/utils/dates';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

type Open = FixedObligation | 'new';

type FormProps = {
  open: Open;
  month: string;
  onClose: () => void;
  onChanged: () => void;
};

/** El formulario del gasto fijo: vacío si se abrió con "new", o el del gasto que se tocó. */
function ObligationForm({ open, month, onClose, onChanged }: FormProps) {
  const obligation = open === 'new' ? null : open;
  return (
    <ObligationSheet
      key={obligation?.id ?? 'new'}
      obligation={obligation}
      month={month}
      onClose={onClose}
      onChanged={onChanged}
    />
  );
}

/**
 * Presupuesto del mes (wireframe 08 de Figma): lo que falta pagar, los gastos fijos y lo presupuestado frente a lo
 * real por categoría. Todo viene calculado del backend; el mes empieza en el actual y se puede cambiar sin tope.
 * En escritorio son dos paneles ("Gastos fijos" y "Gastos variables") y el gasto fijo se abre en un panel lateral.
 */
export default function Budget() {
  const router = useRouter();
  const desktop = isDesktop(useWindowDimensions().width);
  const [month, setMonth] = useState(() => currentMonth());
  const { summary, obligations, reload } = useBudget(month);
  // 'new' abre el formulario vacío; un gasto fijo, el de editarlo
  const [open, setOpen] = useState<Open | null>(null);

  const form = open ? (
    <ObligationForm open={open} month={month} onClose={() => setOpen(null)} onChanged={reload} />
  ) : null;

  const categories = summary.data ? (
    <CategorySection
      title={desktop ? t('variableExpenses') : undefined}
      categories={summary.data.categories}
      totals={summary.data.totals}
      onEditLimits={() => router.push({ pathname: '/budget-limits', params: { month } })}
    />
  ) : null;

  const pending = (
    <ListState
      loadingLabel={t('loadingBudget')}
      loading={summary.loading}
      failure={summary.failure}
      onRetry={summary.reload}
    >
      {summary.data ? <PendingBlock pending={summary.data.pending} /> : null}
    </ListState>
  );

  // Escritorio: panel lateral, segundo panel gris y lo pendiente bajo "Gastos fijos". Móvil: hoja y una sola columna.
  const slots = desktop
    ? { panel: form, aside: categories, lead: pending }
    : { sheet: form, head: pending, tail: categories };

  return (
    <ScreenFrame
      title={t('budget')}
      section="/budget"
      header={<MonthSelector month={month} onChange={setMonth} />}
      wide
      panel={slots.panel}
      sheet={slots.sheet}
      aside={slots.aside}
    >
      {slots.head}

      <ObligationsSection
        lead={slots.lead}
        obligations={obligations.data ?? []}
        loading={obligations.loading}
        failure={obligations.failure}
        onRetry={obligations.reload}
        onSelect={setOpen}
        onAdd={() => setOpen('new')}
      />

      {slots.tail}
    </ScreenFrame>
  );
}
