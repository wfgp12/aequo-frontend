import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { DoubtNotice, SeeTransactions } from '@/components/common/doubt-notice';
import { ReplayedView } from '@/components/common/replayed-view';
import { Lock } from '@/components/ui/lock';
import { FlowHeader } from '@/components/register/flow-header';
import { InstallmentsStep } from '@/components/register/installments-step';
import { DescriptionStep } from '@/components/register/description-step';
import { CardStep } from '@/components/register/card-step';
import { DateStep } from '@/components/register/date-step';
import { AmountStep } from '@/components/register/amount-step';
import { createCashAdvance, type CashAdvanceData } from '@/lib/api/cards';
import { exactPesos, signedPesos } from '@/lib/utils/money';
import { today } from '@/lib/utils/dates';
import {
  BORROWED_MONEY_NOTE,
  initialCardChoice,
  cardSummaryRows,
  savePurchaseErrorMessage,
  INSTALLMENT_NOTE,
  type CardChoice,
} from '@/lib/domain/cards';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useState, type ReactNode } from 'react';

type Step = 'amount' | 'card' | 'installments' | 'date' | 'note';

const ORDER: Step[] = ['amount', 'card', 'installments', 'date', 'note'];

type Data = { value: string; date: string; description: string; choice: CardChoice };

/**
 * Avance en efectivo, paso a paso: valor, tarjeta, cuotas, fecha, nota y resumen. No lleva categoría ni método de
 * pago: el dinero entra como dinero recibido (ADR-014).
 */
export function CashAdvanceFlow({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>('amount');
  const [data, setData] = useState<Data>({
    value: '',
    date: today(),
    description: '',
    choice: initialCardChoice(),
  });
  const { saving, error, saved, doubt, replayed, save } = useSaveRecord<{
    installments: number;
    installment: number;
  }>({ form: 'cash-advance', retry: saveCashAdvance });

  const change = (partial: Partial<Data>) => setData((d) => ({ ...d, ...partial }));
  const changeChoice = (partial: Partial<CardChoice>) =>
    setData((d) => ({ ...d, choice: { ...d.choice, ...partial } }));
  const { value, date, description, choice } = data;

  async function saveCashAdvance() {
    if (!choice.card) return;
    const cardId = choice.card.id;
    const note = description.trim();
    // La nota solo se envía si la escribió: el servidor pone "Avance en efectivo" cuando falta
    const advance: CashAdvanceData = {
      value: Number(value),
      installments: Number(choice.installments),
      firstPayment: choice.firstPayment,
      date,
      ...(note ? { description: note } : {}),
    };
    await save(
      [cardId, advance],
      async (key) => {
        const { installments, installment } = await createCashAdvance(cardId, advance, key);
        return { installments, installment };
      },
      (e) => savePurchaseErrorMessage(e, 'avance'),
    );
  }

  if (replayed) return <ReplayedView cross onClose={onClose} review={<SeeTransactions />} />;

  if (saved) {
    return (
      <Confirmation
        message={t('cashAdvanceSaved')({
          amount: exactPesos(Number(value)),
          card: choice.card?.name ?? '',
          count: saved.installments,
          installment: signedPesos(saved.installment),
        })}
        note={BORROWED_MONEY_NOTE}
        onClose={onClose}
      />
    );
  }

  // Junto a «Guardar» si acaba de pasar; en cualquier otro caso, bajo el encabezado
  const atSave = step === 'note' && doubt === 'bottom';
  const notice = (show: boolean) => (
    <DoubtNotice show={show} text={t('maybeSavedTransaction')} review />
  );

  return (
    <Lock locked={saving}>
      <FlowHeader title={t('cashAdvance')} step={ORDER.indexOf(step) + 1} onClose={onClose} />
      {notice(doubt !== null && !atSave)}
      {STEPS[step]({
        data,
        saving,
        error,
        doubt: notice(atSave),
        change,
        changeChoice,
        goTo: setStep,
        save: () => {
          void saveCashAdvance();
        },
      })}
    </Lock>
  );
}

type StepProps = {
  data: Data;
  saving: boolean;
  error: string | null;
  doubt: ReactNode;
  change: (partial: Partial<Data>) => void;
  changeChoice: (partial: Partial<CardChoice>) => void;
  goTo: (step: Step) => void;
  save: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  // El avance no es un ingreso propio, pero el valor se pide como cualquier monto
  amount: ({ data, change, goTo }) => (
    <AmountStep
      type="INCOME"
      question={t('howMuchNeeded')}
      value={data.value}
      onChange={(value) => change({ value })}
      onNext={() => goTo('card')}
    />
  ),
  card: ({ changeChoice, goTo }) => (
    <CardStep
      question={t('whichCardAdvance')}
      onSelect={(card) => {
        changeChoice({ card });
        goTo('installments');
      }}
      onBack={() => goTo('amount')}
    />
  ),
  installments: ({ data, changeChoice, goTo }) =>
    data.choice.card ? (
      <InstallmentsStep
        card={data.choice.card}
        value={Number(data.value)}
        choice={data.choice}
        onChange={changeChoice}
        onNext={(preview) => {
          changeChoice({ preview });
          goTo('date');
        }}
        onBack={() => goTo('card')}
      />
    ) : null,
  date: ({ data, change, goTo }) => (
    <DateStep
      date={data.date}
      onChange={(date) => change({ date })}
      onNext={() => goTo('note')}
      onBack={() => goTo('installments')}
    />
  ),
  note: ({ data, saving, error, doubt, change, goTo, save }) => (
    <DescriptionStep
      description={data.description}
      onChange={(description) => change({ description })}
      summary={{ amount: Number(data.value), date: data.date }}
      details={cardSummaryRows(data.choice)}
      notices={[INSTALLMENT_NOTE, BORROWED_MONEY_NOTE]}
      saving={saving}
      error={error}
      doubt={doubt}
      onBack={() => goTo('date')}
      onSave={save}
    />
  ),
};
