import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import type { BudgetSummary } from '@/lib/api/budgets';
import { isSettled } from '@/lib/domain/budgets';
import { signedPesos } from '@/lib/utils/money';
import { View } from 'react-native';

function Line({ label, value, indented }: { label: string; value: string; indented?: boolean }) {
  return (
    <View
      className={
        indented ? 'flex-row justify-between gap-3 pl-4' : 'flex-row justify-between gap-3'
      }
    >
      <Text variant="muted" className="min-w-0 flex-1">
        {label}
      </Text>
      <Text className="shrink-0 font-semibold">{value}</Text>
    </View>
  );
}

/** Lo que falta pagar del mes, tal como lo suma el backend, y de qué se compone: gastos fijos y cada tarjeta. */
export function PendingBlock({ pending }: { pending: BudgetSummary['pending'] }) {
  return (
    <View className="gap-2 rounded-xl border border-border bg-card p-4">
      <Text variant="muted">{t('leftToPay')}</Text>
      <Text className="text-2xl font-bold">{signedPesos(pending.total)}</Text>
      {isSettled(pending.total) ? <Text variant="muted">{t('nothingPending')}</Text> : null}
      <Line label={t('unpaidFixedExpenses')} value={signedPesos(pending.obligations)} />
      <Line label={t('cardsEstimate')} value={signedPesos(pending.cards)} />
      {pending.byCard.map((card) => (
        <Line
          key={card.cardId}
          indented
          label={card.name}
          value={isSettled(card.pending) ? t('upToDate') : signedPesos(card.pending)}
        />
      ))}
    </View>
  );
}
