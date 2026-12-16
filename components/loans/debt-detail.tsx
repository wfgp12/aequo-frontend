import { systemDescription } from '@/lib/domain/transactions';
import { t } from '@/lib/domain/texts';
import { Text } from '@/components/ui/text';
import type { DebtWithFigures } from '@/lib/api/debts';
import { pesosLabel, balanceView } from '@/lib/domain/debts';
import { shortDate } from '@/lib/utils/dates';
import { Pressable, View } from 'react-native';

/** El saldo y, debajo, lo prestado, los intereses y lo abonado, tal como los calculó el backend. */
export function DebtSummary({ debt }: { debt: DebtWithFigures }) {
  const balance = balanceView(debt.balance);
  const title = balance.inFavor ? t('balanceInFavor') : t('pendingBalance');
  const figures = [
    [t('borrowed'), debt.borrowed],
    [t('interest'), debt.interest],
    [t('paidSoFar'), debt.paid],
  ] as const;

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-4">
      <View accessible accessibilityLabel={`${title}, ${balance.pesosLabel}`}>
        <Text variant="muted">{title}</Text>
        <Text className="text-3xl font-bold">{balance.pesosLabel}</Text>
      </View>
      {figures.map(([label, value]) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}, ${pesosLabel(value)}`}
          className="flex-row items-center justify-between"
        >
          <Text variant="muted">{label}</Text>
          <Text className="font-semibold">{pesosLabel(value)}</Text>
        </View>
      ))}
    </View>
  );
}

type RowProps = {
  description: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  /** Cómo se anuncia el botón: "Eliminar el abono de $ 50.000, 20 de octubre de 2026". */
  deleteLabel: (amount: string, date: string) => string;
  onDelete: () => void;
};

/** Una fila del detalle (un monto prestado o un abono): qué es, cuándo, cuánto y su botón de eliminar. */
export function DebtDetailRow({ amount, date, deleteLabel, onDelete, ...row }: RowProps) {
  const description = systemDescription(row.description);
  const when = shortDate(date);
  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-4 py-2">
      <View
        accessible
        accessibilityLabel={`${description}, ${when}, ${pesosLabel(amount)}`}
        className="flex-1"
      >
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 font-semibold">{description}</Text>
          <Text className="font-semibold">{pesosLabel(amount)}</Text>
        </View>
        <Text variant="muted">{when}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={deleteLabel(pesosLabel(amount), when)}
        onPress={onDelete}
        hitSlop={8}
        className="min-h-11 justify-center"
      >
        <Text className="text-sm font-semibold text-destructive">{t('remove')}</Text>
      </Pressable>
    </View>
  );
}
