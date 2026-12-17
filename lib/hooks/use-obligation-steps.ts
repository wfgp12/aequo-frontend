import type { Card } from '@/lib/api/cards';
import { useState } from 'react';

export type ObligationStep = 'form' | 'category' | 'how' | 'now' | 'noted' | 'cards';

/** Adónde regresa "Volver" desde cada paso (desde las compras de una tarjeta, primero a las tarjetas). */
const BACK: Record<ObligationStep, ObligationStep> = {
  form: 'form',
  category: 'form',
  how: 'form',
  now: 'how',
  noted: 'how',
  cards: 'how',
};

type Options = {
  /** Hay algo guardándose: no se puede cambiar de paso ni salir. */
  busy: boolean;
  /** Ya no hay nada que hacer en la hoja: "Volver" la cierra desde cualquier paso. */
  gone: boolean;
  /** Se cambió de paso: lo que quedó de avisos del paso anterior ya no aplica. */
  onStepChange: () => void;
  onLeave: () => void;
};

/** Los pasos de la hoja del gasto fijo y la tarjeta elegida al pagar con una. */
export function useObligationSteps({ busy, gone, onStepChange, onLeave }: Options) {
  const [step, setStep] = useState<ObligationStep>('form');
  const [card, setCard] = useState<Card | null>(null);

  function go(next: ObligationStep) {
    onStepChange();
    setStep(next);
  }

  /** Elegir otra tarjeta (o volver a la lista) también deja atrás el aviso del intento anterior. */
  function chooseCard(next: Card | null) {
    onStepChange();
    setCard(next);
  }

  function back() {
    if (busy) return;
    if (gone || step === 'form') return onLeave();
    if (card) return chooseCard(null);
    go(BACK[step]);
  }

  return { step, card, chooseCard, go, back };
}
