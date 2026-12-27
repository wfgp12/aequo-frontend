import { t } from '@/lib/domain/texts';
import { ObligationDialog, type DialogKind } from '@/components/budget/obligation-dialogs';
import { ObligationForm } from '@/components/budget/obligation-form';
import {
  CardsView,
  HowView,
  NotedView,
  PayNowView,
  PurchasesView,
  type PayControls,
} from '@/components/budget/payment-views';
import { ReplayedSheet, SheetFrame } from '@/components/cards/form-sheet';
import { CategoryList } from '@/components/categories/category-list';
import { SeeTransactions } from '@/components/common/doubt-notice';
import type { FixedObligation } from '@/lib/api/budgets';
import type { Card } from '@/lib/api/cards';
import { useLeaveSheet } from '@/lib/hooks/use-leave-sheet';
import { useObligationForm } from '@/lib/hooks/use-obligation-form';
import { useObligationSteps, type ObligationStep } from '@/lib/hooks/use-obligation-steps';
import { usePayObligation } from '@/lib/hooks/use-pay-obligation';
import { useState } from 'react';
import { View } from 'react-native';

const TITLE: Record<ObligationStep, string> = {
  form: t('fixedExpense'),
  category: t('category'),
  how: t('howDidYouPayIt'),
  now: t('payNow'),
  noted: t('payNoted'),
  cards: t('payByCard'),
};

type Props = {
  /** El gasto fijo que se edita, o null para uno nuevo. */
  obligation: FixedObligation | null;
  /** El mes que se está viendo: el de un gasto nuevo. */
  month: string;
  onClose: () => void;
  /** Algo cambió en el servidor (se guardó, se pagó, se quitó o ya no existe): la pantalla debe volver a cargarse. */
  onChanged: () => void;
};

type StepProps = {
  step: ObligationStep;
  card: Card | null;
  onCard: (card: Card | null) => void;
  go: (step: ObligationStep) => void;
  form: ReturnType<typeof useObligationForm>;
  obligation: FixedObligation | null;
  controls: PayControls | null;
  busy: boolean;
  gone: boolean;
  onDialog: (dialog: DialogKind) => void;
};

/** Lo que muestra cada paso de la hoja. Las formas de pagar solo existen al editar un gasto ya guardado. */
function StepContent({
  step,
  card,
  onCard,
  go,
  form,
  obligation,
  controls,
  busy,
  gone,
  onDialog,
}: StepProps) {
  if (step === 'form') {
    return (
      <ObligationForm
        form={form}
        obligation={obligation}
        busy={busy}
        gone={gone}
        onChooseCategory={() => go('category')}
        onMarkAsPaid={() => go('how')}
        onUndoPayment={() => onDialog('undo')}
        onRemove={() => onDialog('remove')}
      />
    );
  }
  if (step === 'category') {
    return (
      <View className="pt-4">
        <CategoryList
          type="EXPENSE"
          selectedItem={form.categoryId}
          onSelect={(picked) => {
            form.pickCategory(picked);
            go('form');
          }}
        />
      </View>
    );
  }
  if (!controls) return null;
  if (step === 'how') return <HowView onPick={go} />;
  if (step === 'now') return <PayNowView {...controls} />;
  if (step === 'noted') return <NotedView {...controls} />;
  if (card) return <PurchasesView key={card.id} card={card} {...controls} />;
  return <CardsView onPick={onCard} />;
}

/** Los dos guardados de la hoja: el del gasto y el de su pago. */
function useSheetSaves(
  obligation: FixedObligation | null,
  month: string,
  settle: Omit<Parameters<typeof usePayObligation>[0], 'obligationId'>,
) {
  return {
    form: useObligationForm({ obligation, period: obligation?.period ?? month, ...settle }),
    payment: usePayObligation({ obligationId: obligation?.id ?? null, ...settle }),
  };
}

/**
 * Hoja "Gasto fijo" (agregar, editar, quitar) y, desde ella, marcarlo como pagado o deshacer el pago. Todo ocurre
 * en la misma hoja: cada paso reemplaza al anterior y "Volver" regresa un paso. Mientras algo se guarda no se puede salir.
 */
export function ObligationSheet({ obligation, month, onClose, onChanged }: Props) {
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  // El gasto ya está pagado o ya no existe: la única acción que queda es volver a la lista
  const [gone, setGone] = useState(false);

  const { markAttempt, changed, leave } = useLeaveSheet(onChanged, onClose);
  const settle = { markAttempt, onChanged: changed, onClose, onSettled: () => setGone(true) };
  const { form, payment } = useSheetSaves(obligation, month, settle);
  const busy = form.saving || payment.saving;

  const { step, card, chooseCard, go, back } = useObligationSteps({
    busy,
    gone,
    onStepChange: () => {
      payment.clearNotice();
      form.clearNotice();
    },
    onLeave: leave,
  });

  // Las formas de pagar solo existen al editar un gasto que ya está guardado
  const controls: PayControls | null = obligation && {
    obligation,
    ...payment,
    gone,
    onReview: leave,
  };

  if (form.replayed || payment.replayed) {
    // Solo el pago crea un movimiento que ir a ver
    const review = payment.replayed ? <SeeTransactions onClose={leave} /> : null;
    return <ReplayedSheet title={TITLE[step]} onClose={leave} review={review} />;
  }

  return (
    <>
      <SheetFrame title={TITLE[step]} onClose={back} locked={busy}>
        <StepContent
          step={step}
          card={card}
          onCard={chooseCard}
          go={go}
          form={form}
          obligation={obligation}
          controls={controls}
          busy={busy}
          gone={gone}
          onDialog={setDialog}
        />
      </SheetFrame>

      {obligation && dialog ? (
        <ObligationDialog
          obligation={obligation}
          dialog={dialog}
          onCancel={() => setDialog(null)}
          onDone={() => {
            changed();
            onClose();
          }}
        />
      ) : null}
    </>
  );
}
