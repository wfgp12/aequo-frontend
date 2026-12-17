import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { Field, FIELD_STYLE, FormSheet } from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deleteBudget, putBudget, type Budget } from '@/lib/api/budgets';
import type { Category } from '@/lib/api/categories';
import {
  amountText,
  parseLimit,
  removeLimitErrorMessage,
  saveLimitErrorMessage,
} from '@/lib/domain/budgets';
import { categoryName } from '@/lib/domain/categories';
import { useLeaveSheet } from '@/lib/hooks/use-leave-sheet';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { monthInWords } from '@/lib/utils/dates';
import { useState } from 'react';

type Props = {
  category: Category;
  /** El límite que ya tiene en ese mes, o null si no tiene. */
  budget: Budget | null;
  /** YYYY-MM */
  month: string;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se quitó o la categoría ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
};

/** Hoja "Límite de <categoría>": el valor del mes, "Guardar" y, si ya hay un límite, "Quitar límite" (con confirmación). */
export function LimitSheet({ category, budget, month, onClose, onChanged }: Props) {
  const [value, setValue] = useState(budget ? amountText(budget.amount) : '');
  const [confirming, setConfirming] = useState(false);
  const { markAttempt, leave } = useLeaveSheet(onChanged, onClose);

  const put = (amount: number) => {
    markAttempt();
    return putBudget({ categoryId: category.id, period: month, amount });
  };

  const { notice, saving, clearNotice, save } = useSaveSheet<{ amount: number }>({
    parse: () => parseLimit(value, budget?.amount ?? null),
    edit: budget && {
      changes: ({ amount }) => (amount === budget.amount ? {} : { amount }),
      // Sin cambios useSaveSheet no envía: aquí `amount` siempre viene
      submit: (changes) => put(changes.amount as number),
    },
    create: ({ amount }) => put(amount),
    errorMessage: saveLimitErrorMessage,
    onChanged,
    onClose,
  });

  const name = categoryName(category);

  return (
    <>
      <FormSheet
        title={t('limitOf')(name)}
        onClose={() => !saving && leave()}
        notice={notice}
        saving={saving}
        saveText={t('save')}
        onSave={() => void save()}
        actions={
          budget ? (
            <Button
              variant="outline"
              className="mt-3 h-[50px] w-full"
              disabled={saving}
              onPress={() => setConfirming(true)}
            >
              <Text className="font-semibold text-destructive">{t('removeLimit')}</Text>
            </Button>
          ) : null
        }
      >
        <Field label={t('monthLimit')}>
          <AmountField
            value={value}
            onChange={(next) => {
              setValue(next);
              clearNotice();
            }}
            className={FIELD_STYLE}
          />
        </Field>
      </FormSheet>

      {budget && confirming ? (
        <DeleteDialog
          title={t('removeLimitQuestion')}
          detail={t('removeLimitDetail')(name, monthInWords(month))}
          deleteItem={() => deleteBudget(budget.id)}
          errorMessage={removeLimitErrorMessage}
          lockWhileDeleting
          onCancel={() => setConfirming(false)}
          onDeleted={() => {
            onChanged();
            onClose();
          }}
        />
      ) : null}
    </>
  );
}
