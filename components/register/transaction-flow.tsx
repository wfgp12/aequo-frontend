import { categoryName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { FlowHeader } from '@/components/register/flow-header';
import { CategoryStep } from '@/components/register/category-step';
import { installmentCount, InstallmentsStep } from '@/components/register/installments-step';
import { LeaveDialog } from '@/components/register/leave-dialog';
import { DescriptionStep } from '@/components/register/description-step';
import { CardStep } from '@/components/register/card-step';
import { DateStep } from '@/components/register/date-step';
import { TransactionForm } from '@/components/register/transaction-form';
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
import { useInstallmentPreview } from '@/lib/hooks/use-installment-preview';
import { useLeaveGuard } from '@/lib/hooks/use-leave-guard';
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

export type TransactionData = {
  value: string;
  category: Category | null;
  method: PaymentMethodOption['value'] | null;
  date: string;
  description: string;
  choice: CardChoice;
};

type Props = {
  type: TransactionType;
  /** Escritorio (≥ 768 px): un formulario combinado en lugar de los pasos. El estado y el guardado son los mismos. */
  desktop: boolean;
  /** «Registrar otro»: empieza de nuevo el registro del mismo tipo. */
  onAgain: () => void;
  onClose: () => void;
};

// Con algo escrito o elegido, salir pregunta antes
const hasInput = (
  { value, category, method, date, description, choice }: TransactionData,
  firstDate: string,
) =>
  [Number(value) > 0, category, method, date !== firstDate, description, choice.card].some(Boolean);

/**
 * Los pasos del registro guiado. Desde el resumen se puede abrir uno para corregirlo: se guarda una copia de lo
 * registrado, confirmar vuelve al resumen y «Atrás» recupera la copia.
 */
function useSteps(data: TransactionData, restore: (copy: TransactionData) => void) {
  const [step, setStep] = useState<Step>('amount');
  const [beforeEdit, setBeforeEdit] = useState<TransactionData | null>(null);

  function goTo(next: Step) {
    if (next === 'note') setBeforeEdit(null);
    setStep(next);
  }

  return {
    step,
    editing: beforeEdit !== null,
    goTo,
    forward: (next: Step) => goTo(beforeEdit ? 'note' : next),
    back: (previous: Step) => {
      if (!beforeEdit) return goTo(previous);
      restore(beforeEdit);
      goTo('note');
    },
    edit: (target: Step) => {
      setBeforeEdit(data);
      setStep(target);
    },
  };
}

const missingEstimate = ({ method, choice }: TransactionData) =>
  method === 'CREDIT_CARD' && choice.card !== null && choice.preview === null;

/** En el resumen, si la cuota dejó de valer (se corrigió el valor) se le vuelve a pedir al backend. */
function useSummaryEstimate(data: TransactionData, onSummary: boolean) {
  const { value, choice } = data;
  const stale = onSummary && missingEstimate(data);
  const { view } = useInstallmentPreview(
    choice.card?.id ?? '',
    Number(value),
    stale ? installmentCount(choice) : null,
    choice.firstPayment,
  );
  if (!stale) return { choice, ready: true, failure: null };
  if (view.status === 'ready') {
    return { choice: { ...choice, preview: view.installment }, ready: true, failure: null };
  }
  return { choice, ready: false, failure: view.status === 'failed' ? view.failure.message : null };
}

/**
 * Estado y pasos del registro guiado. El tipo (ingreso o egreso) lo fija el botón con el que se entró. En escritorio
 * los mismos datos se piden en un solo formulario.
 */
export function TransactionFlow({ type, desktop, onAgain, onClose }: Props) {
  const [firstDate] = useState(today);
  const [data, setData] = useState<TransactionData>({
    value: '',
    category: null,
    method: null,
    date: firstDate,
    description: '',
    choice: initialCardChoice(),
  });
  const { step, editing, goTo, forward, back, edit } = useSteps(data, setData);
  const estimate = useSummaryEstimate(data, !desktop && step === 'note');
  // `purchase` es la respuesta del guardado de una compra con tarjeta; null si se guardó un movimiento. `sent` es lo
  // que se envió (no lo que haya en pantalla al terminar): es lo que dice la confirmación.
  const { saving, error, saved, save } = useSaveRecord<{
    purchase: CreditPurchase | null;
    sent: SentSummary;
  }>();

  const change = (partial: Partial<TransactionData>) => setData((d) => ({ ...d, ...partial }));
  const changeChoice = (partial: Partial<CardChoice>) =>
    setData((d) => ({ ...d, choice: { ...d.choice, ...partial } }));
  const withCard = data.method === 'CREDIT_CARD';
  const guard = useLeaveGuard(!saved && hasInput(data, firstDate), saving, onClose);
  const leaveDialog = guard.asking ? (
    <LeaveDialog onKeep={guard.keep} onLeave={guard.leave} />
  ) : null;

  // En el formulario de escritorio lo que ya no existe se borra de la selección en lugar de pedir volver atrás
  function withFormRecovery(describeFailure: (e: unknown) => string) {
    if (!desktop) return describeFailure;
    return (e: unknown) => {
      if (hasCode(e, 'CATEGORY_NOT_FOUND')) {
        change({ category: null });
        return t('categoryGoneOnForm');
      }
      if (hasCode(e, 'CARD_NOT_FOUND')) {
        changeChoice({ card: null, preview: null });
        return t('cardGoneOnForm');
      }
      return describeFailure(e);
    };
  }

  async function saveRecord() {
    const { category, method, value, date, description, choice } = data;
    // Defensa en una ruta de dinero: sin un valor mayor que cero no se envía nada
    if (!(Number(value) > 0)) return;
    if (!category || !method) return;
    const note = description.trim();
    const sent: SentSummary = {
      amount: formatPesos(Number(value)),
      category: categoryName(category),
      card: choice.card?.name ?? '',
    };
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
        async (key) => ({ purchase: await createPurchase(cardId, purchase, key), sent }),
        withFormRecovery((e) => savePurchaseErrorMessage(e, 'compra')),
      );
      return;
    }
    const created: NewTransaction = {
      type,
      amount: Number(value),
      date,
      categoryId: category.id,
      paymentMethod: method,
      // Sin nota no viaja la propiedad `description`
      ...(note ? { description: note } : {}),
    };
    await save(
      created,
      async (key) => {
        await createTransaction(created, key);
        return { purchase: null, sent };
      },
      withFormRecovery(errorMessage),
    );
  }

  if (saved) {
    return (
      <SavedConfirmation
        type={type}
        sent={saved.sent}
        purchase={saved.purchase}
        onAgain={onAgain}
        onClose={onClose}
      />
    );
  }

  if (desktop) {
    return (
      <>
        <TransactionForm
          type={type}
          data={data}
          saving={saving}
          error={error}
          change={change}
          changeChoice={changeChoice}
          onSave={() => {
            void saveRecord();
          }}
          onClose={guard.requestClose}
        />
        {leaveDialog}
      </>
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
        onClose={guard.requestClose}
      />
      {STEPS[step]({
        type,
        data,
        withCard,
        saving,
        error,
        estimate,
        editing,
        change,
        changeChoice,
        goTo,
        forward,
        back,
        edit,
        save: () => {
          void saveRecord();
        },
      })}
      {leaveDialog}
    </>
  );
}

/** Lo que se envió, ya en palabras: la confirmación lo dice tal cual, aunque la pantalla haya cambiado mientras tanto. */
type SentSummary = { amount: string; category: string; card: string };

/** "¡Listo!" con lo que se registró: el movimiento o, si fue con tarjeta, la compra con sus cuotas. */
function SavedConfirmation({
  type,
  sent,
  purchase,
  onAgain,
  onClose,
}: {
  type: TransactionType;
  sent: SentSummary;
  purchase: CreditPurchase | null;
  onAgain: () => void;
  onClose: () => void;
}) {
  const { amount, category, card } = sent;
  return (
    <Confirmation
      message={
        purchase
          ? t('purchaseSaved')({
              amount,
              category,
              card,
              count: purchase.installments,
              installment: formatPesos(purchase.installment),
            })
          : t(type === 'EXPENSE' ? 'expenseSaved' : 'incomeSaved')(amount, category)
      }
      onAgain={onAgain}
      onClose={onClose}
    />
  );
}

type StepProps = {
  type: TransactionType;
  data: TransactionData;
  withCard: boolean;
  saving: boolean;
  error: string | null;
  estimate: ReturnType<typeof useSummaryEstimate>;
  editing: boolean;
  change: (partial: Partial<TransactionData>) => void;
  changeChoice: (partial: Partial<CardChoice>) => void;
  goTo: (step: Step) => void;
  forward: (next: Step) => void;
  back: (previous: Step) => void;
  edit: (step: Step) => void;
  save: () => void;
};

// Las filas de la tarjeta que se pueden corregir, y en qué paso (la cuota y el último pago los calcula el backend)
const CARD_ROW_STEP: Partial<Record<string, Step>> = {
  [t('card')]: 'card',
  [t('installmentsLabel')]: 'installments',
  [t('firstPayment')]: 'installments',
};

const cardRows = (choice: CardChoice, edit: (step: Step) => void) =>
  cardSummaryRows(choice, true).map((row) => {
    const target = CARD_ROW_STEP[row.label];
    return target ? { ...row, onPress: () => edit(target) } : row;
  });

// Cada paso dibuja su pantalla y dice a cuál se va hacia adelante y hacia atrás
const STEPS: Record<Step, (p: StepProps) => ReactNode> = {
  amount: ({ type, data, change, forward }) => (
    <AmountStep
      type={type}
      value={data.value}
      // Con otro valor, la cuota que se había estimado ya no vale
      onChange={(value) => change({ value, choice: { ...data.choice, preview: null } })}
      onNext={() => forward('category')}
    />
  ),
  category: ({ type, data, change, forward, back }) => (
    <CategoryStep
      type={type}
      selectedItem={data.category?.id}
      onSelect={(category) => {
        change({ category });
        forward('method');
      }}
      onBack={() => back('amount')}
    />
  ),
  method: ({ type, data, change, goTo, forward, back }) => (
    <PaymentMethodStep
      type={type}
      selected={data.method}
      onSelect={(method) => {
        change({ method });
        // La tarjeta sigue con sus pasos, aunque se esté corrigiendo desde el resumen
        if (method === 'CREDIT_CARD') goTo('card');
        else forward('date');
      }}
      onBack={() => back('category')}
    />
  ),
  card: ({ changeChoice, goTo, back }) => (
    <CardStep
      question={t('whichCard')}
      onSelect={(card) => {
        changeChoice({ card });
        goTo('installments');
      }}
      onBack={() => back('method')}
    />
  ),
  installments: ({ data, changeChoice, forward, back }) =>
    data.choice.card ? (
      <InstallmentsStep
        card={data.choice.card}
        value={Number(data.value)}
        choice={data.choice}
        onChange={changeChoice}
        onNext={(preview) => {
          changeChoice({ preview });
          forward('date');
        }}
        onBack={() => back('card')}
      />
    ) : null,
  date: ({ data, withCard, change, forward, back }) => (
    <DateStep
      quickPick
      date={data.date}
      onChange={(date) => change({ date })}
      onNext={() => forward('note')}
      onBack={() => back(withCard ? 'installments' : 'method')}
    />
  ),
  note: ({ data, withCard, saving, error, estimate, change, goTo, edit, save }) => (
    <DescriptionStep
      description={data.description}
      onChange={(description) => change({ description })}
      summary={{
        amount: Number(data.value),
        category: data.category ? categoryName(data.category) : '',
        method: data.method ? PAYMENT_METHOD_LABEL[data.method] : '',
        date: data.date,
      }}
      details={withCard ? cardRows(estimate.choice, edit) : undefined}
      notices={withCard ? [INSTALLMENT_NOTE] : undefined}
      saving={saving}
      error={error ?? estimate.failure}
      canSave={estimate.ready}
      onEdit={edit}
      onBack={() => goTo('date')}
      onSave={save}
    />
  ),
};
