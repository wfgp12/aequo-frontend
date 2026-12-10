import { CardSheet } from '@/components/cards/card-sheet';
import { AddButton, ListRow, ListScreen } from '@/components/cards/list-screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { rateText } from '@/lib/domain/cards';
import { useCards } from '@/lib/hooks/use-cards';
import { useRouter } from 'expo-router';
import { useState } from 'react';

/**
 * "Mis tarjetas" (wireframe de Figma, sin los datos que la API no tiene todavía: cupo, corte, pago y deuda):
 * crea tarjetas y lleva al detalle de cada una (donde se edita, se elimina y se ven sus pagos) y al avance en
 * efectivo. Solo presenta lo que responde el backend, en el orden que él manda.
 */
export default function Cards() {
  const router = useRouter();
  // Al volver de un detalle (donde pudo cambiar o eliminarse una tarjeta) la lista se pide de nuevo
  const { loading, items, failure, reload } = useCards(true);
  const [creating, setCreating] = useState(false);

  return (
    <ListScreen
      title="Mis tarjetas"
      loadingLabel="Cargando tus tarjetas"
      loading={loading}
      failure={failure}
      onRetry={reload}
      sheet={
        creating ? (
          <CardSheet card={null} onClose={() => setCreating(false)} onChanged={reload} />
        ) : null
      }
    >
      {items.length === 0 ? (
        <Text variant="muted" className="py-4 text-center">
          Todavía no tienes tarjetas. Agrega la primera para empezar.
        </Text>
      ) : (
        items.map((card) => (
          <ListRow
            key={card.id}
            title={card.name}
            detail={rateText(card.effectiveAnnualRate)}
            onPress={() =>
              router.push({
                pathname: '/cards/[id]',
                params: { id: card.id, name: card.name },
              })
            }
          />
        ))
      )}
      <AddButton text="+ Agregar tarjeta" onPress={() => setCreating(true)} />
      {items.length > 0 ? (
        <Button variant="outline" className="min-h-14" onPress={() => router.push('/cash-advance')}>
          <Text className="font-semibold">Avance en efectivo</Text>
        </Button>
      ) : null}
    </ListScreen>
  );
}
