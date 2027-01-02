import { t } from '@/lib/domain/texts';
import { DeleteDialog } from '@/components/cards/delete-dialog';
import {
  deleteFixedObligation,
  undoFixedObligationPayment,
  type FixedObligation,
} from '@/lib/api/budgets';
import { removeObligationErrorMessage, undoErrorMessage } from '@/lib/domain/budgets';
import { monthInWords } from '@/lib/utils/dates';

export type DialogKind = 'remove' | 'undo';

type Props = {
  obligation: FixedObligation;
  dialog: DialogKind;
  onCancel: () => void;
  /** Se quitó o se deshizo (o ya no existía): la hoja se cierra y la pantalla vuelve a cargarse. */
  onDone: () => void;
};

/** La confirmación de quitar el gasto del mes o de deshacer su pago: nunca se hace sin preguntar. */
export function ObligationDialog({ obligation, dialog, onCancel, onDone }: Props) {
  if (dialog === 'remove') {
    return (
      <DeleteDialog
        title={t('removeExpenseQuestion')}
        detail={t('removeExpenseDetail')(obligation.description, monthInWords(obligation.period))}
        deleteItem={() => deleteFixedObligation(obligation.id)}
        verb="takeOut"
        doneText={t('obligationRemovedToast')}
        errorMessage={removeObligationErrorMessage}
        onCancel={onCancel}
        onDeleted={onDone}
      />
    );
  }

  // Un pago con tarjeta se hizo con una compra; el otro, con un movimiento: ninguno de los dos se borra
  const detail = obligation.purchaseId ? t('undoDetailCard') : t('undoDetailTransaction');
  return (
    <DeleteDialog
      title={t('undoPaymentQuestion')}
      detail={detail(obligation.description)}
      confirmText={t('undoPayment')}
      deleteItem={() => undoFixedObligationPayment(obligation.id)}
      verb="undo"
      doneText={t('paymentUndoneToast')}
      errorMessage={undoErrorMessage}
      onCancel={onCancel}
      onDeleted={onDone}
    />
  );
}
