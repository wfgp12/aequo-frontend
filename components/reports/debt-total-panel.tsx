import { DebtFigures } from '@/components/common/debt-figures';
import { CardStatus } from '@/components/common/card-status';
import { Text } from '@/components/ui/text';
import { t } from '@/lib/domain/texts';
import { useDebtSummary } from '@/lib/hooks/use-debt-summary';
import { View } from 'react-native';

/** «Deuda total» de Reportes: es a hoy, así que no recibe el mes; carga y falla sin ocultar las demás tarjetas. */
export function DebtTotalPanel() {
  const debt = useDebtSummary();

  return (
    <View className="min-h-48 gap-3 rounded-xl border border-border bg-card p-4">
      <View>
        <Text variant="large" accessibilityRole="header">
          {t('totalDebt')}
        </Text>
        <Text variant="muted">{t('debtAsOfToday')}</Text>
      </View>
      <CardStatus kind="debt" source={debt}>
        {debt.data ? <DebtFigures data={debt.data} /> : null}
      </CardStatus>
    </View>
  );
}
