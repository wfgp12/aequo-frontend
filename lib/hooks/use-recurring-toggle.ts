import { updateRecurringIncome, type RecurringIncome } from '@/lib/api/recurring-incomes';
import { isApiStatus, isResourceGone } from '@/lib/domain/errors';
import { toggleRecurringErrorMessage, warnsOnReactivate } from '@/lib/domain/recurring-incomes';
import {
  generateAfterChange,
  isPrepareFailure,
  prepareChange,
} from '@/lib/session/recurring-generation';
import { useRef, useState } from 'react';

/** Un aviso de la lista; solo el de la generación previa ofrece reintentar. */
export type ToggleNotice = { text: string; retry?: () => void };

/**
 * El interruptor de cada ingreso de la lista: cambia solo `active`, después de generar lo pendiente. Cada interruptor
 * se bloquea mientras cambia, sin afectar a los demás. Reactivar un ingreso cuyo día es hoy pide confirmación antes.
 */
export function useRecurringToggle(onChanged: () => void) {
  const [busy, setBusy] = useState<string[]>([]);
  const [notice, setNotice] = useState<ToggleNotice | null>(null);
  // El que se quiere reactivar y está esperando que el usuario confirme el aviso de "hoy es el día"
  const [asking, setAsking] = useState<RecurringIncome | null>(null);
  // Bandera síncrona: dos toques muy rápidos pueden entrar antes de que se repinte el interruptor
  const running = useRef(new Set<string>());

  async function change(income: RecurringIncome) {
    if (running.current.has(income.id)) return;
    const active = !income.active;
    running.current.add(income.id);
    setBusy((ids) => [...ids, income.id]);
    setNotice(null);
    try {
      await prepareChange();
      await updateRecurringIncome(income.id, { active });
      if (active) generateAfterChange();
      onChanged();
    } catch (e) {
      // Un 401 ya cerró la sesión y la app vuelve al login; aquí solo se explican los demás fallos
      if (isApiStatus(e, 401)) return;
      if (isResourceGone(e)) onChanged();
      const text = toggleRecurringErrorMessage(e);
      setNotice(isPrepareFailure(e) ? { text, retry: () => void change(income) } : { text });
    } finally {
      running.current.delete(income.id);
      setBusy((ids) => ids.filter((id) => id !== income.id));
    }
  }

  return {
    busy: (id: string) => busy.includes(id),
    notice,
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
