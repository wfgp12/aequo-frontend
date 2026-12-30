import { CardStatus, type Source } from '@/components/common/card-status';
import { Card } from '@/components/home/card';
import { HomeLink } from '@/components/home/home-link';
import { Text } from '@/components/ui/text';
import type { TransactionPage } from '@/lib/api/transactions';
import { LATEST_COUNT } from '@/lib/domain/home';
import { t } from '@/lib/domain/texts';
import { signedAmount, transactionTitle } from '@/lib/domain/transactions';
import { shortDate } from '@/lib/utils/dates';
import { cn } from '@/lib/utils/utils';
import { View } from 'react-native';

/** Los movimientos más recientes, solo de lectura: se editan desde Movimientos. */
export function LatestTransactions({
  source,
}: {
  source: Source & { data: TransactionPage | null };
}) {
  return (
    <Card title={t('homeLatest')}>
      <CardStatus kind="transactions" source={source}>
        {source.data?.items.slice(0, LATEST_COUNT).map((item) => (
          <View key={item.id} className="min-h-14 flex-row items-center gap-3">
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
              <Text variant="muted" className="text-xs">
                {shortDate(item.date)}
              </Text>
            </View>
            <Text className="font-semibold">{signedAmount(item)}</Text>
          </View>
        ))}
        <HomeLink label={t('seeAll')} href="/transactions" className="self-start" />
      </CardStatus>
    </Card>
  );
}
