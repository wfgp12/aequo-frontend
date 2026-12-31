import { DoubtNotice } from '@/components/common/doubt-notice';
import { FlowHeader, TOTAL_STEPS } from '@/components/register/flow-header';
import { LeaveDialog } from '@/components/register/leave-dialog';
import { Lock } from '@/components/ui/lock';
import { t } from '@/lib/domain/texts';
import type { DoubtPlace } from '@/lib/hooks/use-attempt';
import { useLeaveGuard } from '@/lib/hooks/use-leave-guard';
import type { ReactNode } from 'react';

/** El registro («Registrar ingreso» o «Registrar egreso») en el que empezó un préstamo o un abono. */
export type FromRegister = {
  /** El valor ya escrito; vacío si todavía no hay. */
  value: string;
  /** El valor se escribió o se corrigió: el registro lo conserva. */
  onValue: (value: string) => void;
  /** Envía descartando el borrador del registro (ver `useDraft`). */
  send: <R>(submit: () => Promise<R>, doubtful: boolean) => Promise<R>;
  /** Volver a la pregunta por el tipo. */
  onBack: () => void;
  onDiscard: () => void;
  onAgain: () => void;
};

type Props = {
  title: string;
  step: number;
  saving: boolean;
  doubt: DoubtPlace;
  /** Con él, salir pregunta antes, como en el registro. */
  from?: FromRegister;
  onClose: () => void;
  /** El paso; recibe el aviso de posible guardado que va junto a «Guardar». */
  children: (doubt: ReactNode) => ReactNode;
};

/** Lo que rodea los pasos de un préstamo o un abono: encabezado, aviso, bloqueo al guardar y confirmación al salir. */
export function FlowFrame({ title, step, saving, doubt, from, onClose, children }: Props) {
  const guard = useLeaveGuard(from !== undefined, saving, onClose);
  // Junto a «Guardar» si acaba de pasar; en cualquier otro caso, bajo el encabezado
  const atSave = step === TOTAL_STEPS && doubt === 'bottom';
  const notice = (show: boolean) => (
    <DoubtNotice show={show} text={t('maybeSavedTransaction')} review />
  );

  return (
    <Lock locked={saving}>
      <FlowHeader title={title} step={step} onClose={guard.requestClose} />
      {notice(doubt !== null && !atSave)}
      {children(notice(atSave))}
      {guard.asking ? (
        <LeaveDialog
          onKeep={guard.keep}
          onLeave={() => {
            from?.onDiscard();
            guard.leave();
          }}
        />
      ) : null}
    </Lock>
  );
}
