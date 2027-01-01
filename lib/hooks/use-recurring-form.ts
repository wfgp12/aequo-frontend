import {
  createRecurringIncome,
  updateRecurringIncome,
  type RecurringIncome,
} from '@/lib/api/recurring-incomes';
import type { Category } from '@/lib/api/categories';
import type { PaymentMethod } from '@/lib/api/transactions';
import { categoryName } from '@/lib/domain/categories';
import { onlyChanged } from '@/lib/domain/cards';
import { hasCode } from '@/lib/domain/errors';
import {
  parseRecurring,
  saveRecurringErrorMessage,
  warnsOnSave,
  type RecurringChange,
  type RecurringForm,
} from '@/lib/domain/recurring-incomes';
import { t } from '@/lib/domain/texts';
import { useCategories } from '@/lib/hooks/use-categories';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { generateAfterChange, prepareChange } from '@/lib/session/recurring-generation';
import { digitsOnly } from '@/lib/utils/money';
import { useState } from 'react';

type Options = {
  /** El ingreso que se edita, o null para uno nuevo. */
  income: RecurringIncome | null;
  markAttempt: () => void;
  onChanged: () => void;
  onClose: () => void;
  /** El ingreso ya no existe: la única acción que queda es volver a la lista. */
  onSettled: () => void;
  /** Lo que hace el botón «Guardar»: puede preguntar antes de enviar. */
  retry: () => unknown;
};

// La categoría de la hoja: la del ingreso (mientras no se toque), una elegida, o ninguna
type Choice = 'original' | Category | null;

/**
 * El formulario del ingreso recurrente. Al editar trae lo guardado y envía solo lo que cambió, después de generar lo
 * pendiente; al crear, genera una vez al terminar. Un monto que no se toca se envía tal como llegó.
 */
export function useRecurringForm({
  income,
  markAttempt,
  onChanged,
  onClose,
  onSettled,
  retry,
}: Options) {
  const [description, setDescription] = useState(income?.description ?? '');
  const [amount, setAmount] = useState(income ? String(income.amount) : '');
  const [method, setMethod] = useState<PaymentMethod | null>(income?.paymentMethod ?? null);
  const [day, setDay] = useState(income ? String(income.dayOfMonth) : '');
  const [active, setActive] = useState(income?.active ?? true);
  const [choice, setChoice] = useState<Choice>(income ? 'original' : null);
  const categories = useCategories('INCOME');

  const categoryId = choice === 'original' ? (income?.categoryId ?? '') : (choice?.id ?? '');
  const shown = choice === 'original' ? categories.data?.find((c) => c.id === categoryId) : choice;
  // Si la lista falla o no trae la categoría del ingreso, sigue siendo una fila tocable y cuenta como elegida
  const categoryText = shown
    ? categoryName(shown)
    : choice === null
      ? t('chooseCategory')
      : categories.loading
        ? t('loadingCategory')
        : t('currentCategory');

  const form: RecurringForm = { description, categoryId, method, amount, day, active };
  const parse = () => parseRecurring(form, income);

  /** Una llamada que guarda: queda anotada y, si algo ya no existe, la hoja lo refleja. */
  async function track<T>(request: () => Promise<T>) {
    markAttempt();
    try {
      return await request();
    } catch (e) {
      if (hasCode(e, 'CATEGORY_NOT_FOUND')) {
        setChoice(null);
        categories.reload();
      }
      if (hasCode(e, 'RECURRING_INCOME_NOT_FOUND')) onSettled();
      throw e;
    }
  }

  const { notice, saving, doubt, replayed, clearNotice, save } = useSaveSheet<RecurringChange>({
    form: 'recurring-income',
    parse,
    edit: income && {
      changes: (data) => onlyChanged<RecurringChange>(income, data),
      submit: (changes) =>
        track(async () => {
          await prepareChange();
          await updateRecurringIncome(income.id, changes);
          if (changes.active === true) generateAfterChange();
        }),
    },
    create: (data, key) =>
      track(async () => {
        await createRecurringIncome(data, key);
        generateAfterChange();
      }),
    savedText: t('recurringSavedToast'),
    retry,
    errorMessage: saveRecurringErrorMessage,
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
    amount,
    setAmount: edited(setAmount),
    method,
    setMethod: edited(setMethod),
    day,
    setDay: edited((text: string) => setDay(digitsOnly(text).slice(0, 2))),
    active,
    setActive: edited(setActive),
    categoryId,
    categoryText,
    pickCategory: edited(setChoice),
    notice,
    saving,
    doubt,
    replayed,
    save,
    /** Lo escrito, tal como se enviaría, o el aviso de lo que falta. */
    parse,
    /** Antes de guardar: este mes se va a agregar ahora y conviene avisarlo. */
    warnsToday: (data: RecurringChange) => warnsOnSave(data, income),
  };
}
