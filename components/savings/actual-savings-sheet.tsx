import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import { Field, FIELD_STYLE, FormSheet } from '@/components/cards/form-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { saveActualSavings, getMonthGoal } from '@/lib/api/savings';
import { ApiError } from '@/lib/api/client';
import { isCase, changeErrorMessage } from '@/lib/domain/errors';
import { monthInWords } from '@/lib/utils/dates';
import { useSaveSheet } from '@/lib/hooks/use-save-sheet';
import { useState } from 'react';

/**
 * Guarda lo anotado en la meta de ese mes. El acumulado no trae el id de la meta, así que se consulta al guardar;
 * si el mes ya no tiene meta se trata igual que el 404 del backend.
 */
async function recordSavings(period: string, actualSavings: number) {
  const goal = await getMonthGoal(period);
  if (!goal) throw new ApiError(404, 'Meta de ahorro no encontrada');
  await saveActualSavings(goal.id, actualSavings);
}

const saveTransactionErrorMessage = (e: unknown) =>
  isCase(e, 404, 'GOAL_NOT_FOUND')
    ? t('monthWithoutGoal')
    : changeErrorMessage(e, t('recordFailed'));

const deleteErrorMessage = (e: unknown) => changeErrorMessage(e, t('deleteRecordedFailed'));

type Props = {
  /** YYYY-MM */
  period: string;
  /** Lo que está anotado en ese mes (0 si no hay nada). */
  actualSavings: number;
  onClose: () => void;
  /** Algo cambió en el servidor (se anotó, se borró o el mes ya no tiene meta). */
  onChanged: () => void;
};

/** Hoja "Ahorro de <mes>": escribir cuánto se pudo ahorrar ese mes o borrar lo anotado (con confirmación). */
export function ActualSavingsSheet({ period, actualSavings, onClose, onChanged }: Props) {
  const saved = Math.round(actualSavings);
  // El campo solo escribe pesos positivos: un negativo guardado por otro medio empieza vacío
  const [value, setValue] = useState(saved > 0 ? String(saved) : '');
  const [confirming, setConfirming] = useState(false);
  const month = monthInWords(period);

  const { notice, saving, clearNotice, save } = useSaveSheet<{ actualSavings: number }>({
    parse: () =>
      value ? { data: { actualSavings: Number(value) } } : { error: t('savedRequired') },
    edit: {
      changes: (data) => (data.actualSavings === saved ? {} : data),
      submit: () => recordSavings(period, Number(value)),
    },
    // La meta del mes ya existe: aquí siempre se edita, nunca se crea
    create: async () => {},
    errorMessage: saveTransactionErrorMessage,
    onChanged,
    onClose,
  });

  return (
    <>
      <FormSheet
        title={t('savingsFor')(month)}
        onClose={onClose}
        notice={notice}
        saving={saving}
        saveText={t('recordSavings')}
        onSave={() => {
          void save();
        }}
        actions={
          actualSavings !== 0 ? (
            <Button
              variant="outline"
              className="mt-3 h-[50px] w-full"
              disabled={saving}
              onPress={() => setConfirming(true)}
            >
              <Text className="font-semibold text-destructive">{t('deleteRecorded')}</Text>
            </Button>
          ) : null
        }
      >
        <Field label={t('howMuchSaved')}>
          <AmountField
            value={value}
            onChange={(digits) => {
              setValue(digits);
              clearNotice();
            }}
            className={FIELD_STYLE}
          />
        </Field>
        <Text variant="muted" className="mt-2 text-xs">
          {t('savedHelp')}
        </Text>
      </FormSheet>

      {confirming ? (
        <DeleteDialog
          title={t('deleteRecordedQuestion')}
          detail={t('deleteRecordedDetail')(month)}
          deleteItem={() => recordSavings(period, 0)}
          errorMessage={deleteErrorMessage}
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
