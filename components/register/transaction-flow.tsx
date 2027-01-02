import { ReplayedView } from '@/components/common/replayed-view';
import { ReviewLink } from '@/components/common/review-link';
import { categoryName } from '@/lib/domain/categories';
import { t } from '@/lib/domain/texts';
import { Confirmation } from '@/components/register/confirmation';
import { DraftNotice } from '@/components/register/draft-notice';
import { FlowHeader } from '@/components/register/flow-header';
import { CategoryStep } from '@/components/register/category-step';
import { installmentCount, InstallmentsStep } from '@/components/register/installments-step';
import { LeaveDialog } from '@/components/register/leave-dialog';
import { DescriptionStep } from '@/components/register/description-step';
import { DebtPaymentFlow } from '@/components/register/debt-payment-flow';
import type { FromRegister } from '@/components/register/flow-frame';
import { LoanFlow } from '@/components/register/loan-flow';
import { CardStep } from '@/components/register/card-step';
import { DateStep } from '@/components/register/date-step';
import { TransactionForm } from '@/components/register/transaction-form';
import { PaymentMethodStep } from '@/components/register/payment-method-step';
import { AmountStep } from '@/components/register/amount-step';
import type { TransactionType } from '@/lib/api/categories';
import { takeReplayed } from '@/lib/api/client';
import { createPurchase, type CreditPurchase } from '@/lib/api/cards';
import { createTransaction } from '@/lib/api/transactions';
import { formatAmount, formatPesos } from '@/lib/utils/money';
import {
  isCase,
  isKeyReused,
  changeErrorMessage,
  inProgressText,
  hasCode,
} from '@/lib/domain/errors';
import { today } from '@/lib/utils/dates';
import { PAYMENT_METHOD_LABEL } from '@/lib/domain/transactions';
import {
  initialCardChoice,
  cardSummaryRows,
  savePurchaseErrorMessage,
  INSTALLMENT_NOTE,
  type CardChoice,
} from '@/lib/domain/cards';
import {
  doubtText,
  requestFor,
  resumeStep,
  type Proposal,
  type Step,
  type TransactionData,
} from '@/lib/domain/drafts';
import { useDraft, useDraftWriter, type Draft } from '@/lib/hooks/use-draft';
import { useInstallmentPreview } from '@/lib/hooks/use-installment-preview';
import { useLeaveGuard } from '@/lib/hooks/use-leave-guard';
import { useProposedMethod } from '@/lib/hooks/use-proposed-method';
import { useSaveRecord } from '@/lib/hooks/use-save-record';
import { useSteps } from '@/lib/hooks/use-steps';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

// Lenguaje cotidiano, sin jerga técnica (RNF-04)
function errorMessage(e: unknown) {
  // 409: el backend sigue procesando el primer intento con esta misma clave
  if (isCase(e, 409, 'IDEMPOTENCY_IN_PROGRESS')) return inProgressText('movimiento');
  if (hasCode(e, 'CATEGORY_NOT_FOUND')) return t('categoryGone');
  return changeErrorMessage(e, t('saveRecordFailed')('movimiento'));
}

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

type Props = {
  type: TransactionType;
  /** Escritorio (≥ 768 px): un formulario combinado en lugar de los pasos. El estado y el guardado son los mismos. */
  desktop: boolean;
  /** «Registrar otro»: empieza de nuevo el registro del mismo tipo. */
  onAgain: () => void;
  onClose: () => void;
};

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
 * los mismos datos se piden en un solo formulario. Antes de dibujarlo se lee el borrador, para no perder lo que se
 * escriba mientras tanto.
 */
export function TransactionFlow(props: Props) {
  const draft = useDraft(props.type);
  if (!draft.restored) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator accessibilityLabel={t('loadingDraft')} />
      </View>
    );
  }
  return <Register {...props} draft={draft} restored={draft.restored} />;
}

function flowTitle(type: TransactionType, step: Step) {
  if (step === 'card' || step === 'installments') return t('creditCardTitle');
  return t(type === 'EXPENSE' ? 'newExpense' : 'newIncome');
}

const emptyData = (date: string): TransactionData => ({
  value: '',
  category: null,
  method: null,
  date,
  description: '',
  choice: initialCardChoice(),
});

type RegisterProps = Props & { draft: Draft; restored: NonNullable<Draft['restored']> };

function Register({ type, desktop, onAgain, onClose, draft, restored }: RegisterProps) {
  const [firstDate] = useState(today);
  const [data, setData] = useState<TransactionData>(() => restored.data ?? emptyData(firstDate));
  const { step, done, editing, goTo, forward, back, edit, restart } = useSteps<
    Step,
    TransactionData
  >(data, setData, () => resumeStep(data, restored.done), restored.done);
  // Se eligió «Me prestaron» o «Abono a un préstamo»
  const [inDebt, setInDebt] = useState(false);
  const [kept, setKept] = useState<TransactionData | null>(null);
  const unsaved = useDraftWriter(draft.store, data, done, firstDate, restored.doubt, inDebt);
  // El envío que puede haberse guardado ya: se avisa al recuperarlo o al caducar su clave
  const [doubt, setDoubt] = useState(restored.doubt);
  const estimate = useSummaryEstimate(data, !desktop && step === 'note');
  const { proposal, shown } = useProposedMethod(
    type,
    desktop && !inDebt,
    data,
    setData,
    firstDate,
    kept,
  );
  // `purchase` es la respuesta del guardado de una compra con tarjeta; null si se guardó un movimiento. `sent` es lo
  // que se envió (no lo que haya en pantalla al terminar): es lo que dice la confirmación.
  const { saving, error, saved, save, setNotice } = useSaveRecord<Saved>({ retry: saveRecord });

  const change = (partial: Partial<TransactionData>) => setData((d) => ({ ...d, ...partial }));
  const changeChoice = (partial: Partial<CardChoice>) =>
    setData((d) => ({ ...d, choice: { ...d.choice, ...partial } }));
  const withCard = data.method === 'CREDIT_CARD';
  const guard = useLeaveGuard(!saved && !inDebt && unsaved, saving, onClose);
  const leaveDialog = guard.asking ? (
    <LeaveDialog
      onKeep={guard.keep}
      onLeave={() => {
        draft.discard();
        guard.leave();
      }}
    />
  ) : null;
  const notice = (
    <DraftNotice
      recovered={restored.data !== null}
      doubt={doubt}
      disabled={saving}
      onRestart={() => {
        draft.discard();
        onAgain();
      }}
    />
  );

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

  // Con la clave ocupada no se sabe si ya se guardó: en vez de un error se avisa
  function withDoubtNotice(describeFailure: (e: unknown) => string) {
    return (e: unknown) => {
      const stored = isKeyReused(e) ? draft.pendingDoubt() : null;
      if (!stored) return describeFailure(e);
      setDoubt(stored);
      // Con el aviso ya a la vista nada cambiaría: se repite junto a «Guardar»
      if (doubt) setNotice(doubtText(stored));
      return null;
    };
  }

  async function saveRecord() {
    const request = requestFor(type, data);
    if (!request) return;
    // Caducada la clave de un envío sin confirmar, el aviso es obligatorio: este toque solo lo muestra
    const expired = draft.expiredDoubt();
    if (expired && !doubt) return setDoubt(expired);
    const sent: SentSummary = {
      amount: formatAmount(Number(data.value)),
      category: data.category ? categoryName(data.category) : '',
      card: data.choice.card?.name ?? '',
    };
    // La clave la pone el borrador, que la guarda antes de enviar y la recupera tras recargar
    await save(
      request,
      () =>
        draft.send(request, async (key) => {
          if ('purchase' in request) {
            const { cardId } = request;
            const purchase = await createPurchase(cardId, request.purchase, key);
            return { purchase, sent, replayed: takeReplayed(key), cardId };
          }
          await createTransaction(request.transaction, key);
          return { purchase: null, sent, replayed: takeReplayed(key) };
        }),
      withDoubtNotice(
        withFormRecovery(
          'purchase' in request ? (e) => savePurchaseErrorMessage(e, 'compra') : errorMessage,
        ),
      ),
    );
  }

  /** Del ingreso o egreso queda solo el valor. */
  function keepOnlyValue(value: string) {
    const next = { ...emptyData(firstDate), value };
    setData(next);
    setKept(next);
    if (Number(value) > 0) restart('category', ['amount']);
    else restart('amount', []);
  }
  function openDebt() {
    keepOnlyValue(data.value);
    setInDebt(true);
  }

  if (inDebt) {
    return (
      <DebtBranch
        type={type}
        from={{
          value: data.value,
          onValue: keepOnlyValue,
          send: draft.sendInstead,
          onBack: () => setInDebt(false),
          onDiscard: draft.discard,
          onAgain,
        }}
        onClose={onClose}
      />
    );
  }

  if (saved) {
    return <SavedResult type={type} saved={saved} onAgain={onAgain} onClose={onClose} />;
  }

  if (desktop) {
    return (
      <>
        <TransactionForm
          type={type}
          data={shown}
          saving={saving}
          error={error}
          change={change}
          changeChoice={changeChoice}
          onDebt={openDebt}
          onSave={() => {
            void saveRecord();
          }}
          onClose={guard.requestClose}
          notice={notice}
        />
        {leaveDialog}
      </>
    );
  }

  return (
    <>
      <FlowHeader
        title={flowTitle(type, step)}
        step={STEP_NUMBER[step]}
        onClose={guard.requestClose}
        disabled={saving}
      />
      {notice}
      {STEPS[step]({
        type,
        data,
        proposal,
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
        openDebt,
        save: () => {
          void saveRecord();
        },
      })}
      {leaveDialog}
    </>
  );
}

/** El préstamo o el abono en lugar del movimiento: paso a paso también en escritorio, con el ancho de móvil. */
function DebtBranch({
  type,
  from,
  onClose,
}: {
  type: TransactionType;
  from: FromRegister;
  onClose: () => void;
}) {
  const Flow = type === 'EXPENSE' ? DebtPaymentFlow : LoanFlow;
  return (
    <View className="w-full max-w-[420px] flex-1 self-center">
      <Flow from={from} onClose={onClose} />
    </View>
  );
}

/** Ir a ver lo que ya estaba guardado: la tarjeta de la compra o Movimientos. `replace` la monta de nuevo. */
function SeeSaved({ cardId }: { cardId?: string }) {
  const router = useRouter();
  return (
    <ReviewLink
      label={t(cardId ? 'seeCard' : 'seeTransactions')}
      onFollow={() =>
        router.replace(
          cardId ? { pathname: '/cards/[id]', params: { id: cardId } } : '/transactions',
        )
      }
    />
  );
}

/** Lo que se envió, ya en palabras: la confirmación lo dice tal cual, aunque la pantalla haya cambiado mientras tanto. */
type SentSummary = { amount: string; category: string; card: string };

type Saved = {
  purchase: CreditPurchase | null;
  sent: SentSummary;
  /** El backend contestó que ya estaba guardado; `cardId` solo en una compra con tarjeta. */
  replayed: boolean;
  cardId?: string;
};

/**
 * "¡Listo!" con lo que se registró: el movimiento o, si fue con tarjeta, la compra con sus cuotas. Si el backend
 * contestó que ya estaba guardado, se dice eso en su lugar.
 */
function SavedResult({
  type,
  saved: { sent, purchase, replayed, cardId },
  onAgain,
  onClose,
}: {
  type: TransactionType;
  saved: Saved;
  onAgain: () => void;
  onClose: () => void;
}) {
  if (replayed) {
    const review = <SeeSaved cardId={cardId} />;
    return <ReplayedView onClose={onClose} onAgain={onAgain} review={review} />;
  }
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
  proposal: Proposal | null;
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
  openDebt: () => void;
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
  category: ({ type, data, change, forward, back, openDebt }) => (
    <CategoryStep
      type={type}
      selectedItem={data.category?.id}
      onSelect={(category) => {
        change({ category });
        forward('method');
      }}
      onDebt={openDebt}
      onBack={() => back('amount')}
    />
  ),
  method: ({ type, data, proposal, change, goTo, forward, back }) => (
    <PaymentMethodStep
      type={type}
      selected={data.method ?? proposal?.paymentMethod}
      onSelect={(method) => {
        change({ method });
        // La tarjeta sigue con sus pasos, aunque se esté corrigiendo desde el resumen
        if (method === 'CREDIT_CARD') goTo('card');
        else forward('date');
      }}
      onBack={() => back('category')}
    />
  ),
  card: ({ data, proposal, changeChoice, goTo, back }) => (
    <CardStep
      question={t('whichCard')}
      selected={data.choice.card?.id ?? proposal?.card?.id}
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
