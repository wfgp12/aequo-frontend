import { BackArrow } from '@/components/common/back-arrow';
import { t } from '@/lib/domain/texts';
import { DateFilters } from '@/components/transactions/date-filters';
import { TransactionList } from '@/components/transactions/transaction-list';
import { EditTransactionSheet } from '@/components/transactions/edit-transaction-sheet';
import { Lock, LockReport } from '@/components/ui/lock';
import { Text } from '@/components/ui/text';
import type { ListedTransaction } from '@/lib/api/transactions';
import { today } from '@/lib/utils/dates';
import { isDesktop } from '@/lib/domain/navigation';
import { groupByDay } from '@/lib/domain/transactions';
import { useTransactions } from '@/lib/hooks/use-transactions';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

const MOBILE = {
  page: 'w-full flex-1 max-w-[420px] self-center',
  top: '',
  title: 'text-xl font-bold',
  filters: 'mt-4',
  body: 'flex-1',
  list: 'flex-1',
};

const DESKTOP = {
  page: 'w-full flex-1 max-w-[1040px] self-center',
  top: 'flex-row items-end justify-between gap-6',
  title: 'text-3xl font-bold',
  filters: 'w-[420px]',
  body: 'flex-1 mt-6 flex-row gap-6',
  list: 'flex-1 rounded-xl bg-muted px-5 pb-5 pt-2',
};

/**
 * Lista de movimientos (wireframe "Movimientos", de Figma): más recientes primero, agrupados por día, con
 * filtros Desde/Hasta independientes del periodo del dashboard y carga progresiva al llegar al final.
 * Como en el diseño, "Hasta" empieza en hoy.
 */
export default function Transactions() {
  const desktop = isDesktop(useWindowDimensions().width);
  const layout = desktop ? DESKTOP : MOBILE;
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(today());
  const [editing, setEditing] = useState<ListedTransaction | null>(null);
  // El panel de edición está guardando: ni la lista ni los filtros pueden reemplazarlo (CA-RF06-163)
  const [busy, setBusy] = useState(false);
  const { items, loading, error, inverted, hasMore, loadingMore, loadMoreError, loadMore, reload } =
    useTransactions({ from: from || undefined, to: to || undefined });
  const sections = useMemo(() => groupByDay(items), [items]);

  return (
    <View className="flex-1 bg-background px-5 pt-12">
      <View className={layout.page}>
        <Lock locked={busy}>
          <View className={layout.top}>
            <View className="flex-row items-center gap-3">
              <BackArrow section="/transactions" />
              <Text className={layout.title}>{t('transactions')}</Text>
            </View>

            <View className={layout.filters}>
              <DateFilters
                from={from}
                to={to}
                onChange={(field, iso) => (field === 'from' ? setFrom(iso) : setTo(iso))}
              />
            </View>
          </View>
        </Lock>

        <View className={layout.body}>
          <Lock locked={busy}>
            <View className={layout.list}>
              <TransactionList
                notice={inverted ? t('fromAfterTo') : null}
                sections={sections}
                itemCount={items.length}
                loading={loading}
                error={error}
                hasMore={hasMore}
                loadingMore={loadingMore}
                loadMoreError={loadMoreError}
                desktop={desktop}
                loadMore={loadMore}
                reload={reload}
                onSelect={setEditing}
              />
            </View>
          </Lock>

          {editing && desktop ? (
            <LockReport value={setBusy}>
              <EditTransactionSheet
                key={editing.id}
                item={editing}
                variant="panel"
                onClose={() => setEditing(null)}
                onChanged={reload}
              />
            </LockReport>
          ) : null}
        </View>
      </View>

      {editing && !desktop ? (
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
