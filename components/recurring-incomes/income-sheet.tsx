import { pressedState } from '@/lib/utils/a11y';
import { t } from '@/lib/domain/texts';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  Field,
  FIELD_STYLE,
  FormFooter,
  ReplayedSheet,
  SelectField,
  SheetFrame,
  SwitchField,
  TextField,
} from '@/components/cards/form-sheet';
import { CategoryList } from '@/components/categories/category-list';
import { AmountField } from '@/components/common/amount-field';
import { DoubtNotice } from '@/components/common/doubt-notice';
import { NoteBox } from '@/components/common/note-box';
import { TodayDialog } from '@/components/recurring-incomes/today-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deleteRecurringIncome, type RecurringIncome } from '@/lib/api/recurring-incomes';
import type { PaymentMethod } from '@/lib/api/transactions';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { deleteRecurringErrorMessage, MAX_DESCRIPTION } from '@/lib/domain/recurring-incomes';
import { useLeaveSheet } from '@/lib/hooks/use-leave-sheet';
import { useRecurringForm } from '@/lib/hooks/use-recurring-form';
import { prepareChange } from '@/lib/session/recurring-generation';
import { useState } from 'react';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

type Step = 'form' | 'category' | 'method';

type Props = {
  /** El ingreso que se edita, o null para uno nuevo. */
  income: RecurringIncome | null;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se eliminó o ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
};

const TITLE: Record<Step, string> = {
  form: t('recurringIncome'),
  category: t('category'),
  method: t('paymentMethod'),
};

/** Paso "Método de pago": efectivo, débito o transferencia; el contrato no admite tarjeta de crédito. */
function MethodStep({
  selected,
  onSelect,
}: {
  selected: PaymentMethod | null;
  onSelect: (method: PaymentMethod) => void;
}) {
  return (
    <View className="gap-2 pt-4">
      {NON_CREDIT_METHODS.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          accessibilityLabel={option.label}
          {...pressedState(selected === option.value)}
          onPress={() => onSelect(option.value)}
          className="min-h-12 flex-row items-center rounded-lg border border-border bg-card px-3"
        >
          <Text>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

type FieldsProps = {
  form: ReturnType<typeof useRecurringForm>;
  income: RecurringIncome | null;
  /** El ingreso ya no existe: solo se puede volver. */
  gone: boolean;
  onStep: (step: Step) => void;
  onSave: () => void;
  onDelete: () => void;
};

/** Los campos de la hoja, el aviso, "Guardar" y, al editar, "Activo" y "Eliminar ingreso recurrente". */
function IncomeFields({ form, income, gone, onStep, onSave, onDelete }: FieldsProps) {
  const method = NON_CREDIT_METHODS.find((option) => option.value === form.method);

  const doubtNotice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={form.doubt === at} text={t('maybeSavedRecurringIncome')} />
  );

  return (
    <>
      {doubtNotice('top')}
      <TextField
        label={t('descriptionLabel')}
        value={form.description}
        onChange={form.setDescription}
        placeholder={t('recurringExample')}
        maxLength={MAX_DESCRIPTION}
      />
      <Field label={t('amountLabel')}>
        <AmountField
          label={t('amountLabel')}
          value={form.amount}
          onChange={form.setAmount}
          className={FIELD_STYLE}
        />
      </Field>
      <SelectField
        label={t('category')}
        value={form.categoryText}
        isPlaceholder={form.categoryId === ''}
        onPress={() => onStep('category')}
      />
      <SelectField
        label={t('paymentMethod')}
        value={method?.label ?? t('chooseMethod')}
        isPlaceholder={!method}
        onPress={() => onStep('method')}
      />
      <TextField
        label={t('dayOfMonth')}
        value={form.day}
        onChange={form.setDay}
        placeholder={t('dayExample')}
        keyboardType="number-pad"
      />
      <Text variant="muted" className="mt-1 text-xs">
        {t('shortMonthNote')}
      </Text>
      {income ? (
        <SwitchField
          label={t('activeLabel')}
          value={form.active}
          onChange={form.setActive}
          disabled={form.saving || gone}
        />
      ) : null}
      <NoteBox title={t('howItWorks')}>{t('recurringHow')}</NoteBox>
      <FormFooter
        doubt={doubtNotice('bottom')}
        notice={form.notice}
        saving={form.saving}
        saveText={t('saveRecurringIncome')}
        saveDisabled={gone}
        onSave={onSave}
      />
      {income ? (
        <Button
          variant="ghost"
          className="mt-3 min-h-11 w-full"
          disabled={form.saving || gone}
          onPress={onDelete}
        >
          <Text className="font-semibold text-destructive">{t('deleteRecurringIncome')}</Text>
        </Button>
      ) : null}
    </>
  );
}

/**
 * Hoja "Ingreso recurrente" (agregar, editar, eliminar): todo ocurre en la misma hoja y cada paso (elegir la
 * categoría o el método) reemplaza al anterior; "Volver" regresa un paso. Mientras algo se guarda no se puede salir.
 */
export function IncomeSheet({ income, onClose, onChanged }: Props) {
  const [step, setStep] = useState<Step>('form');
  // Al guardar un ingreso cuyo día es hoy (nuevo o reactivado) se pide confirmar antes
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // El ingreso ya no existe: la única acción que queda es volver a la lista
  const [gone, setGone] = useState(false);

  const { markAttempt, changed, leave } = useLeaveSheet(onChanged, onClose);
  const form = useRecurringForm({
    income,
    markAttempt,
    onChanged: changed,
    onClose,
    onSettled: () => setGone(true),
    retry: askOrSave,
  });

  function back() {
    if (form.saving) return;
    if (gone || step === 'form') return leave();
    setStep('form');
  }

  async function askOrSave(): Promise<void> {
    const parsed = form.parse();
    if ('data' in parsed && form.warnsToday(parsed.data)) setAsking(true);
    else await form.save();
  }

  if (form.replayed) return <ReplayedSheet title={TITLE.form} onClose={leave} />;

  return (
    <SheetFrame title={TITLE[step]} onClose={back} locked={form.saving}>
      {step === 'category' ? (
        <View className="pt-4">
          <CategoryList
            type="INCOME"
            selectedItem={form.categoryId}
            onSelect={(picked) => {
              form.pickCategory(picked);
              setStep('form');
            }}
          />
        </View>
      ) : step === 'method' ? (
        <MethodStep
          selected={form.method}
          onSelect={(picked) => {
            form.setMethod(picked);
            setStep('form');
          }}
        />
      ) : (
        <IncomeFields
          form={form}
          income={income}
          gone={gone}
          onStep={setStep}
          onSave={() => void askOrSave()}
          onDelete={() => setDeleting(true)}
        />
      )}
      {asking ? (
        <TodayDialog
          detail={income ? t('todayOnReactivate') : t('todayOnCreate')}
          onBack={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            void form.save();
          }}
        />
      ) : null}

      {income && deleting ? (
        <DeleteDialog
          title={t('deleteRecurringQuestion')}
          detail={t('deleteRecurringDetail')}
          deleteItem={async () => {
            await prepareChange();
            await deleteRecurringIncome(income.id);
          }}
          doneText={t('recurringDeletedToast')}
          errorMessage={deleteRecurringErrorMessage}
          onCancel={() => setDeleting(false)}
          onDeleted={() => {
            changed();
            onClose();
          }}
        />
      ) : null}
    </SheetFrame>
  );
}
