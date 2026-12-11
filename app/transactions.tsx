import { t } from '@/lib/domain/texts';
import { DateFilters } from '@/components/transactions/date-filters';
import { TransactionRow } from '@/components/transactions/transaction-row';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { ListedTransaction } from '@/lib/api/transactions';
import { dayHeading, today } from '@/lib/utils/dates';
import { groupByDay, isEditable } from '@/lib/domain/transactions';
import { useTransactions } from '@/lib/hooks/use-transactions';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, SectionList, View } from 'react-native';

/**
 * Lista de movimientos (wireframe "Movimientos", de Figma): más recientes primero, agrupados por día, con
 * filtros Desde/Hasta independientes del periodo del dashboard y carga progresiva al llegar al final.
 * Como en el diseño, "Hasta" empieza en hoy.
 */
export default function Transactions() {
  const router = useRouter();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(today());
  const [editing, setEditing] = useState<ListedTransaction | null>(null);
  const { items, loading, error, hasMore, loadingMore, loadMoreError, loadMore, reload } =
    useTransactions({ from: from || undefined, to: to || undefined });
  const sections = useMemo(() => groupByDay(items), [items]);

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <View className="w-full max-w-[420px] flex-1 self-center">
        <View className="flex-row items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('goBack')}
            onPress={() => router.back()}
            hitSlop={12}
          >
            <Text className="text-2xl">‹</Text>
          </Pressable>
          <Text className="text-xl font-bold">{t('transactions')}</Text>
        </View>

        <View className="mt-4">
          <DateFilters
            from={from}
            to={to}
            onChange={(field, iso) => (field === 'from' ? setFrom(iso) : setTo(iso))}
          />
        </View>

        {loading ? (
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
        ) : items.length === 0 ? (
          <View className="flex-1 items-center justify-center">
            <Text variant="muted" className="text-center">
              {t('noTransactions')}
            </Text>
          </View>
        ) : (
          <SectionList
            testID="transaction-list"
            className="mt-4"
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
                onPress={isEditable(item) ? () => setEditing(item) : undefined}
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
      </View>

      {editing ? (
        <EditTransactionSheet
          key={editing.id}
          item={editing}
          onClose={() => setEditing(null)}
          onChanged={reload}
        />
      ) : null}
    </View>
  );
}
