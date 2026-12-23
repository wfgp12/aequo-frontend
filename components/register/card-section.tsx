import { CardSheet } from '@/components/cards/card-sheet';
import { AddButton, ListRow, ListState } from '@/components/cards/list-screen';
import { InstallmentsFields } from '@/components/register/installments-step';
import { Text } from '@/components/ui/text';
import { rateText, type CardChoice } from '@/lib/domain/cards';
import { t } from '@/lib/domain/texts';
import { useCards } from '@/lib/hooks/use-cards';
import type { PreviewState } from '@/lib/hooks/use-installment-preview';
import { useState } from 'react';
import { View } from 'react-native';

type Props = {
  choice: CardChoice;
  onChange: (changes: Partial<CardChoice>) => void;
  /** La cuota estimada para lo elegido, que pide quien guarda porque de ella depende "Guardar". */
  view: PreviewState;
  onRetry: () => void;
};

/**
 * Lo que el formulario de escritorio pide con "Tarjeta crédito": la tarjeta, las cuotas, el mes del primer pago y la
 * cuota estimada. La hoja "Nueva tarjeta" se abre encima, sin salir del registro, y la tarjeta creada aparece como una
 * opción más, sin elegir.
 */
export function CardSection({ choice, onChange, view, onRetry }: Props) {
  const { loading, items, failure, reload } = useCards();
  const [creating, setCreating] = useState(false);

  return (
    <View className="gap-5">
      <View className="gap-2">
        <Text className="text-lg font-semibold">{t('whichCard')}</Text>
        <ListState
          loadingLabel={t('loadingCards')}
          loading={loading}
          failure={failure}
          onRetry={reload}
        >
          {items.length === 0 ? (
            <Text variant="muted" className="py-4 text-center">
              {t('noCardsYet')}
            </Text>
          ) : (
            items.map((card) => (
              <ListRow
                key={card.id}
                title={card.name}
                detail={rateText(card.effectiveAnnualRate)}
                selected={choice.card?.id === card.id}
                onPress={() => onChange({ card })}
              />
            ))
          )}
          <AddButton text={t('addCard')} onPress={() => setCreating(true)} />
        </ListState>
      </View>
      <InstallmentsFields choice={choice} onChange={onChange} view={view} onRetry={onRetry} />
      {creating ? (
        <CardSheet card={null} onClose={() => setCreating(false)} onChanged={reload} />
      ) : null}
    </View>
  );
}
