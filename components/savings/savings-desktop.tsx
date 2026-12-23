import { t } from '@/lib/domain/texts';
import { ListState, ScreenFrame } from '@/components/cards/list-screen';
import {
  RecurringBody,
  RecurringDialog,
  RecurringForm,
} from '@/components/recurring-incomes/recurring-body';
import { ActualSavings } from '@/components/savings/actual-savings';
import { GoalSection } from '@/components/savings/goal-section';
import { Text } from '@/components/ui/text';
import { useRecurringView } from '@/lib/hooks/use-recurring-view';
import type { SavingsPage } from '@/lib/hooks/use-savings-page';

/**
 * "Meta de ahorro" en escritorio (Figma 142:457): a la izquierda los ingresos recurrentes y a la derecha la meta del
 * mes; el ahorro anotado va debajo y el formulario del ingreso recurrente se abre en un panel lateral.
 */
export function SavingsDesktop({ page }: { page: SavingsPage }) {
  const view = useRecurringView();

  return (
    <ScreenFrame
      title={t('savingsGoal')}
      section="/savings-goal"
      wide
      panel={view.open ? <RecurringForm view={view} /> : undefined}
      aside={
        <>
          <Text className="text-lg font-bold">{t('yourMonthGoal')}</Text>
          <GoalSection page={page} />
        </>
      }
      below={<ActualSavings {...page.cumulative} />}
    >
      <Text variant="muted" className="text-xs font-semibold uppercase">
        {t('recurringIncomes')}
      </Text>
      <ListState
        loadingLabel={t('loadingRecurringIncomes')}
        loading={view.loading}
        failure={view.failure}
        onRetry={view.reload}
      >
        <RecurringBody view={view} />
      </ListState>
      <RecurringDialog view={view} />
    </ScreenFrame>
  );
}
