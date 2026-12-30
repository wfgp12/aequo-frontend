import { Icon } from '@/components/ui/icon';
import { t } from '@/lib/domain/texts';
import { AmountField } from '@/components/common/amount-field';
import { DateSelector } from '@/components/common/date-selector';
import { DoubtNotice } from '@/components/common/doubt-notice';
import { PillSelector } from '@/components/common/pill-selector';
import { Field, FIELD_STYLE, FormFooter } from '@/components/cards/form-sheet';
import { ListRow, ListState } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { FixedObligation, ObligationPayment } from '@/lib/api/budgets';
import { listCards, listPurchases, type Card } from '@/lib/api/cards';
import type { PaymentMethod } from '@/lib/api/transactions';
import {
  amountText,
  choicesLoadFailure,
  expensesFrom,
  initialPaymentDate,
  parsePayNow,
  purchasesLoadFailure,
} from '@/lib/domain/budgets';
import { hasCode } from '@/lib/domain/errors';
import { NON_CREDIT_METHODS } from '@/lib/domain/payment-methods';
import { isEditable, transactionTitle } from '@/lib/domain/transactions';
import type { DoubtPlace } from '@/lib/hooks/use-attempt';
import { useExpenseChoices } from '@/lib/hooks/use-expense-choices';
import { useRemoteList } from '@/lib/hooks/use-remote-list';
import { useRemoteResource } from '@/lib/hooks/use-remote-resource';
import type { ParseResult } from '@/lib/hooks/use-save-sheet';
import { shortDate } from '@/lib/utils/dates';
import { signedPesos } from '@/lib/utils/money';
import { useCallback, useState } from 'react';
import { Pressable } from '@/components/ui/lock';
import { ActivityIndicator, View } from 'react-native';

/** Lo que la hoja le da a cada forma de pagar para guardar el pago y mostrar cómo va. */
export type PayControls = {
  obligation: FixedObligation;
  /** Valida y guarda; `onFailure` deja que la forma de pagar reaccione a un fallo (por ejemplo, pedir de nuevo su lista). */
  pay: (parsed: ParseResult<ObligationPayment>, onFailure?: (e: unknown) => void) => void;
  saving: boolean;
  notice: string | null;
  /** El aviso de posible guardado de un pago nuevo. */
  doubt: DoubtPlace;
  /** Cierra la hoja al ir a revisar. */
  onReview: () => void;
  clearNotice: () => void;
  /** El gasto ya está pagado o ya no existe: no se puede guardar otra vez. */
  gone: boolean;
};

/** Una opción grande de "¿Cómo lo pagaste?". */
function Option({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onPress}
      className="min-h-14 flex-row items-center justify-between rounded-xl border border-border bg-card px-4"
    >
      <Text className="font-semibold">{text}</Text>
      <Icon name="chevron" size={20} tone="muted" />
    </Pressable>
  );
}

type Way = 'now' | 'noted' | 'cards';

/** Las tres formas de decir cómo se pagó el gasto fijo. */
export function HowView({ onPick }: { onPick: (way: Way) => void }) {
  return (
    <View className="gap-3 pt-4">
      <Option text={t('payNow')} onPress={() => onPick('now')} />
      <Option text={t('payNoted')} onPress={() => onPick('noted')} />
      <Option text={t('payByCard')} onPress={() => onPick('cards')} />
      <Text variant="muted" className="text-xs">
        {t('payNotedHelp')}
      </Text>
    </View>
  );
}

/** Un pago nuevo: valor (el estimado, que se puede cambiar), fecha y medio de pago. */
export function PayNowView(controls: PayControls) {
  const { obligation, pay, saving, notice, clearNotice, gone, doubt, onReview } = controls;
  const [value, setValue] = useState(amountText(obligation.budgetedAmount));
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [date, setDate] = useState(() => initialPaymentDate(obligation.period));

  // Cualquier cambio en el formulario deja de mostrar el aviso anterior
  const change =
    <T,>(setter: (value: T) => void) =>
    (next: T) => {
      setter(next);
      clearNotice();
    };

  const doubtNotice = (at: 'top' | 'bottom') => (
    <DoubtNotice show={doubt === at} text={t('maybeSavedTransaction')} review onClose={onReview} />
  );

  return (
    <>
      {doubtNotice('top')}
      <Field label={t('amountPaid')}>
        <AmountField value={value} onChange={change(setValue)} className={FIELD_STYLE} />
      </Field>
      <Field label={t('paymentDate')}>
        <DateSelector date={date} onChange={change(setDate)} initialMonth={obligation.period} />
      </Field>
      <Field label={t('howYouPaid')}>
        <PillSelector options={NON_CREDIT_METHODS} value={method} onSelect={change(setMethod)} />
      </Field>
      <FormFooter
        doubt={doubtNotice('bottom')}
        notice={notice}
        saving={saving}
        saveText={t('savePayment')}
        saveDisabled={gone}
        onSave={() => pay(parsePayNow({ value, method, date }, obligation.budgetedAmount))}
      />
    </>
  );
}

/** Lo que se elige en una lista (un egreso o una compra) y guarda con "Guardar pago". */
function ChooseFooter({
  controls,
  payment,
  onFailure,
}: {
  controls: PayControls;
  /** Lo que se paga con lo elegido; null mientras no hay nada elegido. */
  payment: ObligationPayment | null;
  onFailure: (e: unknown) => void;
}) {
  const { pay, saving, notice, gone } = controls;
  return (
    <FormFooter
      notice={notice}
      saving={saving}
      saveText={t('savePayment')}
      saveDisabled={payment === null || gone}
      onSave={() => payment && pay({ data: payment }, onFailure)}
    />
  );
}

/** Los egresos ya anotados (solo los ordinarios) para elegir con cuál se pagó. */
export function NotedView(controls: PayControls) {
  const choices = useExpenseChoices(expensesFrom(controls.obligation.period));
  const [selected, setSelected] = useState<string | null>(null);
  const rows = choices.items.filter((item) => item.type === 'EXPENSE' && isEditable(item));

  return (
    <>
      <ListState
        loadingLabel={t('loadingTransactions')}
        loading={choices.loading}
        failure={choices.failure}
        onRetry={choices.reload}
      >
        <View className="gap-3 pt-4">
          {rows.length === 0 && !choices.hasMore ? (
            <Text variant="muted" className="text-center">
              {t('noExpensesToChoose')}
            </Text>
          ) : (
            rows.map((item) => (
              <ListRow
                key={item.id}
                title={transactionTitle(item)}
                detail={shortDate(item.date)}
                right={signedPesos(item.amount)}
                selected={item.id === selected}
                onPress={() => {
                  setSelected(item.id);
                  controls.clearNotice();
                }}
              />
            ))
          )}
          {choices.moreFailure ? (
            <Text variant="muted" role="alert" className="text-center">
              {choices.moreFailure.message}
            </Text>
          ) : null}
          {choices.loadingMore ? (
            <ActivityIndicator accessibilityLabel={t('loadingMore')} />
          ) : choices.hasMore ? (
            <Button variant="outline" onPress={() => void choices.loadMore()}>
              <Text>{choices.moreFailure ? t('retry') : t('seeMore')}</Text>
            </Button>
          ) : null}
        </View>
      </ListState>
      <ChooseFooter
        controls={controls}
        payment={selected === null ? null : { transactionId: selected }}
        onFailure={(e) => {
          if (hasCode(e, 'TRANSACTION_NOT_FOUND')) {
            setSelected(null);
            choices.reload();
          }
        }}
      />
    </>
  );
}

/** Las tarjetas del usuario: al tocar una se ven sus compras. */
export function CardsView({ onPick }: { onPick: (card: Card) => void }) {
  const cards = useRemoteList(listCards, choicesLoadFailure);

  return (
    <ListState
      loadingLabel={t('loadingCards')}
      loading={cards.loading}
      failure={cards.failure}
      onRetry={cards.reload}
    >
      <View className="gap-3 pt-4">
        {cards.items.length === 0 ? (
          <Text variant="muted" className="text-center">
            {t('noCardsToChoose')}
          </Text>
        ) : (
          cards.items.map((card) => (
            <ListRow key={card.id} title={card.name} withArrow onPress={() => onPick(card)} />
          ))
        )}
      </View>
    </ListState>
  );
}

/** Las compras de una tarjeta (sin avances) para elegir con cuál se pagó; muestra su valor total. */
export function PurchasesView({ card, ...controls }: PayControls & { card: Card }) {
  const load = useCallback(() => listPurchases(card.id), [card.id]);
  const purchases = useRemoteResource(card.id, load, purchasesLoadFailure);
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <>
      <ListState
        loadingLabel={t('loadingPurchases')}
        loading={purchases.loading}
        failure={purchases.failure}
        onRetry={purchases.reload}
      >
        <View className="gap-3 pt-4">
          {(purchases.data ?? []).length === 0 ? (
            <Text variant="muted" className="text-center">
              {t('noPurchases')}
            </Text>
          ) : (
            (purchases.data ?? []).map((purchase) => (
              <ListRow
                key={purchase.id}
                title={purchase.description}
                detail={shortDate(purchase.date)}
                right={signedPesos(purchase.value)}
                selected={purchase.id === selected}
                onPress={() => {
                  setSelected(purchase.id);
                  controls.clearNotice();
                }}
              />
            ))
          )}
        </View>
      </ListState>
      <ChooseFooter
        controls={controls}
        payment={selected === null ? null : { purchaseId: selected }}
        onFailure={(e) => {
          if (hasCode(e, 'PURCHASE_NOT_FOUND')) {
            setSelected(null);
            purchases.reload();
          }
        }}
      />
    </>
  );
}
