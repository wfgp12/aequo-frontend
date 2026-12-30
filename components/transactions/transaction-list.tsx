import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TransactionRow } from '@/components/transactions/transaction-row';
import type { ListedTransaction } from '@/lib/api/transactions';
import { t } from '@/lib/domain/texts';
import { isEditable, type DaySection } from '@/lib/domain/transactions';
import { dayHeading } from '@/lib/utils/dates';
import { ActivityIndicator, SectionList, View } from 'react-native';

type Props = {
  /** Por qué no hay lista (filtros que no tienen sentido); reemplaza a todos los demás estados. */
  notice: string | null;
  sections: DaySection[];
  itemCount: number;
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreError: string | null;
  desktop: boolean;
  loadMore: () => Promise<void> | void;
  reload: () => void;
  onSelect: (item: ListedTransaction) => void;
};

/** La lista de movimientos con sus estados: cargando, error, vacía y la lista agrupada por día con carga progresiva. */
export function TransactionList({
  notice,
  sections,
  itemCount,
  loading,
  error,
  hasMore,
  loadingMore,
  loadMoreError,
  desktop,
  loadMore,
  reload,
  onSelect,
}: Props) {
  return (
    <>
      {notice ? (
        <View className="flex-1 items-center justify-center">
          <Text variant="muted" role="alert" className="text-center">
            {notice}
          </Text>
        </View>
      ) : loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator accessibilityLabel={t('loadingTransactions')} />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center gap-4">
          <Text variant="muted" role="alert" className="text-center">
            {error}
          </Text>
          <Button variant="outline" onPress={reload}>
            <Text>{t('retry')}</Text>
          </Button>
        </View>
      ) : itemCount === 0 ? (
        <View className="flex-1 items-center justify-center">
          <Text variant="muted" className="text-center">
            {t('noTransactions')}
          </Text>
        </View>
      ) : (
        <SectionList
          testID="transaction-list"
          className={desktop ? 'mt-2' : 'mt-4'}
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <Text variant="muted" className="mb-2 mt-3 bg-background text-xs font-semibold">
              {dayHeading(section.date)}
            </Text>
          )}
          renderItem={({ item }) => (
            <TransactionRow
              item={item}
              onPress={isEditable(item) ? () => onSelect(item) : undefined}
            />
          )}
          stickySectionHeadersEnabled={false}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (hasMore) void loadMore();
          }}
          ListFooterComponent={
            <View className="items-center py-4">
              {loadingMore ? (
                <View className="flex-row items-center gap-2">
                  <ActivityIndicator />
                  <Text variant="muted" className="text-xs">
                    {t('loadingMore')}
                  </Text>
                </View>
              ) : loadMoreError ? (
                <View className="items-center gap-2">
                  <Text variant="muted" role="alert" className="text-center text-xs">
                    {loadMoreError}
                  </Text>
                  <Button
                    variant="outline"
                    onPress={() => {
                      void loadMore();
                    }}
                  >
                    <Text>{t('retry')}</Text>
                  </Button>
                </View>
              ) : null}
            </View>
          }
        />
      )}
    </>
  );
}
