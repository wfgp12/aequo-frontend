import { t } from '@/lib/domain/texts';
import { normalizePercentage } from '@/components/savings/percentage-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { SwitchField, TextField, FormSheet } from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { updateCard, createCard, deleteCard, type CardData, type Card } from '@/lib/api/cards';
import {
  cardFields,
  parseCard,
  deleteCardErrorMessage,
  saveCardErrorMessage,
  onlyChanged,
} from '@/lib/domain/cards';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useRouter } from 'expo-router';
import { useState } from 'react';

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
 * Hoja "Nueva tarjeta" / "Editar tarjeta": alias, tasa de interés y si las compras a 1 cuota van sin intereses.
 * Al editar envía solo lo que cambió (así se cambia la tasa) y suma "Cargos fijos" y "Eliminar tarjeta".
 */
export function CardSheet({ card, onClose, onChanged, onDeleted }: Props) {
  const router = useRouter();
  const initial = cardFields(card);
  const [alias, setAlias] = useState(initial.alias);
  const [rate, setRate] = useState(initial.rate);
  const [singleInstallment, setSingleInstallment] = useState(initial.singleInstallment);
  const [confirming, setConfirming] = useState(false);

  const { notice, saving, clearNotice, save } = useSaveSheet<CardData>({
    parse: () => parseCard(alias, rate, singleInstallment),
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
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      clearNotice();
    };

  function goToCharges(t: Card) {
    onClose();
    router.push({ pathname: '/cards/[id]/charges', params: { id: t.id, name: t.name } });
  }

  return (
    <>
      <FormSheet
        title={card ? 'Editar tarjeta' : t('newCard')}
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
                <Text className="font-semibold">Cargos fijos</Text>
              </Button>
              <Button
                variant="outline"
                className="mt-3 h-[50px] w-full"
                disabled={saving}
                onPress={() => setConfirming(true)}
              >
                <Text className="font-semibold text-destructive">Eliminar tarjeta</Text>
              </Button>
            </>
          ) : null
        }
      >
        <TextField
          label={t('alias')}
          value={alias}
          onChange={change(setAlias)}
          placeholder={t('aliasExample')}
        />
        <TextField
          label={t('interestRate')}
          value={rate}
          onChange={(text) => change(setRate)(normalizePercentage(text))}
          placeholder={t('rateExample')}
          keyboardType="decimal-pad"
        />
        {card ? (
          <Text variant="muted" className="mt-2 text-xs">
            Si cambias la tasa, aplica solo a las compras nuevas. Las anteriores conservan la que
            tenían.
          </Text>
        ) : null}
        <SwitchField
          label={t('interestFreeSingle')}
          value={singleInstallment}
          onChange={change(setSingleInstallment)}
        />
      </FormSheet>

      {card && confirming ? (
        <DeleteDialog
          title="¿Eliminar esta tarjeta?"
          detail={`${card.name}. Se eliminarán también sus cargos fijos. Esta acción no se puede deshacer.`}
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
