import { AddButton, ListRow, ListScreen } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import { pesosLabel, debtSubtitle, balanceView } from '@/lib/domain/debts';
import { useDebtsSummary } from '@/lib/hooks/use-debts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

/**
 * "Mis préstamos" (wireframe de Figma): lo que se debe en total, una fila por deuda con su saldo, en el orden del
 * backend, y el acceso a registrar un préstamo. El total y los saldos vienen calculados: aquí solo se muestran.
 */
export default function MyLoans() {
  const router = useRouter();
  // Al volver del registro o de un detalle la lista se pide de nuevo
  const { loading, data, failure, reload } = useDebtsSummary();
  const items = data?.items ?? [];

  return (
    <ListScreen
      title="Mis préstamos"
      loadingLabel="Cargando tus préstamos"
      loading={loading}
      failure={failure}
      onRetry={reload}
    >
      {data && items.length > 0 ? (
        <View
          accessible
          accessibilityLabel={`Debes en total, ${pesosLabel(data.totalOwed)}`}
          className="rounded-xl border border-border bg-card p-4"
        >
          <Text variant="muted">Debes en total</Text>
          <Text className="text-3xl font-bold">{pesosLabel(data.totalOwed)}</Text>
        </View>
      ) : null}
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          Todavía no tienes préstamos. Registra el primero cuando alguien te preste dinero.
        </Text>
      ) : (
        items.map((debt) => {
          const balance = balanceView(debt.balance);
          return (
            <ListRow
              key={debt.id}
              title={debt.creditor}
              detail={debtSubtitle(debt)}
              right={balance.inFavor ? `A tu favor ${balance.pesosLabel}` : balance.pesosLabel}
              rightLabel={`${balance.inFavor ? 'Saldo a tu favor' : 'Saldo'} ${balance.pesosLabel}`}
              onPress={() =>
                router.push({
                  pathname: '/loans/[id]',
                  params: { id: debt.id, name: debt.creditor },
                })
              }
            />
          );
        })
      )}
      <AddButton text="+ Registrar préstamo" onPress={() => router.push('/new-loan')} />
      {items.length > 0 ? (
        <Text variant="muted" className="text-xs">
          El dinero que te prestan cuenta como dinero recibido, no como ingreso propio.
        </Text>
      ) : null}
    </ListScreen>
  );
}
