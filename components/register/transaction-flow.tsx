import { categoryName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { FlowHeader } from '@/components/register/flow-header';
import { CategoryStep } from '@/components/register/category-step';
import { InstallmentsStep } from '@/components/register/installments-step';
import { DescriptionStep } from '@/components/register/description-step';
import { CardStep } from '@/components/register/card-step';
import { DateStep } from '@/components/register/date-step';
import { PaymentMethodStep } from '@/components/register/payment-method-step';
import { AmountStep } from '@/components/register/amount-step';
import type { Category, TransactionType } from '@/lib/api/categories';
import { createPurchase, type CreditPurchase, type PurchaseData } from '@/lib/api/cards';
import { createTransaction, type NewTransaction } from '@/lib/api/transactions';
import { formatPesos } from '@/lib/utils/money';
import { isCase, changeErrorMessage, inProgressText, hasCode } from '@/lib/domain/errors';
import { today } from '@/lib/utils/dates';
import type { PaymentMethodOption } from '@/lib/domain/payment-methods';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import {
  initialCardChoice,
  cardSummaryRows,
  savePurchaseErrorMessage,
  INSTALLMENT_NOTE,
  type CardChoice,
} from '@/lib/domain/cards';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useState, type ReactNode } from 'react';

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  // 409: el backend sigue procesando el primer intento con esta misma clave
  if (isCase(e, 409, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('movimiento');
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGone');
  return changeErrorMessage(e, t('saveRecordFailed')('movimiento'));
}

type Step = 'amount' | 'category' | 'method' | 'card' | 'installments' | 'date' | 'note';

// La tarjeta y las cuotas son la continuación del método de pago: la barra de cinco tramos no cambia
const STEP_NUMBER: Record<Step, number> = {
  amount: 1,
  category: 2,
  method: 3,
  card: 3,
  installments: 3,
  date: 4,
  note: 5,
};

type Data = {
  value: string;
  category: Category | null;
  method: PaymentMethodOption['value'] | null;
  date: string;
  description: string;
  choice: CardChoice;
};

type Props = { type: TransactionType; onClose: () => void };

/** Estado y pasos del registro guiado. El tipo (ingreso o egreso) lo fija el botón con el que se entró. */
export function TransactionFlow({ type, onClose }: Props) {
  const [step, setStep] = useState<Step>('amount');
  const [data, setData] = useState<Data>({
    value: '',
    category: null,
    method: null,
    date: today(),
    description: '',
    choice: initialCardChoice(),
  });
  // `purchase` es la respuesta del guardado de una compra con tarjeta; null si se guardó un movimiento
  const { saving, error, saved, save } = useSaveRecord<{
    purchase: CreditPurchase | null;
  }>();

  const change = (partial: Partial<Data>) => setData((d) => ({ ...d, ...partial }));
  const changeChoice = (partial: Partial<CardChoice>) =>
    setData((d) => ({ ...d, choice: { ...d.choice, ...partial } }));
  const select = (partial: Partial<Data>, next: Step) => {
    change(partial);
    setStep(next);
  };
  const withCard = data.method === 'CREDIT_CARD';

  async function saveRecord() {
    const { category, method, value, date, description, choice } = data;
    if (!category || !method) return;
    const note = description.trim();
    if (method === 'CREDIT_CARD') {
      if (!choice.card) return;
      const cardId = choice.card.id;
      // Sin nota, la descripción es la categoría: el backend exige una
      const purchase: PurchaseData = {
        description: note || category.name,
        categoryId: category.id,
        value: Number(value),
        installments: Number(choice.installments),
        firstPayment: choice.firstPayment,
        date,
      };
      await save(
        [cardId, purchase],
        async (key) => ({ purchase: await createPurchase(cardId, purchase, key) }),
        (e) => savePurchaseErrorMessage(e, 'compra'),
      );
      return;
    }
    const created: NewTransaction = {
      type,
      amount: Number(value),
      date,
      categoryId: category.id,
      paymentMethod: method,
      description: note || undefined,
    };
    await save(
      created,
      async (key) => {
        await createTransaction(created, key);
        return { purchase: null };
      },
      errorMessage,
    );
  }

  if (saved) {
    const { value, category, choice } = data;
    const { purchase } = saved;
    const amount = formatPesos(Number(value));
    const categoryLabel = category ? categoryName(category) : '';
    return (
      <Confirmation
        message={
          purchase
            ? t('purchaseSaved')({
                amount,
                category: categoryLabel,
                card: choice.card?.name ?? '',
                count: purchase.installments,
                installment: formatPesos(purchase.installment),
              })
            : t(type === 'EXPENSE' ? 'expenseSaved' : 'incomeSaved')(amount, categoryLabel)
        }
        onClose={onClose}
      />
    );
  }

  return (
    <>
      <FlowHeader
        title={
          step === 'card' || step === 'installments'
            ? t('creditCardTitle')
            : type === 'EXPENSE'
              ? t('newExpense')
              : t('newIncome')
        }
        step={STEP_NUMBER[step]}
        onClose={onClose}
      />
      {STEPS[step]({
        type,
        data,
        withCard,
        saving,
        error,
        change,
        changeChoice,
        select,
        goTo: setStep,
        save: () => {
          void saveRecord();
        },
      })}
    </>
  );
}

type StepProps = {
  type: TransactionType;
  data: Data;
  withCard: boolean;
  saving: boolean;
  error: string | null;
  change: (partial: Partial<Data>) => void;
  changeChoice: (partial: Partial<CardChoice>) => void;
  select: (partial: Partial<Data>, next: Step) => void;
  goTo: (step: Step) => void;
  save: () => void;
};

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  amount: ({ type, data, change, goTo }) => (
    <AmountStep
      type={type}
      value={data.value}
      onChange={(value) => change({ value })}
      onNext={() => goTo('category')}
    />
  ),
  category: ({ type, select, goTo }) => (
    <CategoryStep
      type={type}
      onSelect={(category) => select({ category }, 'method')}
      onBack={() => goTo('amount')}
    />
  ),
  method: ({ type, select, goTo }) => (
    <PaymentMethodStep
      type={type}
      onSelect={(method) => select({ method }, method === 'CREDIT_CARD' ? 'card' : 'date')}
      onBack={() => goTo('category')}
    />
  ),
  card: ({ changeChoice, goTo }) => (
    <CardStep
      question={t('whichCard')}
      onSelect={(card) => {
        changeChoice({ card });
        goTo('installments');
      }}
      onBack={() => goTo('method')}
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
  date: ({ data, withCard, change, goTo }) => (
    <DateStep
      date={data.date}
      onChange={(date) => change({ date })}
      onNext={() => goTo('note')}
      onBack={() => goTo(withCard ? 'installments' : 'method')}
    />
  ),
  note: ({ data, withCard, saving, error, change, goTo, save }) => (
    <DescriptionStep
      description={data.description}
      onChange={(description) => change({ description })}
      summary={{
        amount: Number(data.value),
        category: data.category ? categoryName(data.category) : '',
        method: data.method ? PAYMENT_METHOD_LABEL[data.method] : '',
        date: data.date,
      }}
      details={withCard ? cardSummaryRows(data.choice) : undefined}
      notices={withCard ? [INSTALLMENT_NOTE] : undefined}
      saving={saving}
      error={error}
      onBack={() => goTo('date')}
      onSave={save}
    />
  ),
};
