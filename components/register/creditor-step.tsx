import { ListRow, ListState } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { DebtWithLoans } from '@/lib/api/debts';
import { pesosLabel } from '@/lib/domain/debts';
import { t } from '@/lib/domain/texts';
import { useDebts } from '@/lib/hooks/use-debts';
import { ScrollView, View } from 'react-native';

type Props = {
  /** Id de la deuda ya elegida, si se vuelve a este paso. */
  selected?: string;
  onSelect: (debt: DebtWithLoans) => void;
  onBack: () => void;
};

/** Paso "¿A quién le abonas?": las deudas por pagar, con lo que se debe de cada una. */
export function CreditorStep({ selected, onSelect, onBack }: Props) {
  const { loading, items, failure, reload } = useDebts();
  const active = items.filter((debt) => !debt.settled);

  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{t('whoArePaying')}</Text>
      <ScrollView className="mt-3 flex-1" contentContainerClassName="gap-2">
        <ListState
          loadingLabel={t('loadingLoans')}
          loading={loading}
          failure={failure}
          onRetry={reload}
        >
          {active.length === 0 ? (
            <Text variant="muted" className="py-4 text-center">
              {t('noLoansToPay')}
            </Text>
          ) : (
            active.map((debt) => (
              <ListRow
                key={debt.id}
                title={debt.creditor}
                detail={t('leftToPayLabel')(pesosLabel(debt.balance))}
                selected={selected === undefined ? undefined : debt.id === selected}
                onPress={() => onSelect(debt)}
              />
            ))
          )}
        </ListState>
      </ScrollView>
      <Button variant="outline" className="mt-3 h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">{t('back')}</Text>
      </Button>
    </View>
  );
}
