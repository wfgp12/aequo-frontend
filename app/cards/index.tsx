import { t } from '@/lib/domain/texts';
import { CardDebtTotal } from '@/components/cards/card-debt';
import { CardSheet } from '@/components/cards/card-sheet';
import { AddButton, ListRow, ListScreen } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cardDaysText, rateText } from '@/lib/domain/cards';
import { useCards } from '@/lib/hooks/use-cards';
import { isDesktop } from '@/lib/domain/navigation';
import { signedPesos } from '@/lib/utils/money';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * "Mis tarjetas" (wireframe de Figma): la deuda total y la de cada tarjeta, con sus días de corte y pago; crea
 * tarjetas y lleva al detalle de cada una (donde se edita, se elimina y se ven sus pagos) y al avance en efectivo.
 * Solo presenta lo que responde el backend, en el orden que él manda.
 */
export default function Cards() {
  const router = useRouter();
  const desktop = isDesktop(useWindowDimensions().width);
  // Al volver de un detalle (donde pudo cambiar o eliminarse una tarjeta) la lista se pide de nuevo
  const { loading, items, failure, reload } = useCards(true);
  const [creating, setCreating] = useState(false);

  const form = creating ? (
    <CardSheet card={null} onClose={() => setCreating(false)} onChanged={reload} />
  ) : null;

  return (
    <ListScreen
      title={t('myCards')}
      section="/cards"
      loadingLabel={t('loadingCards')}
      loading={loading}
      failure={failure}
      onRetry={reload}
      wide
      header={items.length > 0 ? <CardDebtTotal cards={items} /> : null}
      action={
        desktop ? (
          <Button accessibilityLabel={t('addCard')} onPress={() => setCreating(true)}>
            <Text className="font-semibold">{t('addCard')}</Text>
          </Button>
        ) : undefined
      }
      panel={desktop ? form : undefined}
      sheet={desktop ? undefined : form}
    >
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          {t('noCards')}
        </Text>
      ) : (
        items.map((card) => (
          <ListRow
            key={card.id}
            title={card.name}
            detail={rateText(card.effectiveAnnualRate)}
            note={cardDaysText(card)}
            right={signedPesos(card.totalDebt)}
            rightLabel={t('debtAmount')(signedPesos(card.totalDebt))}
            onPress={() =>
              router.push({
                pathname: '/cards/[id]',
                params: { id: card.id, name: card.name },
              })
            }
          />
        ))
      )}
      {desktop ? null : <AddButton text={t('addCard')} onPress={() => setCreating(true)} />}
      {items.length > 0 ? (
        <Button variant="outline" className="min-h-14" onPress={() => router.push('/cash-advance')}>
          <Text className="font-semibold">{t('cashAdvance')}</Text>
        </Button>
      ) : null}
    </ListScreen>
  );
}
