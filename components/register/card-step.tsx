import { CardSheet } from '@/components/cards/card-sheet';
import { AddButton, ListState, ListRow } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Card } from '@/lib/api/cards';
import { rateText } from '@/lib/domain/cards';
import { useCards } from '@/lib/hooks/use-cards';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

type Props = {
  /** "¿Con cuál tarjeta fue?" en la compra; "¿Con cuál tarjeta necesitas el avance?" en el avance. */
  question: string;
  onSelect: (card: Card) => void;
  onBack: () => void;
};

/**
 * Paso "elegir la tarjeta" de la compra con tarjeta y del avance en efectivo. La lista se pide al llegar; la hoja
 * "Nueva tarjeta" se abre encima, sin salir del registro, y la tarjeta creada aparece como una opción más.
 */
export function CardStep({ question, onSelect, onBack }: Props) {
  const { loading, items, failure, reload } = useCards();
  const [creating, setCreating] = useState(false);

  return (
    <View className="flex-1">
      <Text className="mt-6 text-lg font-semibold">{question}</Text>
      <ScrollView
        className="mt-3 flex-1"
        contentContainerClassName="gap-2"
        keyboardShouldPersistTaps="handled"
      >
        <ListState
          loadingLabel="Cargando tus tarjetas"
          loading={loading}
          failure={failure}
          onRetry={reload}
        >
          {items.length === 0 ? (
            <Text variant="muted" className="py-4 text-center">
              Todavía no tienes tarjetas. Agrega la primera para continuar.
            </Text>
          ) : (
            items.map((card) => (
              <ListRow
                key={card.id}
                title={card.name}
                detail={rateText(card.effectiveAnnualRate)}
                onPress={() => onSelect(card)}
              />
            ))
          )}
          <AddButton text="+ Agregar tarjeta" onPress={() => setCreating(true)} />
        </ListState>
      </ScrollView>
      <Button variant="outline" className="h-[50px] w-full" onPress={onBack}>
        <Text className="font-semibold">Atrás</Text>
      </Button>
      {creating ? (
        <CardSheet card={null} onClose={() => setCreating(false)} onChanged={reload} />
      ) : null}
    </View>
  );
}
