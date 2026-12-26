import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import {
  Field,
  FIELD_STYLE,
  FormFooter,
  SelectField,
  TextField,
} from '@/components/cards/form-sheet';
import { DoubtNotice } from '@/components/common/doubt-notice';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { FixedObligation } from '@/lib/api/budgets';
import type { useObligationForm } from '@/lib/hooks/use-obligation-form';

const MAX_NAME = 100;

type Props = {
  form: ReturnType<typeof useObligationForm>;
  /** El gasto fijo que se edita, o null para uno nuevo. */
  obligation: FixedObligation | null;
  /** Hay algo guardándose: no se puede hacer nada más. */
  busy: boolean;
  /** El gasto ya está pagado o ya no existe: solo se puede volver. */
  gone: boolean;
  onChooseCategory: () => void;
  onMarkAsPaid: () => void;
  onUndoPayment: () => void;
  onRemove: () => void;
};

/** Los campos del gasto fijo y, al editar, marcarlo como pagado (o deshacer el pago) y quitarlo del mes. */
export function ObligationForm({
  form,
  obligation,
  busy,
  gone,
  onChooseCategory,
  onMarkAsPaid,
  onUndoPayment,
  onRemove,
}: Props) {
  const doubtNotice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={form.doubt === at} text={t('maybeSavedFixedExpense')} />
  );

  return (
    <>
      {doubtNotice('top')}
      <TextField
        label={t('name')}
        value={form.description}
        onChange={form.setDescription}
        placeholder={t('expenseExample')}
        maxLength={MAX_NAME}
      />
      <SelectField
        label={t('category')}
        value={form.categoryText}
        isPlaceholder={form.categoryText === t('chooseCategory')}
        onPress={onChooseCategory}
      />
      <Field label={t('estimatedMonthly')}>
        <AmountField value={form.value} onChange={form.setValue} className={FIELD_STYLE} />
      </Field>
      {obligation ? null : (
        <Text variant="muted" className="mt-4 text-xs">
          {t('fixedExpenseNote')}
        </Text>
      )}
      <FormFooter
        doubt={doubtNotice('bottom')}
        notice={form.notice}
        saving={form.saving}
        saveText={t('save')}
        saveDisabled={gone || busy}
        onSave={() => void form.save()}
      />
      {obligation ? (
        <>
          <Button
            variant="outline"
            className="mt-3 h-[50px] w-full"
            disabled={busy || gone}
            onPress={obligation.paid ? onUndoPayment : onMarkAsPaid}
          >
            <Text className="font-semibold">
              {obligation.paid ? t('undoPayment') : t('markAsPaid')}
            </Text>
          </Button>
          <Button
            variant="outline"
            className="mt-3 h-[50px] w-full"
            disabled={busy || gone}
            onPress={onRemove}
          >
            <Text className="font-semibold text-destructive">{t('removeFromMonth')}</Text>
          </Button>
        </>
      ) : null}
    </>
  );
}
