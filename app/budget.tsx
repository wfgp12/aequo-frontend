import { t } from '@/lib/domain/texts';
import { CategorySection } from '@/components/budget/category-section';
import { ObligationSheet } from '@/components/budget/obligation-sheet';
import { ObligationsSection } from '@/components/budget/obligations-section';
import { PendingBlock } from '@/components/budget/pending-block';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import { MonthSelector } from '@/components/common/month-selector';
import type { FixedObligation } from '@/lib/api/budgets';
import { useBudget } from '@/lib/hooks/use-budget';
import { currentMonth } from '@/lib/utils/dates';
import { useRouter } from 'expo-router';
import { useState } from 'react';

/**
 * Presupuesto del mes (wireframe 08 de Figma): lo que falta pagar, los gastos fijos y lo presupuestado frente a lo
 * real por categoría. Todo viene calculado del backend; el mes empieza en el actual y se puede cambiar sin tope.
 */
export default function Budget() {
  const router = useRouter();
  const [month, setMonth] = useState(() => currentMonth());
  const { summary, obligations, reload } = useBudget(month);
  // 'new' abre la hoja vacía; un gasto fijo, la de editarlo
  const [sheet, setSheet] = useState<FixedObligation | 'new' | null>(null);

  return (
    <ScreenFrame
      title={t('budget')}
      section="/budget"
      header={<MonthSelector month={month} onChange={setMonth} />}
      sheet={
        sheet ? (
          <ObligationSheet
            key={sheet === 'new' ? 'new' : sheet.id}
            obligation={sheet === 'new' ? null : sheet}
            month={month}
            onClose={() => setSheet(null)}
            onChanged={reload}
          />
        ) : null
      }
    >
      <ListState
        loadingLabel={t('loadingBudget')}
        loading={summary.loading}
        failure={summary.failure}
        onRetry={summary.reload}
      >
        {summary.data ? <PendingBlock pending={summary.data.pending} /> : null}
      </ListState>

      <ObligationsSection
        obligations={obligations.data ?? []}
        loading={obligations.loading}
        failure={obligations.failure}
        onRetry={obligations.reload}
        onSelect={setSheet}
        onAdd={() => setSheet('new')}
      />

      {summary.data ? (
        <CategorySection
          categories={summary.data.categories}
          totals={summary.data.totals}
          onEditLimits={() => router.push({ pathname: '/budget-limits', params: { month } })}
        />
      ) : null}
    </ScreenFrame>
  );
}
