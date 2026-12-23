import { ListState } from '@/components/cards/list-screen';
import { Text } from '@/components/ui/text';
import type { Card } from '@/lib/api/cards';
import { cardDaysText } from '@/lib/domain/cards';
import { t } from '@/lib/domain/texts';
import { useCardDebt } from '@/lib/hooks/use-card-debt';
import { dayAndMonth } from '@/lib/utils/dates';
import { signedPesos } from '@/lib/utils/money';
import { View } from 'react-native';

// La deuda, el cupo y el próximo pago llegan calculados por el backend: aquí solo se redondean al mostrar (RNF-11).

/** Un rótulo con su cifra, que el lector de pantalla lee juntos. */
function Fact({ caption, value }: { caption: string; value: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${caption}, ${value}`}
      className="rounded-xl border border-border bg-card px-4 py-2"
    >
      <Text variant="muted">{caption}</Text>
      <Text className="text-xl font-bold">{value}</Text>
    </View>
  );
}

/** "Deuda total en tarjetas", arriba de la lista: carga y falla sin ocultarla. */
export function CardDebtTotal({ cards }: { cards: Card[] }) {
  const { data, loading, failure, reload } = useCardDebt(cards);
  return (
    <ListState
      loadingLabel={t('loadingCardDebt')}
      loading={loading}
      failure={failure}
      onRetry={reload}
    >
      {data ? <Fact caption={t('totalCardDebt')} value={signedPesos(data.cards)} /> : null}
    </ListState>
  );
}

/** En el detalle: la deuda de la tarjeta y, solo si los hay, el cupo disponible, el próximo pago y sus días. */
export function CardDebt({ card }: { card: Card }) {
  const { totalDebt, availableCredit, nextPayment } = card;
  const days = cardDaysText(card);
  return (
    <>
      <Fact caption={t('totalDebt')} value={signedPesos(totalDebt)} />
      {availableCredit === null ? null : (
        <Fact caption={t('availableCredit')} value={signedPesos(availableCredit)} />
      )}
      {nextPayment === null ? null : (
        <Fact
          caption={t('nextPayment')}
          value={`${signedPesos(nextPayment.amount)} · ${dayAndMonth(nextPayment.date)}`}
        />
      )}
      {days ? <Text variant="muted">{days}</Text> : null}
    </>
  );
}
