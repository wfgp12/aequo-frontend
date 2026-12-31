import { Input } from '@/components/ui/input';
import { CategoryList } from '@/components/categories/category-list';
import { AmountField } from '@/components/common/amount-field';
import { DateSelector } from '@/components/common/date-selector';
import { PillSelector } from '@/components/common/pill-selector';
import { CardSection } from '@/components/register/card-section';
import { DebtOption } from '@/components/register/debt-option';
import { FormActions } from '@/components/register/form-actions';
import { FormHeader } from '@/components/register/form-header';
import { FormSummary } from '@/components/register/form-summary';
import { installmentCount } from '@/components/register/installments-step';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { MAX_DESCRIPTION } from '@/lib/api/transactions';
import { initialCardChoice, type CardChoice } from '@/lib/domain/cards';
import type { TransactionData } from '@/lib/domain/drafts';
import { paymentMethodOptions } from '@/lib/domain/payment-methods';
import { t } from '@/lib/domain/texts';
import { useInstallmentPreview, type PreviewState } from '@/lib/hooks/use-installment-preview';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

type Props = {
  type: TransactionType;
  data: TransactionData;
  saving: boolean;
  error: string | null;
  change: (partial: Partial<TransactionData>) => void;
  changeChoice: (partial: Partial<CardChoice>) => void;
  /** Registrar un abono o un préstamo en lugar de un movimiento con categoría. */
  onDebt: () => void;
  onSave: () => void;
  onClose: () => void;
  /** Lo que va bajo el encabezado: el aviso del borrador recuperado. */
  notice: ReactNode;
};

function Field({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="text-lg font-semibold">{title}</Text>
      {children}
    </View>
  );
}

/** Se puede guardar con valor, categoría y método; con tarjeta, además la tarjeta y su cuota estimada a la vista. */
function canSaveForm({ value, category, method, choice }: TransactionData, view: PreviewState) {
  if (!(Number(value) > 0) || !category || !method) return false;
  return method !== 'CREDIT_CARD' || (choice.card !== null && view.status === 'ready');
}

/** La cuota estimada para lo elegido: sin tarjeta, sin valor o con cuotas que no son válidas no hay nada que estimar. */
function useEstimate({ value, method, choice }: TransactionData) {
  const wantsPreview = method === 'CREDIT_CARD' && choice.card !== null && Number(value) > 0;
  return useInstallmentPreview(
    choice.card?.id ?? '',
    Number(value),
    wantsPreview ? installmentCount(choice) : null,
    choice.firstPayment,
  );
}

/** La elección de la tarjeta con la estimación vigente, que es la que muestra el resumen (null si aún no llega). */
const estimatedChoice = (choice: CardChoice, view: PreviewState): CardChoice => ({
  ...choice,
  preview: view.status === 'ready' ? view.installment : null,
});

/** La nota opcional: se corta en el máximo que acepta el backend. */
function NoteField({
  description,
  saving,
  onChange,
}: {
  description: string;
  saving: boolean;
  onChange: (text: string) => void;
}) {
  return (
    <Field title={t('optionalNote')}>
      <Input
        value={description}
        onChangeText={(text) => onChange(text.slice(0, MAX_DESCRIPTION))}
        placeholder={t('noteExample')}
        accessibilityLabel={t('note')}
        maxLength={MAX_DESCRIPTION}
        editable={!saving}
        className="h-11 rounded-lg border border-input bg-background px-3 text-foreground"
      />
    </Field>
  );
}

/**
 * Formulario combinado del registro en escritorio (≥ 768 px): todo a la vista en dos columnas, sin pasos. Usa el mismo
 * estado y el mismo guardado que el flujo guiado de móvil; aquí solo se dibuja y se pide la cuota estimada.
 */
export function TransactionForm({
  type,
  data,
  saving,
  error,
  change,
  changeChoice,
  onDebt,
  onSave,
  onClose,
  notice,
}: Props) {
  const { value, category, method, date, description, choice } = data;
  const withCard = method === 'CREDIT_CARD';
  const { view, retry } = useEstimate(data);

  // Mientras guarda, ningún manejador cambia nada: el bloqueo no depende solo de que no se pueda tocar (teclado, lector)
  const whenIdle =
    <A,>(action: (arg: A) => void) =>
    (arg: A) => {
      if (!saving) action(arg);
    };
  const changeIdle = whenIdle(change);
  const changeChoiceIdle = whenIdle(changeChoice);
  const selectMethod = whenIdle((next: TransactionData['method']) => {
    // Al cambiar de método no se arrastra la tarjeta elegida antes
    if (next !== method) change({ method: next, choice: initialCardChoice() });
  });

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-6 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <FormHeader type={type} disabled={saving} />
      {notice}
      <View className="flex-row items-start gap-6">
        {/* Mientras guarda, nada de lo escrito o elegido se puede cambiar */}
        <View
          className="flex-1 gap-5"
          style={saving ? { pointerEvents: 'none' } : undefined}
          accessibilityState={{ disabled: saving }}
        >
          <Field title={t('amount')}>
            <AmountField
              value={value}
              onChange={(next) => changeIdle({ value: next })}
              editable={!saving}
              className="h-11 rounded-lg border border-input bg-background px-3"
            />
          </Field>
          <Field title={t(type === 'EXPENSE' ? 'expenseType' : 'incomeType')}>
            <DebtOption
              type={type}
              onPress={() => {
                if (!saving) onDebt();
              }}
            />
            <CategoryList
              byUsage
              type={type}
              selectedItem={category?.id ?? null}
              onSelect={(selected) => changeIdle({ category: selected })}
            />
          </Field>
          <Field title={t('paymentMethod')}>
            <PillSelector
              options={paymentMethodOptions(type)}
              value={method}
              onSelect={selectMethod}
            />
          </Field>
          {withCard ? (
            <CardSection choice={choice} onChange={changeChoiceIdle} view={view} onRetry={retry} />
          ) : null}
          <Field title={t('date')}>
            <DateSelector
              date={date}
              onChange={(next) => changeIdle({ date: next })}
              disabled={saving}
              caption={t('selectedDate')}
            />
          </Field>
        </View>

        <View className="w-[280px] gap-5">
          <NoteField
            description={description}
            saving={saving}
            onChange={(next) => changeIdle({ description: next })}
          />
          <FormSummary
            value={value}
            category={category}
            method={method}
            date={date}
            choice={withCard ? estimatedChoice(choice, view) : null}
          />
          <FormActions
            error={error}
            saving={saving}
            canSave={!saving && canSaveForm(data, view)}
            onSave={onSave}
            onCancel={onClose}
          />
        </View>
      </View>
    </ScrollView>
  );
}
