import { useState } from 'react';

/**
 * Los pasos de un registro guiado; el último, el resumen, siempre es «note». Desde él se puede abrir otro para
 * corregirlo: se guarda una copia de lo registrado, confirmar vuelve al resumen y «Atrás» recupera la copia.
 */
export function useSteps<S extends string, D>(
  data: D,
  restore: (copy: D) => void,
  first: () => S | 'note',
  confirmed: (S | 'note')[] = [],
) {
  type Step = S | 'note';
  const [step, setStep] = useState<Step>(first);
  // Los pasos ya confirmados: con un borrador se vuelve al primero que falte
  const [done, setDone] = useState(confirmed);
  const [beforeEdit, setBeforeEdit] = useState<{ copy: D } | null>(null);

  function goTo(next: Step) {
    if (next === 'note') setBeforeEdit(null);
    setStep(next);
  }

  return {
    step,
    done,
    editing: beforeEdit !== null,
    goTo,
    forward: (next: Step) => {
      setDone((all) => (all.includes(step) ? all : [...all, step]));
      goTo(beforeEdit ? 'note' : next);
    },
    back: (previous: Step) => {
      if (!beforeEdit) return goTo(previous);
      restore(beforeEdit.copy);
      goTo('note');
    },
    edit: (target: Step) => {
      setBeforeEdit({ copy: data });
      setStep(target);
    },
    /** Vuelve a un paso como si solo se hubieran confirmado esos. */
    restart: (next: Step, kept: Step[]) => {
      setBeforeEdit(null);
      setDone(kept);
      setStep(next);
    },
  };
}
