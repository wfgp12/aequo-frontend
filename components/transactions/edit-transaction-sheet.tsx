import { pressedState } from '@/lib/utils/a11y';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { SlideUp } from '@/components/common/slide-up';
import { categoryName } from '@/lib/domain/categories';
import { KeyboardAvoider } from '@/components/common/keyboard-avoider';
import { t } from '@/lib/domain/texts';
import { Calendar } from '@/components/common/calendar';
import { AmountField } from '@/components/common/amount-field';
import { CategoryList } from '@/components/categories/category-list';
import { DeleteTransactionDialog } from '@/components/transactions/delete-transaction-dialog';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { TransactionType } from '@/lib/api/categories';
import { updateTransaction, MAX_DESCRIPTION, type ListedTransaction } from '@/lib/api/transactions';
import { isApiStatus, isResourceGone } from '@/lib/domain/errors';
import { formatDdMmYyyy } from '@/lib/utils/dates';
import {
  CARD_NOTICE_ON_EDIT,
  paymentMethodOptions,
  type PaymentMethodOption,
} from '@/lib/domain/payment-methods';
import {
  categoryNotice,
  formChanges,
  PAYMENT_METHOD_LABEL,
  formFromTransaction,
  saveTransactionErrorMessage,
  type TransactionForm,
} from '@/lib/domain/transactions';
import { cn } from '@/lib/utils/utils';
import { useRef, useState, type ReactNode } from 'react';
import { Lock, Pressable } from '@/components/ui/lock';
import { ActivityIndicator, Modal, ScrollView, View } from 'react-native';

type Selector = 'category' | 'method' | 'date' | null;

type Props = {
  item: ListedTransaction;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se eliminó o ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
  /** `sheet` es la hoja modal del móvil; `panel` es el panel lateral de escritorio. */
  variant?: 'sheet' | 'panel';
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="mt-4">
      <Text variant="muted" className="mb-1 text-xs font-semibold">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** Campo con una fila tocable que muestra el valor actual y, al abrirse, despliega su selector debajo. */
function SelectorField({
  label,
  value,
  open,
  onPress,
  children,
}: {
  label: string;
  value: string;
  open: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Field label={label}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={onPress}
        className="h-12 flex-row items-center justify-between rounded-lg border border-border bg-card px-3"
      >
        <Text className={cn(value === '' && 'text-muted-foreground')}>{value || t('choose')}</Text>
        <Icon name={open ? 'up' : 'down'} size={20} tone="muted" />
      </Pressable>
      {open ? <View className="mt-2">{children}</View> : null}
    </Field>
  );
}

function TypeSelector({
  type,
  onChange,
}: {
  type: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  return (
    <View className="mt-4 flex-row gap-2 rounded-full bg-muted p-1">
      {(['INCOME', 'EXPENSE'] as const).map((value) => {
        const label = value === 'INCOME' ? t('income') : t('expense');
        return (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={label}
            {...pressedState(type === value)}
            onPress={() => onChange(value)}
            className={cn(
              'h-10 flex-1 items-center justify-center rounded-full',
              type === value && 'bg-foreground',
            )}
          >
            <Text className={cn('text-sm font-semibold', type === value && 'text-background')}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MethodOptions({
  type,
  notice,
  onSelect,
}: {
  type: TransactionType;
  notice: string | null;
  onSelect: (value: PaymentMethodOption['value']) => void;
}) {
  return (
    <View className="gap-2">
      {paymentMethodOptions(type).map((o) => (
        <Pressable
          key={o.value}
          accessibilityRole="button"
          accessibilityLabel={o.label}
          onPress={() => onSelect(o.value)}
          className="h-12 flex-row items-center gap-3 rounded-lg border border-border bg-card px-3"
        >
          <View className="size-5 rounded-full bg-muted dark:bg-muted-foreground/25" />
          <Text>{o.label}</Text>
        </Pressable>
      ))}
      {notice ? (
        <Text variant="muted" role="alert" className="text-xs">
          {notice}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Hoja "Editar movimiento" del wireframe de Figma: todos los campos a la vista, "Guardar cambios" que envía solo
 * lo que cambió, y "Eliminar movimiento", que siempre pide confirmar.
 */
export function EditTransactionSheet({ item, onClose, onChanged, variant = 'sheet' }: Props) {
  const [form, setForm] = useState<TransactionForm>(() => formFromTransaction(item));
  const [open, setOpen] = useState<Selector>(null);
  const [methodNotice, setMethodNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el botón deshabilitado
  const inFlight = useRef(false);

  const change = (partial: Partial<TransactionForm>) => setForm((f) => ({ ...f, ...partial }));
  const toggle = (selector: Exclude<Selector, null>) => {
    // El aviso de la tarjeta de crédito solo explica dentro de la lista de métodos: al abrir o cerrar un campo se va
    setMethodNotice(null);
    setOpen((current) => (current === selector ? null : selector));
  };

  function changeType(type: TransactionType) {
    if (type === form.type) return;
    // Cada tipo tiene sus propias categorías: al cambiar hay que elegir una del tipo nuevo
    // (si el usuario vuelve al tipo original, se recupera la categoría original)
    change({ type, category: type === item.type ? formFromTransaction(item).category : null });
    setOpen(null);
    setMethodNotice(null);
    setError(null);
  }

  function selectMethod(value: PaymentMethodOption['value']) {
    if (value === 'CREDIT_CARD') {
      setMethodNotice(CARD_NOTICE_ON_EDIT);
      return;
    }
    setMethodNotice(null);
    change({ method: value });
    setOpen(null);
  }

  async function save() {
    if (inFlight.current) return;
    if (!form.category) {
      setError(categoryNotice(form.type));
      return;
    }
    const changes = formChanges(item, form);
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    inFlight.current = true;
    setError(null);
    setSaving(true);
    try {
      await updateTransaction(item.id, changes);
      onChanged();
      onClose();
    } catch (e) {
      // Si ya no existe, la lista debe dejar de mostrarlo aunque la hoja siga abierta con el aviso
      if (isResourceGone(e)) onChanged();
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (!isApiStatus(e, 401)) setError(saveTransactionErrorMessage(e));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  const close = () => {
    if (!saving) onClose();
  };
  const header = (title: string) => (
    <View className="flex-row items-center justify-between">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('close')}
        onPress={onClose}
        className="min-h-11 min-w-11 items-center justify-center"
      >
        <Icon name="close" size={20} />
      </Pressable>
      <Text className="text-lg font-semibold">{title}</Text>
      <View className="w-11" />
    </View>
  );

  const content = (
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <TypeSelector type={form.type} onChange={changeType} />

      <Field label={t('amount')}>
        <AmountField
          value={form.value}
          onChange={(value) => change({ value })}
          className="h-12 rounded-lg border border-border bg-card px-3 text-[16px]"
        />
      </Field>

      <SelectorField
        label={t('category')}
        value={form.category ? categoryName(form.category) : ''}
        open={open === 'category'}
        onPress={() => toggle('category')}
      >
        <CategoryList
          type={form.type}
          selectedItem={form.category?.id}
          onSelect={(category) => {
            change({ category });
            setError(null);
            setOpen(null);
          }}
        />
      </SelectorField>

      <SelectorField
        label={t('paymentMethod')}
        value={PAYMENT_METHOD_LABEL[form.method]}
        open={open === 'method'}
        onPress={() => toggle('method')}
      >
        <MethodOptions type={form.type} notice={methodNotice} onSelect={selectMethod} />
      </SelectorField>

      <SelectorField
        label={t('date')}
        value={formatDdMmYyyy(form.date)}
        open={open === 'date'}
        onPress={() => toggle('date')}
      >
        <Calendar
          value={form.date}
          onSelect={(date) => {
            change({ date });
            setOpen(null);
          }}
        />
      </SelectorField>

      <Field label={t('description')}>
        <Input
          value={form.description}
          onChangeText={(description) => change({ description })}
          placeholder={t('addNote')}
          maxLength={MAX_DESCRIPTION}
          accessibilityLabel={t('description')}
          className="h-12 rounded-lg border border-border bg-card px-3 text-foreground"
        />
      </Field>

      {error ? (
        <Text variant="muted" role="alert" className="mt-4 text-center text-xs text-destructive">
          {error}
        </Text>
      ) : null}

      <Button
        className="mt-4 h-[50px] w-full"
        disabled={Number(form.value) <= 0 || saving}
        onPress={() => {
          void save();
        }}
      >
        {saving ? <ActivityIndicator /> : <Text className="font-semibold">{t('saveChanges')}</Text>}
      </Button>
      <Button
        variant="outline"
        className="mt-3 h-[50px] w-full"
        disabled={saving}
        onPress={() => setConfirming(true)}
      >
        <Text className="font-semibold text-destructive">{t('deleteTransaction')}</Text>
      </Button>
    </ScrollView>
  );

  // Va dentro de la ventana de la hoja: iOS no presenta un segundo Modal al lado del primero
  const confirmation = confirming ? (
    <DeleteTransactionDialog
      item={item}
      onCancel={() => setConfirming(false)}
      onDeleted={() => {
        onChanged();
        onClose();
      }}
    />
  ) : null;

  const panelOrSheet =
    variant === 'panel' ? (
      <View className="max-w-[420px] flex-1 rounded-xl border border-border bg-card px-5 pb-6 pt-4">
        {header(t('transactionDetail'))}
        {content}
        {confirmation}
      </View>
    ) : (
      <Modal transparent animationType="fade" onRequestClose={close}>
        <KeyboardAvoider offset={0}>
          <View className="flex-1 justify-end bg-black/50 pt-12">
            <SlideUp onClose={close}>
              <View
                accessibilityViewIsModal
                className="max-h-[720px] w-full shrink max-w-[420px] self-center rounded-t-3xl bg-background px-5 pb-6 pt-4"
              >
                {header(t('editTransaction'))}
                {content}
                {confirmation}
              </View>
            </SlideUp>
          </View>
        </KeyboardAvoider>
      </Modal>
    );

  return <Lock locked={saving}>{panelOrSheet}</Lock>;
}
