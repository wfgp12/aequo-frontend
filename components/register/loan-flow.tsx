import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { SeeTransactions } from '@/components/common/doubt-notice';
import { ReplayedView } from '@/components/common/replayed-view';
import { FlowFrame, type FromRegister } from '@/components/register/flow-frame';
import { MethodStep } from '@/components/register/payment-method-step';
import { DescriptionStep } from '@/components/register/description-step';
import { DateStep } from '@/components/register/date-step';
import { InterestStep } from '@/components/register/interest-step';
import { LenderStep } from '@/components/register/lender-step';
import { AmountStep } from '@/components/register/amount-step';
import { createLoan, type RegisteredLoan } from '@/lib/api/debts';
import { loanTerms, loanData, saveLoanErrorMessage, type LoanDraft } from '@/lib/domain/debts';
import { exactPesos } from '@/lib/utils/money';
import { today } from '@/lib/utils/dates';
import { BORROWED_MONEY_NOTE } from '@/lib/domain/cards';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useSteps } from '@/lib/hooks/use-steps';
import { useState, type ReactNode } from 'react';

type Step = 'amount' | 'lender' | 'interest' | 'method' | 'date' | 'note';

// El interés y el medio de pago comparten el tercer tramo de la barra
const STEP_NUMBER: Record<Step, number> = {
  amount: 1,
  lender: 2,
  interest: 3,
  method: 3,
  date: 4,
  note: 5,
};

type Steps = ReturnType<typeof useSteps<Step, LoanDraft>>;

/**
 * Préstamo recibido, paso a paso: valor, quién prestó, interés, medio de pago, fecha, nota y resumen. Sin categoría: el
 * dinero entra como dinero recibido (ADR-014). Si ya se le debe a esa persona, el interés no se pregunta. Con `from`
 * empieza en «Registrar ingreso», con el valor ya escrito; sin él, en /new-loan.
 */
export function LoanFlow({ from, onClose }: { from?: FromRegister; onClose: () => void }) {
  const [asksValue] = useState(() => !(Number(from?.value) > 0));
  const [data, setData] = useState<LoanDraft>({
    value: from?.value ?? '',
    lender: { creditor: '', debt: null },
    interest: { type: 'NO_INTEREST', percentage: '', fixed: '' },
    method: null,
    date: today(),
    description: '',
  });
  const steps = useSteps<Step, LoanDraft>(data, setData, () => (asksValue ? 'amount' : 'lender'));
  const { saving, error, saved, doubt, replayed, save } = useSaveRecord<RegisteredLoan>({
    form: 'loan',
    retry: saveLoan,
  });

  const change = (partial: Partial<LoanDraft>) => setData((d) => ({ ...d, ...partial }));

  async function saveLoan() {
    const loan = loanData(data);
    await save(
      loan,
      (key) => {
        const submit = () => createLoan(loan, key);
        return from ? from.send(submit, doubt !== null) : submit();
      },
      saveLoanErrorMessage,
    );
  }

  if (replayed) {
    return (
      <ReplayedView cross onClose={onClose} onAgain={from?.onAgain} review={<SeeTransactions />} />
    );
  }

  if (saved) {
    const { debtCreated, debt, loan } = saved;
    const amount = exactPesos(loan.amount);
    return (
      <Confirmation
        message={
          debtCreated
            ? t('loanSaved')(debt.creditor, amount)
            : t('loanAdded')(amount, debt.creditor)
        }
        note={BORROWED_MONEY_NOTE}
        onAgain={from?.onAgain}
        onClose={onClose}
      />
    );
  }

  return (
    <FlowFrame
      title={t('loanReceived')}
      step={STEP_NUMBER[steps.step]}
      saving={saving}
      doubt={doubt}
      from={from}
      onClose={onClose}
    >
      {(notice) =>
        STEPS[steps.step]({
          data,
          steps,
          asksValue,
          from,
          saving,
          error,
          doubt: notice,
          change,
          save: () => void saveLoan(),
        })
      }
    </FlowFrame>
  );
}

type StepProps = {
  data: LoanDraft;
  steps: Steps;
  /** El valor se pide aquí: no venía escrito. */
  asksValue: boolean;
  from?: FromRegister;
  saving: boolean;
  error: string | null;
  doubt: ReactNode;
  change: (partial: Partial<LoanDraft>) => void;
  save: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  // El préstamo no es un ingreso propio, pero el valor se pide como cualquier monto
  amount: ({ data, steps, from, change }) => (
    <AmountStep
      type="INCOME"
      question={t('howMuchBorrowed')}
      value={data.value}
      onChange={(value) => change({ value })}
      onNext={() => {
        from?.onValue(data.value);
        steps.forward('lender');
      }}
      onBack={from?.onBack}
    />
  ),
  lender: ({ steps, asksValue, from, change }) => (
    <LenderStep
      onSelect={(lender) => {
        change({ lender });
        steps.forward(lender.debt ? 'method' : 'interest');
      }}
      onBack={from && !asksValue ? from.onBack : () => steps.back('amount')}
    />
  ),
  interest: ({ data, steps, change }) => (
    <InterestStep
      interest={data.interest}
      onChange={(partial) => change({ interest: { ...data.interest, ...partial } })}
      onNext={() => steps.forward('method')}
      onBack={() => steps.back('lender')}
    />
  ),
  method: ({ data, steps, change }) => (
    <MethodStep
      question={t('howDidYouReceive')}
      options={NON_CREDIT_METHODS}
      selected={data.method}
      onSelect={(method) => {
        change({ method });
        steps.forward('date');
      }}
      onBack={() => steps.back(data.lender.debt ? 'lender' : 'interest')}
    />
  ),
  date: ({ data, steps, change }) => (
    <DateStep
      date={data.date}
      onChange={(date) => change({ date })}
      onNext={() => steps.forward('note')}
      onBack={() => steps.back('method')}
    />
  ),
  note: ({ data, steps, saving, error, doubt, change, save }) => (
    <DescriptionStep
      description={data.description}
      onChange={(description) => change({ description })}
      summary={{ amount: Number(data.value), date: data.date }}
      details={[
        { label: t('lentBy'), value: data.lender.creditor },
        { label: t('terms'), value: loanTerms(data) },
        {
          label: t('method'),
          value: data.method ? PAYMENT_METHOD_LABEL[data.method] : '',
          onPress: () => steps.edit('method'),
        },
      ]}
      notices={[BORROWED_MONEY_NOTE]}
      example={t('loanNoteExample')}
      saving={saving}
      error={error}
      doubt={doubt}
      onBack={() => steps.goTo('date')}
      onSave={save}
    />
  ),
};
