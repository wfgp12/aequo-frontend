import { t } from '@/lib/domain/texts';
import { normalizePercentage } from '@/components/savings/percentage-field';
import { AmountField } from '@/components/common/amount-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  Field,
  FIELD_STYLE,
  SwitchField,
  TextField,
  FormSheet,
} from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { updateCard, createCard, deleteCard, type CardData, type Card } from '@/lib/api/cards';
import {
  cardFields,
  parseCard,
  deleteCardErrorMessage,
  saveCardErrorMessage,
  onlyChanged,
  type CardFields,
} from '@/lib/domain/cards';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { digitsOnly } from '@/lib/utils/money';

type Props = {
  /** La tarjeta que se edita, o null para una nueva. */
  card: Card | null;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se eliminó o ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
  /** Si se da, al eliminar la tarjeta se llama a esto en vez de `onChanged` (volver a pedir algo que ya no existe no sirve). */
  onDeleted?: () => void;
};

/**
 * Hoja "Nueva tarjeta" / "Editar tarjeta": alias, tasa de interés, si las compras a 1 cuota van sin intereses y,
 * opcionales, el cupo y los días de corte y de pago.
 * Al editar envía solo lo que cambió (así se cambia la tasa) y suma "Cargos fijos" y "Eliminar tarjeta".
 */
export function CardSheet({ card, onClose, onChanged, onDeleted }: Props) {
  const router = useRouter();
  const initial = cardFields(card);
  const [fields, setFields] = useState(initial);
  const [confirming, setConfirming] = useState(false);

  const { notice, saving, clearNotice, save } = useSaveSheet<CardData>({
    parse: () => parseCard(fields, initial),
    edit: card && {
      changes: (data) => onlyChanged<CardData>(card, data),
      submit: (changes) => updateCard(card.id, changes),
    },
    create: createCard,
    errorMessage: saveCardErrorMessage,
    onChanged,
    onClose,
  });

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change =
    <K extends keyof CardFields>(field: K) =>
    (value: CardFields[K]) => {
      setFields((current) => ({ ...current, [field]: value }));
      clearNotice();
    };
  const changeDay = (field: 'cutoffDay' | 'paymentDay') => (text: string) =>
    change(field)(digitsOnly(text).slice(0, 2));

  function goToCharges(t: Card) {
    onClose();
    router.push({ pathname: '/cards/[id]/charges', params: { id: t.id, name: t.name } });
  }

  return (
    <>
      <FormSheet
        title={card ? t('editCard') : t('newCard')}
        onClose={onClose}
        notice={notice}
        saving={saving}
        saveText={t('saveCard')}
        onSave={() => {
          void save();
        }}
        actions={
          card ? (
            <>
              <Button
                variant="outline"
                className="mt-3 h-[50px] w-full"
                disabled={saving}
                onPress={() => goToCharges(card)}
              >
                <Text className="font-semibold">{t('fixedCharges')}</Text>
              </Button>
              <Button
                variant="outline"
                className="mt-3 h-[50px] w-full"
                disabled={saving}
                onPress={() => setConfirming(true)}
              >
                <Text className="font-semibold text-destructive">{t('deleteCard')}</Text>
              </Button>
            </>
          ) : null
        }
      >
        <TextField
          label={t('alias')}
          value={fields.alias}
          onChange={change('alias')}
          placeholder={t('aliasExample')}
        />
        <TextField
          label={t('interestRate')}
          value={fields.rate}
          onChange={(text) => change('rate')(normalizePercentage(text))}
          placeholder={t('rateExample')}
          keyboardType="decimal-pad"
        />
        {card ? (
          <Text variant="muted" className="mt-2 text-xs">
            {t('rateChangeNote')}
          </Text>
        ) : null}
        <SwitchField
          label={t('interestFreeSingle')}
          value={fields.singleInstallment}
          onChange={change('singleInstallment')}
        />
        <Field label={t('creditLimitField')}>
          <AmountField
            value={fields.creditLimit}
            onChange={change('creditLimit')}
            label={t('creditLimitField')}
            placeholder=""
            className={FIELD_STYLE}
          />
        </Field>
        <TextField
          label={t('cutoffDayField')}
          value={fields.cutoffDay}
          onChange={changeDay('cutoffDay')}
          keyboardType="number-pad"
        />
        <TextField
          label={t('paymentDayField')}
          value={fields.paymentDay}
          onChange={changeDay('paymentDay')}
          keyboardType="number-pad"
        />
      </FormSheet>

      {card && confirming ? (
        <DeleteDialog
          title={t('deleteCardQuestion')}
          detail={t('deleteCardDetail')(card.name)}
          deleteItem={() => deleteCard(card.id)}
          errorMessage={deleteCardErrorMessage}
          onCancel={() => setConfirming(false)}
          onDeleted={() => {
            (onDeleted ?? onChanged)();
            onClose();
          }}
        />
      ) : null}
    </>
  );
}
