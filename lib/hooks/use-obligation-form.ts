import {
  createFixedObligation,
  updateFixedObligation,
  type FixedObligation,
  type ObligationData,
} from '@/lib/api/budgets';
import type { Category } from '@/lib/api/categories';
import {
  categoryFieldText,
  parseObligation,
  saveObligationErrorMessage,
} from '@/lib/domain/budgets';
import { onlyChanged } from '@/lib/domain/cards';
import { hasCode } from '@/lib/domain/errors';
import { t } from '@/lib/domain/texts';
import { useCategories } from '@/lib/hooks/use-categories';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useState } from 'react';

type Options = {
  /** El gasto fijo que se edita, o null para uno nuevo. */
  obligation: FixedObligation | null;
  /** YYYY-MM: el del gasto que se edita o el del mes que se está viendo. */
  period: string;
  markAttempt: () => void;
  onChanged: () => void;
  onClose: () => void;
  /** El gasto ya no existe: la única acción que queda es volver a la lista. */
  onSettled: () => void;
};

/**
 * El formulario del gasto fijo: nombre, categoría y valor estimado. Al editar trae lo guardado y envía solo lo que
 * cambió; un valor que no se toca se envía tal como llegó (D15).
 */
export function useObligationForm({
  obligation,
  period,
  markAttempt,
  onChanged,
  onClose,
  onSettled,
}: Options) {
  const [description, setDescription] = useState(obligation?.description ?? '');
  const [category, setCategory] = useState<Category | null>(null);
  const [value, setValue] = useState(obligation ? String(obligation.budgetedAmount) : '');
  const categories = useCategories('EXPENSE');
  const categoryId = category?.id ?? obligation?.categoryId ?? '';
  const shown = category ?? categories.data?.find((c) => c.id === categoryId) ?? null;

  /** Una llamada que guarda: queda anotada y, si el gasto ya no existe, la hoja solo deja volver. */
  async function track<T>(request: Promise<T>) {
    markAttempt();
    try {
      return await request;
    } catch (e) {
      if (hasCode(e, 'OBLIGATION_NOT_FOUND')) onSettled();
      throw e;
    }
  }

  const { notice, saving, doubt, replayed, clearNotice, save } = useSaveSheet<ObligationData>({
    form: 'obligation',
    parse: () => parseObligation({ description, categoryId, value }, period),
    edit: obligation && {
      changes: (data) => onlyChanged<ObligationData>(obligation, data),
      submit: (changes) => track(updateFixedObligation(obligation.id, changes)),
    },
    create: (data, key) => track(createFixedObligation(data, key)),
    savedText: t('obligationSavedToast'),
    errorMessage: saveObligationErrorMessage,
    onChanged,
    onClose,
  });

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const edited =
    <T>(setter: (next: T) => void) =>
    (next: T) => {
      setter(next);
      clearNotice();
    };

  return {
    description,
    setDescription: edited(setDescription),
    value,
    setValue: edited(setValue),
    categoryId,
    categoryText: categoryFieldText(shown, categoryId),
    pickCategory: edited(setCategory),
    notice,
    saving,
    doubt,
    replayed,
    clearNotice,
    save,
  };
}
