import { t } from '@/lib/domain/texts';
import { AddButton, ListRow, ListScreen } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { DebtsSummary } from '@/lib/api/debts';
import { pesosLabel, debtSubtitle, balanceView } from '@/lib/domain/debts';
import { isDesktop } from '@/lib/domain/navigation';
import { useDebtsSummary } from '@/lib/hooks/use-debts';
import { useRouter } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

type Items = DebtsSummary['items'];

/** "Debes en total": sobre la lista en móvil, en la cabecera en escritorio. Solo si hay préstamos. */
function TotalOwed({ data, desktop }: { data: DebtsSummary | null; desktop: boolean }) {
  if (!data || data.items.length === 0) return null;
  return (
    <View
      accessible
      accessibilityLabel={t('totalOwedLabel')(pesosLabel(data.totalOwed))}
      className={desktop ? 'items-center px-2' : 'rounded-xl border border-border bg-card p-4'}
    >
      <Text variant="muted">{t('totalOwed')}</Text>
      <Text className="text-3xl font-bold">{pesosLabel(data.totalOwed)}</Text>
    </View>
  );
}

/** Una fila por deuda con su saldo, en el orden del backend, o el aviso de que aún no hay préstamos. */
function LoanRows({ items, onOpen }: { items: Items; onOpen: (id: string, name: string) => void }) {
  if (items.length === 0) {
    return (
      <Text variant="muted" className="py-4 text-center">
        {t('noLoans')}
      </Text>
    );
  }
  return items.map((debt) => {
    const balance = balanceView(debt.balance);
    return (
      <ListRow
        key={debt.id}
        title={debt.creditor}
        detail={debtSubtitle(debt)}
        right={balance.inFavor ? t('inFavor')(balance.pesosLabel) : balance.pesosLabel}
        rightLabel={t(balance.inFavor ? 'inFavorLabel' : 'leftToPayLabel')(balance.pesosLabel)}
        onPress={() => onOpen(debt.id, debt.creditor)}
      />
    );
  });
}

/**
 * "Mis préstamos" (wireframe de Figma): lo que se debe en total, una fila por deuda con su saldo, en el orden del
 * backend, y el acceso a registrar un préstamo. El total y los saldos vienen calculados: aquí solo se muestran.
 * En escritorio el total y el botón de registrar van en la cabecera.
 */
export default function MyLoans() {
  const router = useRouter();
  const desktop = isDesktop(useWindowDimensions().width);
  // Al volver del registro o de un detalle la lista se pide de nuevo
  const { loading, data, failure, reload } = useDebtsSummary();
  const items = data?.items ?? [];
  const register = () => router.push('/new-loan');

  return (
    <ListScreen
      title={t('myLoans')}
      section="/loans"
      loadingLabel={t('loadingLoans')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      wide
      header={desktop ? <TotalOwed data={data} desktop /> : undefined}
      action={
        desktop && !loading && !failure ? (
          <Button accessibilityLabel={t('addLoan')} onPress={register}>
            <Text className="font-semibold">{t('addLoan')}</Text>
          </Button>
        ) : undefined
      }
    >
      {desktop ? null : <TotalOwed data={data} desktop={false} />}
      <LoanRows
        items={items}
        onOpen={(id, name) => router.push({ pathname: '/loans/[id]', params: { id, name } })}
      />
      {desktop ? null : <AddButton text={t('addLoan')} onPress={register} />}
      {items.length > 0 ? (
        <Text variant="muted" className="text-xs">
          {t('loanMoneyNote')}
        </Text>
      ) : null}
    </ListScreen>
  );
}
