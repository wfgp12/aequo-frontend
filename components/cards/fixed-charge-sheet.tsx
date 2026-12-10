import { AmountField } from '@/components/common/amount-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  Field,
  SwitchField,
  TextField,
  FIELD_STYLE,
  FormSheet,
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
  perMonthText,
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

  const { notice, saving, clearNotice, save } = useSaveSheet<FixedChargeData>({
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

  return (
    <>
      <FormSheet
        title={charge ? 'Editar cargo fijo' : 'Nuevo cargo fijo'}
        onClose={onClose}
        notice={notice}
        saving={saving}
        saveText="Guardar cargo fijo"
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
              <Text className="font-semibold text-destructive">Eliminar cargo fijo</Text>
            </Button>
          ) : null
        }
      >
        <TextField
          label="Descripción"
          value={description}
          onChange={change(setDescription)}
          placeholder="Ej: Netflix"
        />
        <Field label="Valor al mes">
          <AmountField value={value} onChange={change(setValue)} className={FIELD_STYLE} />
        </Field>
        <SwitchField label="Activo este mes" value={active} onChange={change(setActive)} />
      </FormSheet>

      {charge && confirming ? (
        <DeleteDialog
          title="¿Eliminar este cargo fijo?"
          detail={`${charge.description} · ${perMonthText(charge.value)}. Esta acción no se puede deshacer.`}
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
