import { ListRow } from '@/components/cards/list-screen';
import { Icon } from '@/components/ui/icon';
import type { TransactionType } from '@/lib/api/categories';
import { t } from '@/lib/domain/texts';

/** «Abono a un préstamo» o «Me prestaron»: va aparte de las categorías porque no es una de ellas. */
export function DebtOption({ type, onPress }: { type: TransactionType; onPress: () => void }) {
  const expense = type === 'EXPENSE';
  return (
    <ListRow
      left={<Icon name="loans" size={20} />}
      title={t(expense ? 'loanPayment' : 'gotLoan')}
      detail={t(expense ? 'loanPaymentHint' : 'gotLoanHint')}
      withArrow
      onPress={onPress}
    />
  );
}
