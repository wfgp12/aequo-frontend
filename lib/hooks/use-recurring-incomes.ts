import { listRecurringIncomes } from '@/lib/api/recurring-incomes';
import { recurringLoadFailure } from '@/lib/domain/recurring-incomes';
import { useRemoteList } from '@/lib/hooks/use-remote-list';

/** Los ingresos recurrentes, el más antiguo primero; se piden de nuevo al volver a la pantalla. */
export const useRecurringIncomes = () =>
  useRemoteList(listRecurringIncomes, recurringLoadFailure, true);
