import { t } from '@/lib/domain/texts';
import { SectionTitle } from '@/components/budget/section-title';
import { AddButton, ListRow, ListState } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { FixedObligation } from '@/lib/api/budgets';
import { obligationAmount, obligationStatus } from '@/lib/domain/budgets';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';

type Props = {
  obligations: FixedObligation[];
  loading: boolean;
  failure: LoadFailure | null;
  onRetry: () => void;
  onSelect: (obligation: FixedObligation) => void;
  onAdd: () => void;
};

/** Los gastos fijos del mes, con su estado y su valor, y el botón para agregar uno. */
export function ObligationsSection({
  obligations,
  loading,
  failure,
  onRetry,
  onSelect,
  onAdd,
}: Props) {
  return (
    <>
      <SectionTitle>{t('fixedExpenses')}</SectionTitle>
      <ListState
        loadingLabel={t('loadingFixedExpenses')}
        loading={loading}
        failure={failure}
        onRetry={onRetry}
      >
        {obligations.length === 0 ? (
          <Text variant="muted" className="py-2 text-center">
            {t('noFixedExpenses')}
          </Text>
        ) : (
          obligations.map((obligation) => (
            <ListRow
              key={obligation.id}
              title={obligation.description}
              detail={obligationStatus(obligation)}
              right={obligationAmount(obligation)}
              onPress={() => onSelect(obligation)}
            />
          ))
        )}
        <AddButton text={t('addFixedExpense')} onPress={onAdd} />
      </ListState>
    </>
  );
}
