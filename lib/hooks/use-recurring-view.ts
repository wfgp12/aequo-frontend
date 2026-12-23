import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { useRecurringIncomes } from '@/lib/hooks/use-recurring-incomes';
import { useRecurringToggle } from '@/lib/hooks/use-recurring-toggle';
import { useState } from 'react';

/** Lo que necesita la lista de ingresos recurrentes, venga de su pantalla o de "Meta de ahorro" en escritorio. */
export function useRecurringView() {
  const incomes = useRecurringIncomes();
  const toggle = useRecurringToggle(incomes.reload);
  // 'new' abre el formulario vacío; un ingreso, el de editarlo
  const [open, setOpen] = useState<RecurringIncome | 'new' | null>(null);
  return { ...incomes, toggle, open, setOpen };
}

export type RecurringView = ReturnType<typeof useRecurringView>;
