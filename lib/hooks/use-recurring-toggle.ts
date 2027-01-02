import { useFeedback } from '@/components/common/feedback';
import { TodayQuestion } from '@/components/recurring-incomes/today-dialog';
import { updateRecurringIncome, type RecurringIncome } from '@/lib/api/recurring-incomes';
import { isResourceGone } from '@/lib/domain/errors';
import { toggleRecurringErrorMessage, warnsOnReactivate } from '@/lib/domain/recurring-incomes';
import { t } from '@/lib/domain/texts';
import {
  generateAfterChange,
  isPrepareFailure,
  prepareChange,
} from '@/lib/session/recurring-generation';
import { createElement, useRef, useState } from 'react';

/**
 * El interruptor de cada ingreso de la lista: cambia solo `active`, después de generar lo pendiente. Cada interruptor
 * se bloquea mientras cambia, sin afectar a los demás. Reactivar un ingreso cuyo día es hoy pide confirmación antes.
 */
export function useRecurringToggle(onChanged: () => void) {
  const [busy, setBusy] = useState<string[]>([]);
  // El que se quiere reactivar y está esperando que el usuario confirme el aviso de "hoy es el día"
  const [asking, setAsking] = useState<RecurringIncome | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el interruptor
  const running = useRef(new Set<string>());
  const { toast, fail } = useFeedback();

  async function change(income: RecurringIncome) {
    if (running.current.has(income.id)) return;
    const active = !income.active;
    running.current.add(income.id);
    setBusy((ids) => [...ids, income.id]);
    try {
      await prepareChange();
      await updateRecurringIncome(income.id, { active });
      if (active) generateAfterChange();
      toast(t('recurringSavedToast'));
      onChanged();
    } catch (e) {
      if (isResourceGone(e)) onChanged();
      fail(e, toggleRecurringErrorMessage(e), 'change', {
        retry: () => change(income),
        alwaysRetry: isPrepareFailure(e),
        // Reintentar es volver a tocar el interruptor: si hoy es el día, se pregunta otra vez
        question: {
          needed: () => warnsOnReactivate(income),
          render: (onBack, onConfirm) =>
            createElement(TodayQuestion, { detail: t('todayOnReactivate'), onBack, onConfirm }),
        },
      });
    } finally {
      running.current.delete(income.id);
      setBusy((ids) => ids.filter((id) => id !== income.id));
    }
  }

  return {
    busy: (id: string) => busy.includes(id),
    asking,
    toggle(income: RecurringIncome) {
      if (warnsOnReactivate(income)) setAsking(income);
      else void change(income);
    },
    dismissAsking: () => setAsking(null),
    confirmAsking() {
      if (asking) void change(asking);
      setAsking(null);
    },
  };
}
