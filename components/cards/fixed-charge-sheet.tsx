import { signedPesos } from '@/lib/utils/money';
import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { DoubtNotice } from '@/components/common/doubt-notice';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  Field,
  SwitchField,
  TextField,
  FIELD_STYLE,
  FormSheet,
  ReplayedSheet,
} from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  updateFixedCharge,
  createFixedCharge,
  deleteFixedCharge,
  type FixedCharge,
  type FixedChargeData,
} from '@/lib/api/cards';
import {
  fixedChargeFields,
  parseFixedCharge,
  deleteFixedChargeErrorMessage,
  saveFixedChargeErrorMessage,
  onlyChanged,
} from '@/lib/domain/cards';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useState } from 'react';

type Props = {
  cardId: string;
  /** El cargo que se edita, o null para uno nuevo. */
  charge: FixedCharge | null;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se eliminó o ya no existe): la lista debe volver a cargarse. */
  onChanged: () => void;
};

/**
 * Hoja "Nuevo cargo fijo" / "Editar cargo fijo": descripción, valor al mes y si está activo este mes (así se activa
 * o desactiva un cargo). Al editar envía solo lo que cambió y suma "Eliminar cargo fijo".
 */
export function FixedChargeSheet({ cardId, charge, onClose, onChanged }: Props) {
  const initial = fixedChargeFields(charge);
  const [description, setDescription] = useState(initial.description);
  const [value, setValue] = useState(initial.value);
  const [active, setActive] = useState(initial.active);
  const [confirming, setConfirming] = useState(false);

  const { notice, saving, doubt, replayed, clearNotice, save } = useSaveSheet<FixedChargeData>({
    form: `fixed-charge:${cardId}`,
    onLeave: onChanged,
    parse: () => parseFixedCharge(description, value, active),
    edit: charge && {
      changes: (data) => onlyChanged<FixedChargeData>(charge, data),
      submit: (changes) => updateFixedCharge(cardId, charge.id, changes),
    },
    create: (data, key) => createFixedCharge(cardId, data, key),
    errorMessage: saveFixedChargeErrorMessage,
    onChanged,
    onClose,
  });

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change =
    <T,>(setter: (value: T) => void) =>
    (next: T) => {
      setter(next);
      clearNotice();
    };

  const doubtNotice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={doubt === at} text={t('maybeSavedFixedCharge')} />
  );

  if (replayed) return <ReplayedSheet title={t('newFixedCharge')} onClose={onClose} />;

  return (
    <>
      <FormSheet
        doubt={doubtNotice('bottom')}
        title={charge ? t('editFixedCharge') : t('newFixedCharge')}
        onClose={onClose}
        notice={notice}
        saving={saving}
        saveText={t('saveFixedCharge')}
        onSave={() => {
          void save();
        }}
        actions={
          charge ? (
            <Button
              variant="outline"
              className="mt-3 h-[50px] w-full"
              disabled={saving}
              onPress={() => setConfirming(true)}
            >
              <Text className="font-semibold text-destructive">{t('deleteFixedCharge')}</Text>
            </Button>
          ) : null
        }
      >
        {doubtNotice('top')}
        <TextField
          label={t('chargeDescription')}
          value={description}
          onChange={change(setDescription)}
          placeholder={t('chargeExample')}
        />
        <Field label={t('monthlyValue')}>
          <AmountField value={value} onChange={change(setValue)} className={FIELD_STYLE} />
        </Field>
        <SwitchField label={t('activeThisMonth')} value={active} onChange={change(setActive)} />
      </FormSheet>

      {charge && confirming ? (
        <DeleteDialog
          title={t('deleteChargeQuestion')}
          detail={t('deleteChargeDetail')(charge.description, signedPesos(charge.value))}
          deleteItem={() => deleteFixedCharge(cardId, charge.id)}
          errorMessage={deleteFixedChargeErrorMessage}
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
