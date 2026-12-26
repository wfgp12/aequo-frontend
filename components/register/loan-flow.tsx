import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { DoubtNotice, SeeTransactions } from '@/components/common/doubt-notice';
import { ReplayedView } from '@/components/common/replayed-view';
import { Lock } from '@/components/ui/lock';
import { FlowHeader } from '@/components/register/flow-header';
import { DescriptionStep } from '@/components/register/description-step';
import { DateStep } from '@/components/register/date-step';
import { InterestStep } from '@/components/register/interest-step';
import { LenderStep } from '@/components/register/lender-step';
import { AmountStep } from '@/components/register/amount-step';
import { createLoan, type RegisteredLoan } from '@/lib/api/debts';
import { loanTerms, loanData, saveLoanErrorMessage, type LoanDraft } from '@/lib/domain/debts';
import { signedPesos } from '@/lib/utils/money';
import { today } from '@/lib/utils/dates';
import { BORROWED_MONEY_NOTE } from '@/lib/domain/cards';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useState, type ReactNode } from 'react';

type Step = 'amount' | 'lender' | 'interest' | 'date' | 'note';

const ORDER: Step[] = ['amount', 'lender', 'interest', 'date', 'note'];

/**
 * Préstamo recibido, paso a paso: valor, quién prestó, interés, fecha, nota y resumen. Sin categoría ni método de
 * pago: el dinero entra como dinero recibido (ADR-014). Si ya se le debe a esa persona, el interés no se pregunta.
 */
export function LoanFlow({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>('amount');
  const [data, setData] = useState<LoanDraft>({
    value: '',
    lender: { creditor: '', debt: null },
    interest: { type: 'NO_INTEREST', percentage: '', fixed: '' },
    date: today(),
    description: '',
  });
  const { saving, error, saved, doubt, replayed, save } = useSaveRecord<RegisteredLoan>({
    form: 'loan',
  });

  const change = (partial: Partial<LoanDraft>) => setData((d) => ({ ...d, ...partial }));

  function saveLoan() {
    const loan = loanData(data);
    void save(loan, (idempotencyKey) => createLoan(loan, idempotencyKey), saveLoanErrorMessage);
  }

  if (replayed) return <ReplayedView cross onClose={onClose} review={<SeeTransactions />} />;

  if (saved) {
    const { debtCreated, debt, loan } = saved;
    const amount = signedPesos(loan.amount);
    return (
      <Confirmation
        message={
          debtCreated
            ? t('loanSaved')(debt.creditor, amount)
            : t('loanAdded')(amount, debt.creditor)
        }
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
      <FlowHeader title={t('loanReceived')} step={ORDER.indexOf(step) + 1} onClose={onClose} />
      {notice(doubt !== null && !atSave)}
      {STEPS[step]({
        data,
        saving,
        error,
        doubt: notice(atSave),
        change,
        goTo: setStep,
        save: saveLoan,
      })}
    </Lock>
  );
}

type StepProps = {
  data: LoanDraft;
  saving: boolean;
  error: string | null;
  doubt: ReactNode;
  change: (partial: Partial<LoanDraft>) => void;
  goTo: (step: Step) => void;
  save: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  // El préstamo no es un ingreso propio, pero el valor se pide como cualquier monto
  amount: ({ data, change, goTo }) => (
    <AmountStep
      type="INCOME"
      question={t('howMuchBorrowed')}
      value={data.value}
      onChange={(value) => change({ value })}
      onNext={() => goTo('lender')}
    />
  ),
  lender: ({ change, goTo }) => (
    <LenderStep
      onSelect={(lender) => {
        change({ lender });
        goTo(lender.debt ? 'date' : 'interest');
      }}
      onBack={() => goTo('amount')}
    />
  ),
  interest: ({ data, change, goTo }) => (
    <InterestStep
      interest={data.interest}
      onChange={(partial) => change({ interest: { ...data.interest, ...partial } })}
      onNext={() => goTo('date')}
      onBack={() => goTo('lender')}
    />
  ),
  date: ({ data, change, goTo }) => (
    <DateStep
      date={data.date}
      onChange={(date) => change({ date })}
      onNext={() => goTo('note')}
      onBack={() => goTo(data.lender.debt ? 'lender' : 'interest')}
    />
  ),
  note: ({ data, saving, error, doubt, change, goTo, save }) => (
    <DescriptionStep
      description={data.description}
      onChange={(description) => change({ description })}
      summary={{ amount: Number(data.value), date: data.date }}
      details={[
        { label: t('lentBy'), value: data.lender.creditor },
        { label: t('terms'), value: loanTerms(data) },
      ]}
      notices={[BORROWED_MONEY_NOTE]}
      example={t('loanNoteExample')}
      saving={saving}
      error={error}
      doubt={doubt}
      onBack={() => goTo('date')}
      onSave={save}
    />
  ),
};
