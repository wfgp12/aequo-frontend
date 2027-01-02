import {
  payFixedObligation,
  type FixedObligation,
  type ObligationPayment,
} from '@/lib/api/budgets';
import { useFeedback } from '@/components/common/feedback';
import { isObligationSettled, payErrorMessage } from '@/lib/domain/budgets';
import { t } from '@/lib/domain/texts';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import { useRef } from 'react';

type Options = {
  /** El gasto fijo que se paga; null en la hoja de uno nuevo, donde no hay nada que pagar. */
  obligationId: string | null;
  markAttempt: () => void;
  /** Algo cambió en el servidor (se pagó o se descubrió que ya está pagado o ya no existe). */
  onChanged: () => void;
  onClose: () => void;
  /** El gasto ya está pagado o ya no existe: no se puede guardar otra vez. */
  onSettled: () => void;
};

/**
 * Guardar el pago de un gasto fijo: valida antes de llamar, protege el doble toque y conserva la clave de idempotencia
 * mientras lo que se envía no cambie, así un reintento no registra dos pagos. `onFailure` deja que cada forma de pagar
 * reaccione a un fallo (por ejemplo, pedir de nuevo su lista).
 */
export function usePayObligation({
  obligationId,
  markAttempt,
  onChanged,
  onClose,
  onSettled,
}: Options) {
  const { toast } = useFeedback();
  // Lo último que se quiso pagar: «Reintentar» lo repite
  const last = useRef<(() => unknown) | null>(null);
  const record = useSaveRecord<FixedObligation>({
    form: obligationId && `obligation-payment:${obligationId}`,
    retry: () => last.current?.(),
    onSaved: () => {
      toast(t('paymentSavedToast'));
      onChanged();
      onClose();
    },
  });

  function submit(parsed: ParseResult<ObligationPayment>, onFailure?: (e: unknown) => void) {
    if (obligationId === null) return;
    if ('error' in parsed) {
      record.setNotice(parsed.error);
      return;
    }
    const { data } = parsed;
    last.current = () => submit(parsed, onFailure);
    return record.save(
      data,
      async (key) => {
        markAttempt();
        try {
          return await payFixedObligation(obligationId, data, key);
        } catch (e) {
          if (isObligationSettled(e)) {
            onSettled();
            onChanged();
          }
          onFailure?.(e);
          throw e;
        }
      },
      payErrorMessage,
      // Elegir un egreso o una compra no crea dinero y el servidor impide pagar dos veces (criteria/16, D3)
      'expense' in data,
    );
  }

  return {
    pay(...args: Parameters<typeof submit>) {
      void submit(...args);
    },
    saving: record.saving,
    notice: record.error,
    doubt: record.doubt,
    replayed: record.replayed,
    clearNotice: () => record.setNotice(null),
  };
}
