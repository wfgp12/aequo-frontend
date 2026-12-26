import { t } from '@/lib/domain/texts';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import type { RecurringIncome } from '@/lib/api/recurring-incomes';
import { recurringRowLabel, recurringSubtitle } from '@/lib/domain/recurring-incomes';
import { cn } from '@/lib/utils/utils';
import { signedPesos } from '@/lib/utils/money';
import { Pressable } from '@/components/ui/lock';
import { ActivityIndicator, View } from 'react-native';

type Props = {
  income: RecurringIncome;
  /** Cambiando su estado: el interruptor no se puede tocar de nuevo. */
  busy: boolean;
  onOpen: () => void;
  onToggle: () => void;
};

/**
 * La tarjeta de un ingreso recurrente: la tarjeta abre su hoja y el interruptor activa o desactiva. Son hermanos (no
 * uno dentro del otro) para que el lector de pantalla los anuncie por separado y tocar uno no active el otro.
 */
export function IncomeRow({ income, busy, onOpen, onToggle }: Props) {
  return (
    <View
      className={cn(
        'min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card pr-4',
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recurringRowLabel(income)}
        onPress={onOpen}
        className="min-h-14 flex-1 justify-center py-2 pl-4"
      >
        <Text className={cn('font-semibold', !income.active && 'text-muted-foreground')}>
          {income.description}
        </Text>
        <Text variant="muted">{recurringSubtitle(income)}</Text>
        <Text className={cn('font-semibold', !income.active && 'text-muted-foreground')}>
          {signedPesos(income.amount)}
        </Text>
        {income.active ? null : (
          <Text variant="muted" className="text-xs font-semibold">
            {t('turnedOff')}
          </Text>
        )}
      </Pressable>
      {busy ? <ActivityIndicator /> : null}
      <Switch
        accessibilityLabel={income.description}
        value={income.active}
        onValueChange={onToggle}
        disabled={busy}
      />
    </View>
  );
}
