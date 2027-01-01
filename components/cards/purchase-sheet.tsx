import { AmountField } from '@/components/common/amount-field';
import { Calendar } from '@/components/common/calendar';
import { MonthSelector } from '@/components/common/month-selector';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  Field,
  FIELD_STYLE,
  FormSheet,
  SelectField,
  TextField,
} from '@/components/cards/form-sheet';
import { CategoryList } from '@/components/categories/category-list';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { deletePurchase, updatePurchase, type CreditPurchase } from '@/lib/api/cards';
import type { Category } from '@/lib/api/categories';
import { MAX_DESCRIPTION } from '@/lib/api/transactions';
import {
  deletePurchaseErrorMessage,
  isPurchaseGone,
  onlyChanged,
  parsePurchase,
  purchaseFields,
  savePurchaseChangesErrorMessage,
  shownPurchase,
  type PurchaseFields,
} from '@/lib/domain/cards';
import { categoryName } from '@/lib/domain/categories';
import { mayBeSaved } from '@/lib/domain/pending-saves';
import { t } from '@/lib/domain/texts';
import { useCategories } from '@/lib/hooks/use-categories';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { formatDdMmYyyy } from '@/lib/utils/dates';
import { digitsOnly, signedPesos } from '@/lib/utils/money';
import { useRef, useState } from 'react';
import { View } from 'react-native';

const savedText = (advance: boolean) => t(advance ? 'advanceSavedToast' : 'purchaseSavedToast');
const deletedText = (advance: boolean) =>
  t(advance ? 'advanceDeletedToast' : 'purchaseDeletedToast');

type Selector = 'category' | 'date';

/** La categoría de una compra: su nombre (o "Elegir" mientras no se sabe) y el selector, solo de egresos. */
function CategoryField({
  categoryId,
  chosen,
  open,
  onToggle,
  onSelect,
}: {
  categoryId: string | null;
  chosen: Category | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (category: Category) => void;
}) {
  const { data, failure, reload } = useCategories('EXPENSE');
  const category = chosen ?? data?.find((c) => c.id === categoryId);
  return (
    <>
      <SelectField
        label={t('category')}
        value={category ? categoryName(category) : t('choose')}
        isPlaceholder={!category}
        expanded={open}
        onPress={() => {
          // Si el nombre no llegó, se vuelve a pedir junto con el selector
          if (failure) reload();
          onToggle();
        }}
      />
      {open ? (
        <View className="mt-2">
          <CategoryList
            type="EXPENSE"
            selectedItem={category?.id ?? categoryId}
            onSelect={onSelect}
            onRetry={reload}
          />
        </View>
      ) : null}
    </>
  );
}

type Props = {
  cardId: string;
  purchase: CreditPurchase;
  onClose: () => void;
  /** Algo cambió (o pudo cambiar) en el servidor: la lista debe volver a cargarse. */
  onChanged: () => void;
};

/**
 * Hoja "Editar compra" / "Editar avance": todos los campos a la vista (el avance, sin categoría), "Guardar cambios"
 * que envía solo lo que cambió y "Eliminar", que siempre pide confirmar. No estima la cuota.
 */
export function PurchaseSheet({ cardId, purchase, onClose, onChanged }: Props) {
  const advance = purchase.type === 'CASH_ADVANCE';
  const [fields, setFields] = useState(() => purchaseFields(purchase));
  const [category, setCategory] = useState<Category | null>(null);
  const [open, setOpen] = useState<Selector | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [gone, setGone] = useState(false);
  // Sin respuesta o con un fallo del servidor puede que sí se haya guardado o eliminado: al salir se vuelve a pedir
  const unsure = useRef(false);

  async function send(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (e) {
      if (mayBeSaved(e)) unsure.current = true;
      if (isPurchaseGone(e)) setGone(true);
      throw e;
    }
  }

  const close = () => {
    if (unsure.current) onChanged();
    onClose();
  };

  const { notice, saving, clearNotice, save } = useSaveSheet({
    parse: () => parsePurchase(fields, category?.id),
    edit: {
      changes: (data) => onlyChanged(shownPurchase(purchase), data),
      submit: (changes) => send(() => updatePurchase(cardId, purchase.id, changes)),
    },
    savedText: savedText(advance),
    errorMessage: (e) => savePurchaseChangesErrorMessage(e, advance),
    onChanged,
    onClose: close,
  });

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change = (partial: Partial<PurchaseFields>) => {
    setFields((current) => ({ ...current, ...partial }));
    clearNotice();
  };
  const toggle = (selector: Selector) =>
    setOpen((current) => (current === selector ? null : selector));

  return (
    <FormSheet
      title={advance ? t('editAdvance') : t('editPurchase')}
      onClose={close}
      notice={notice}
      saving={saving}
      saveDisabled={gone}
      saveText={t('saveChanges')}
      onSave={() => {
        void save();
      }}
      actions={
        <Button
          variant="outline"
          className="mt-3 h-[50px] w-full"
          disabled={saving || gone}
          onPress={() => setConfirming(true)}
        >
          <Text className="font-semibold text-destructive">
            {advance ? t('deleteAdvance') : t('deletePurchase')}
          </Text>
        </Button>
      }
    >
      <TextField
        label={t('descriptionLabel')}
        value={fields.description}
        onChange={(description) => change({ description })}
        maxLength={MAX_DESCRIPTION}
      />
      {advance ? null : (
        <CategoryField
          categoryId={purchase.categoryId}
          chosen={category}
          open={open === 'category'}
          onToggle={() => toggle('category')}
          onSelect={(next) => {
            setCategory(next);
            setOpen(null);
            clearNotice();
          }}
        />
      )}
      <Field label={t('amount')}>
        <AmountField
          value={fields.value}
          onChange={(value) => change({ value })}
          className={FIELD_STYLE}
        />
      </Field>
      <TextField
        label={t('installmentCount')}
        value={fields.installments}
        onChange={(text) => change({ installments: digitsOnly(text).slice(0, 2) })}
        keyboardType="number-pad"
        maxLength={2}
      />
      <Field label={t('firstPaymentMonth')}>
        <MonthSelector
          month={fields.firstPayment}
          onChange={(firstPayment) => change({ firstPayment })}
        />
      </Field>
      <SelectField
        label={t('date')}
        value={formatDdMmYyyy(fields.date)}
        expanded={open === 'date'}
        onPress={() => toggle('date')}
      />
      {open === 'date' ? (
        <View className="mt-2">
          <Calendar
            value={fields.date}
            onSelect={(date) => {
              change({ date });
              setOpen(null);
            }}
          />
        </View>
      ) : null}
      {confirming ? (
        <DeleteDialog
          title={advance ? t('deleteAdvanceQuestion') : t('deletePurchaseQuestion')}
          detail={t(advance ? 'deleteAdvanceDetail' : 'deletePurchaseDetail')(
            purchaseFields(purchase).description,
            signedPesos(purchase.value),
          )}
          deleteItem={() => send(() => deletePurchase(cardId, purchase.id))}
          doneText={deletedText(advance)}
          errorMessage={(e) => deletePurchaseErrorMessage(e, advance)}
          onCancel={() => setConfirming(false)}
          onDeleted={() => {
            onChanged();
            onClose();
          }}
        />
      ) : null}
    </FormSheet>
  );
}
