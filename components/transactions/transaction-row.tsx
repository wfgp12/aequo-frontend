import { Text } from '@/components/ui/text';
import type { ListedTransaction } from '@/lib/api/transactions';
import { signedAmount, transactionSubtitle, transactionTitle } from '@/lib/domain/transactions';
import { cn } from '@/lib/utils/utils';
import { Pressable } from '@/components/ui/lock';
import { View } from 'react-native';

/** Una fila de la lista: marca de categoría, título, "Categoría · Método" y el monto con su signo. */
export function TransactionRow({
  item,
  onPress,
}: {
  item: ListedTransaction;
  /** Sin ella la fila solo se lee (el dinero recibido no se edita desde aquí). */
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      className="mb-2 min-h-14 flex-row items-center gap-3 rounded-xl border border-border bg-card px-3 py-2"
    >
      <View
        className={cn(
          'size-9 rounded-full',
          item.type === 'INCOME' ? 'bg-primary' : 'bg-muted dark:bg-muted-foreground/25',
        )}
      />
      <View className="flex-1">
        <Text className="font-semibold" numberOfLines={1}>
          {transactionTitle(item)}
        </Text>
        <Text variant="muted" className="text-xs" numberOfLines={1}>
          {transactionSubtitle(item)}
        </Text>
      </View>
      <Text className="font-semibold">{signedAmount(item)}</Text>
    </Pressable>
  );
}
