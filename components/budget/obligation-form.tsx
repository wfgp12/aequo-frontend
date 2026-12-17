import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { Field, FIELD_STYLE, FormFooter, TextField } from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { FixedObligation } from '@/lib/api/budgets';
import type { useObligationForm } from '@/lib/hooks/use-obligation-form';
import { cn } from '@/lib/utils/utils';
import { Pressable } from 'react-native';

const MAX_NAME = 100;

/** El campo "Categoría": una fila que abre el selector y muestra la elegida. */
function CategoryField({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <Field label={t('category')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('category')}, ${name}`}
        onPress={onPress}
        className="h-12 flex-row items-center justify-between rounded-lg border border-border bg-card px-3"
      >
        <Text className={cn(name === t('chooseCategory') && 'text-muted-foreground')}>{name}</Text>
        <Text variant="muted">›</Text>
      </Pressable>
    </Field>
  );
}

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
  return (
    <>
      <TextField
        label={t('name')}
        value={form.description}
        onChange={form.setDescription}
        placeholder={t('expenseExample')}
        maxLength={MAX_NAME}
      />
      <CategoryField name={form.categoryText} onPress={onChooseCategory} />
      <Field label={t('estimatedMonthly')}>
        <AmountField value={form.value} onChange={form.setValue} className={FIELD_STYLE} />
      </Field>
      {obligation ? null : (
        <Text variant="muted" className="mt-4 text-xs">
          {t('fixedExpenseNote')}
        </Text>
      )}
      <FormFooter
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
