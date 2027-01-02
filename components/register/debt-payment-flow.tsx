import { SeeTransactions } from '@/components/common/doubt-notice';
import { ReplayedView } from '@/components/common/replayed-view';
import { AmountStep } from '@/components/register/amount-step';
import { Confirmation } from '@/components/register/confirmation';
import { CreditorStep } from '@/components/register/creditor-step';
import { DateStep } from '@/components/register/date-step';
import { DescriptionStep } from '@/components/register/description-step';
import { FlowFrame, type FromRegister } from '@/components/register/flow-frame';
import { MethodStep } from '@/components/register/payment-method-step';
import { createDebtPayment, type DebtWithLoans, type RegisteredDebtPayment } from '@/lib/api/debts';
import type { PaymentMethod } from '@/lib/api/transactions';
import {
  isDebtPaymentRejected,
  parseDebtPayment,
  pesosLabel,
  saveDebtPaymentErrorMessage,
} from '@/lib/domain/debts';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { t } from '@/lib/domain/texts';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useSteps } from '@/lib/hooks/use-steps';
import { today } from '@/lib/utils/dates';
import { exactPesos } from '@/lib/utils/money';
import { useState, type ReactNode } from 'react';

type Step = 'amount' | 'creditor' | 'method' | 'date' | 'note';

const STEP_NUMBER: Record<Step, number> = { amount: 1, creditor: 2, method: 3, date: 4, note: 5 };

type Data = {
  value: string;
  debt: DebtWithLoans | null;
  method: PaymentMethod | null;
  date: string;
  note: string;
};

type Steps = ReturnType<typeof useSteps<Step, Data>>;

type Props = { from: FromRegister; onClose: () => void };

/**
 * Abono a un préstamo desde «Registrar egreso», paso a paso: a quién, medio de pago, fecha, nota y resumen. El valor ya
 * viene escrito; si no, se pide primero.
 */
export function DebtPaymentFlow({ from, onClose }: Props) {
  const [data, setData] = useState<Data>({
    value: from.value,
    debt: null,
    method: null,
    date: today(),
    note: '',
  });
  const [asksValue] = useState(() => !(Number(from.value) > 0));
  const steps = useSteps<Step, Data>(data, setData, () => (asksValue ? 'amount' : 'creditor'));

  // Lo que se recuerda de un envío es de cada deuda: con otra, el guardado empieza de nuevo
  return (
    <PaymentSteps
      key={data.debt?.id ?? ''}
      data={data}
      steps={steps}
      asksValue={asksValue}
      change={(partial) => setData((d) => ({ ...d, ...partial }))}
      from={from}
      onClose={onClose}
    />
  );
}

type PaymentStepsProps = Props & {
  data: Data;
  steps: Steps;
  asksValue: boolean;
  change: (partial: Partial<Data>) => void;
};

function PaymentSteps({ data, steps, asksValue, change, from, onClose }: PaymentStepsProps) {
  const { debt, method } = data;
  const { saving, error, saved, doubt, replayed, save, setNotice } =
    useSaveRecord<RegisteredDebtPayment>({
      form: debt && `debt-payment:${debt.id}`,
      discardsKey: isDebtPaymentRejected,
      retry: savePayment,
    });

  async function savePayment() {
    if (!debt || !method) return;
    const parsed = parseDebtPayment({ ...data, amount: data.value, method }, debt.loans);
    if ('error' in parsed) return setNotice(parsed.error);
    const payment = parsed.data;
    await save(
      payment,
      (key) => from.send(() => createDebtPayment(debt.id, payment, key), doubt !== null),
      (e) => saveDebtPaymentErrorMessage(e, debt.loans),
    );
  }

  if (replayed) {
    return (
      <ReplayedView cross onClose={onClose} onAgain={from.onAgain} review={<SeeTransactions />} />
    );
  }

  if (saved) {
    const { creditor, settled, balance } = saved.debt;
    return (
      <Confirmation
        message={t('debtPaymentSaved')(exactPesos(saved.payment.amount), creditor)}
        note={settled ? t('debtSettled')(creditor) : t('stillOweDebt')(pesosLabel(balance))}
        onAgain={from.onAgain}
        onClose={onClose}
      />
    );
  }

  return (
    <FlowFrame
      title={t('loanPayment')}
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
          // Cualquier cambio deja de mostrar el aviso anterior, como en la hoja «Pago de deuda»
          change: (partial) => {
            change(partial);
            setNotice(null);
          },
          save: () => void savePayment(),
        })
      }
    </FlowFrame>
  );
}

type StepProps = Pick<PaymentStepsProps, 'data' | 'steps' | 'asksValue' | 'change' | 'from'> & {
  saving: boolean;
  error: string | null;
  doubt: ReactNode;
  save: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  amount: ({ data, steps, change, from }) => (
    <AmountStep
      type="EXPENSE"
      question={t('howMuchPayment')}
      value={data.value}
      onChange={(value) => change({ value })}
      onNext={() => {
        from.onValue(data.value);
        steps.forward('creditor');
      }}
      onBack={steps.editing ? () => steps.back('note') : from.onBack}
    />
  ),
  creditor: ({ data, steps, asksValue, change, from }) => (
    <CreditorStep
      selected={data.debt?.id}
      onSelect={(debt) => {
        change({ debt });
        steps.forward('method');
      }}
      onBack={asksValue || steps.editing ? () => steps.back('amount') : from.onBack}
    />
  ),
  method: ({ data, steps, change }) => (
    <MethodStep
      question={t('howDidYouPay')}
      options={NON_CREDIT_METHODS}
      selected={data.method}
      onSelect={(method) => {
        change({ method });
        steps.forward('date');
      }}
      onBack={() => steps.back('creditor')}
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
      description={data.note}
      onChange={(note) => change({ note })}
      summary={{ amount: Number(data.value), date: data.date }}
      details={[
        {
          label: t('payingTo'),
          value: data.debt?.creditor ?? '',
          onPress: () => steps.edit('creditor'),
        },
        { label: t('oweToday'), value: pesosLabel(data.debt?.balance ?? 0) },
        {
          label: t('method'),
          value: data.method ? PAYMENT_METHOD_LABEL[data.method] : '',
          onPress: () => steps.edit('method'),
        },
      ]}
      saving={saving}
      error={error}
      doubt={doubt}
      // Sin categoría: de las filas comunes solo están el valor, el método y la fecha
      onEdit={(field) => {
        if (field !== 'category') steps.edit(field);
      }}
      onBack={() => steps.goTo('date')}
      onSave={save}
    />
  ),
};
