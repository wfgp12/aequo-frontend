import { getInstallmentPreview, type InstallmentPreview } from '@/lib/api/cards';
import { isApiStatus } from '@/lib/domain/errors';
import { installmentPreviewLoadFailure } from '@/lib/domain/cards';
import type { LoadFailure } from '@/lib/hooks/use-remote-list';
import { useEffect, useRef, useState } from 'react';

/** Lo que se espera sin que el usuario cambie nada antes de preguntarle la cuota al backend. */
const WAIT_MS = 400;

type PreviewResponse =
  { key: string; installment: InstallmentPreview } | { key: string; failure: LoadFailure };

/** Estado de la cuota estimada para lo que hay elegido en pantalla. */
export type PreviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; installment: InstallmentPreview }
  | { status: 'failed'; failure: LoadFailure };

/**
 * Cuota estimada que calcula el backend (el frontend no calcula nada, RNF-11). Se pide al llegar y, cuando cambia
 * algo, tras 400 ms sin más cambios; `retry` la pide de nuevo enseguida. Una respuesta solo vale para los datos
 * con que se pidió: si cambian, se deja de mostrar de inmediato y una respuesta atrasada se descarta.
 * Con `installments` null (todavía no es un número válido) no se pide nada.
 */
export function useInstallmentPreview(
  cardId: string,
  value: number,
  installments: number | null,
  firstPayment: string,
) {
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState<PreviewResponse | null>(null);
  const lastAttempt = useRef<number | null>(null);
  const key =
    installments === null ? null : `${cardId}|${value}|${installments}|${firstPayment}|${attempt}`;

  useEffect(() => {
    if (key === null || installments === null) return;
    // La primera consulta y cada reintento salen enseguida; los cambios esperan a que el usuario termine de tocar
    const immediate = lastAttempt.current !== attempt;
    lastAttempt.current = attempt;
    let current = true;
    const request = () =>
      getInstallmentPreview(cardId, { value, installments, firstPayment }).then(
        (installment) => {
          if (current) setResponse({ key, installment });
        },
        (e: unknown) => {
          // Un 401 ya cerró la sesión y la app vuelve al login: sin aviso propio
          if (current && !isApiStatus(e, 401))
            setResponse({ key, failure: installmentPreviewLoadFailure(e) });
        },
      );
    if (immediate) {
      void request();
      return () => {
        current = false;
      };
    }
    const wait = setTimeout(() => void request(), WAIT_MS);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [key, installments, attempt, cardId, value, firstPayment]);

  let view: PreviewState = { status: 'loading' };
  if (key === null) view = { status: 'idle' };
  else if (response?.key === key) {
    view =
      'installment' in response
        ? { status: 'ready', installment: response.installment }
        : { status: 'failed', failure: response.failure };
  }
  return { view, retry: () => setAttempt((n) => n + 1) };
}
